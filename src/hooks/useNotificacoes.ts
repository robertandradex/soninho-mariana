import { useState, useEffect, useRef, useCallback } from 'react'
import type { EventoTimeline } from '../types'
import { lerConfig } from './useConfiguracoes'

export type PermissaoNotif = 'default' | 'granted' | 'denied' | 'unsupported'

interface EventoAgendaNotif {
  id: string
  titulo: string
  tipo: string
  data_hora: string  // ISO string
}

export interface EventoNotifLembrete {
  id: string
  titulo: string
  descricao?: string | null
  data_hora: string
  recorrencia?: string
  ativo?: boolean
}

interface UseNotificacoesResult {
  permissao: PermissaoNotif
  pedirPermissao: () => Promise<void>
  agendarSoneca: (timeline: EventoTimeline[], nomeBebe: string) => void
  agendarCompromissos: (eventos: EventoAgendaNotif[]) => void
  agendarLembretes: (lembretes: EventoNotifLembrete[], nomeBebe: string) => void
  cancelar: () => void
}

/**
 * Gerencia permissão de notificação do browser e agenda avisos
 * 10 minutos antes de cada soneca prevista.
 *
 * Usa `ServiceWorkerRegistration.showNotification()` quando disponível
 * (funciona com app minimizado no Android/iOS PWA).
 * Fallback: `new Notification()` (só no foreground).
 */
function getPermissaoSegura(): PermissaoNotif {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported'
  }
  return Notification.permission as PermissaoNotif
}

export function useNotificacoes(): UseNotificacoesResult {
  const [permissao, setPermissao] = useState<PermissaoNotif>(getPermissaoSegura)

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([])

  // Limpa todos os timers pendentes
  const cancelar = useCallback(() => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
  }, [])

  // Cancela ao desmontar
  useEffect(() => cancelar, [cancelar])

  const pedirPermissao = useCallback(async () => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') return
    const perm = await Notification.requestPermission()
    setPermissao(perm as PermissaoNotif)
  }, [])

  /**
   * Recebe a timeline do motor-sono e agenda notificações
   * para 10 min antes de cada soneca das próximas 4h.
   */
  const agendarSoneca = useCallback((timeline: EventoTimeline[], nomeBebe: string) => {
    cancelar()
    if (getPermissaoSegura() !== 'granted') return

    const cfg = lerConfig().notificacoes
    if (!cfg.sonecaAtivo && !cfg.dormirAtivo) return

    const sonecas = timeline.filter(
      (e): e is Extract<EventoTimeline, { evento: 'soneca' }> => e.evento === 'soneca'
    )

    for (const soneca of sonecas) {
      const [h, m] = soneca.horaInicioPrevista.split(':').map(Number)
      const horaSoneca = new Date()
      horaSoneca.setHours(h, m, 0, 0)

      const msAvisoPre   = horaSoneca.getTime() - Date.now() - cfg.sonecaMinAntes * 60_000
      const msAvisoExato = horaSoneca.getTime() - Date.now()

      if (cfg.sonecaAtivo && msAvisoPre > 0 && msAvisoPre < 4 * 3600_000) {
        const t = setTimeout(() => mostrarNotificacao(
          `🌙 ${nomeBebe} vai dormir em ${cfg.sonecaMinAntes} min`,
          `Soneca das ${soneca.horaInicioPrevista} (~${soneca.duracaoPrevistaMin}min). Prepare o ambiente!`,
          'soneca-pre'
        ), msAvisoPre)
        timersRef.current.push(t)
      }

      if (cfg.sonecaAtivo && msAvisoExato > 0 && msAvisoExato < 4 * 3600_000) {
        const t = setTimeout(() => mostrarNotificacao(
          `🌙 Hora de ${nomeBebe} dormir!`,
          `Soneca das ${soneca.horaInicioPrevista} — boa hora para começar a rotina de sono.`,
          'soneca-hora'
        ), msAvisoExato)
        timersRef.current.push(t)
      }
    }

    const dormir = timeline.find(
      (e): e is Extract<EventoTimeline, { evento: 'hora_de_dormir_prevista' }> =>
        e.evento === 'hora_de_dormir_prevista'
    )
    if (dormir && cfg.dormirAtivo) {
      const [h, m] = dormir.hora.split(':').map(Number)
      const horaDormir = new Date()
      horaDormir.setHours(h, m, 0, 0)
      const ms = horaDormir.getTime() - Date.now() - cfg.dormirMinAntes * 60_000
      if (ms > 0 && ms < 8 * 3600_000) {
        const t = setTimeout(() => mostrarNotificacao(
          `🌛 Hora de dormir em ${cfg.dormirMinAntes} min`,
          `Comece a rotina noturna de ${nomeBebe}: banho, luz baixa, silêncio.`,
          'dormir-noite'
        ), ms)
        timersRef.current.push(t)
      }
    }
  }, [cancelar])

  /**
   * Agenda notificações para compromissos da agenda:
   * - 30 min antes: aviso de preparação
   * - Na hora exata: aviso de início
   * Janela: próximas 24h
   */
  const agendarCompromissos = useCallback((eventos: EventoAgendaNotif[]) => {
    const cfg = lerConfig().notificacoes
    if (getPermissaoSegura() !== 'granted' || !cfg.compromissoAtivo) return

    const TIPO_EMOJI: Record<string, string> = { consulta: '🩺', exame: '🔬', outro: '📌' }

    for (const ev of eventos) {
      const horaEvento = new Date(ev.data_hora).getTime()
      const agora      = Date.now()
      const emoji      = TIPO_EMOJI[ev.tipo] ?? '📅'
      const tag        = `agenda-${ev.id}`

      // X min antes (conforme config)
      const ms30 = horaEvento - agora - cfg.compromissoMinAntes * 60_000
      if (ms30 > 0 && ms30 < 24 * 3600_000) {
        const t = setTimeout(() => mostrarNotificacao(
          `${emoji} ${ev.titulo} em ${cfg.compromissoMinAntes} min`,
          `Prepare-se para o compromisso das ${new Date(ev.data_hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })}.`,
          `${tag}-pre`
        ), ms30)
        timersRef.current.push(t)
      }

      // Na hora exata
      const msExato = horaEvento - agora
      if (msExato > 0 && msExato < 24 * 3600_000) {
        const t = setTimeout(() => mostrarNotificacao(
          `${emoji} Agora: ${ev.titulo}`,
          `Hora do compromisso!`,
          `${tag}-hora`
        ), msExato)
        timersRef.current.push(t)
      }
    }
  }, [])

  /**
   * Agenda notificações para lembretes diários e pontuais:
   * Calcula os horários de disparo nas próximas 24h e agenda no browser/SW.
   */
  const agendarLembretes = useCallback((lembretes: EventoNotifLembrete[], nomeBebe: string) => {
    if (getPermissaoSegura() !== 'granted') return

    for (const lemb of lembretes) {
      if (lemb.ativo === false) continue

      const d = new Date(lemb.data_hora)
      const h = d.getHours()
      const m = d.getMinutes()

      const alvoHoje = new Date()
      alvoHoje.setHours(h, m, 0, 0)

      let msAviso = alvoHoje.getTime() - Date.now()

      // Se é diário e já passou da hora hoje, calcula para amanhã
      if (lemb.recorrencia === 'diaria' && msAviso < 0) {
        alvoHoje.setDate(alvoHoje.getDate() + 1)
        msAviso = alvoHoje.getTime() - Date.now()
      }

      // Agenda se estiver na janela das próximas 24h
      if (msAviso > 0 && msAviso < 24 * 3600_000) {
        const horaFormatada = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
        const t = setTimeout(() => {
          mostrarNotificacao(
            `⏰ Lembrete: ${lemb.titulo}`,
            lemb.descricao
              ? `${lemb.descricao} • Horário marcado (${horaFormatada}) para cuidar de ${nomeBebe}.`
              : `Hora marcada (${horaFormatada}) para cuidar de ${nomeBebe}.`,
            `lembrete-${lemb.id}`
          )
        }, msAviso)
        timersRef.current.push(t)
      }
    }
  }, [])

  return { permissao, pedirPermissao, agendarSoneca, agendarCompromissos, agendarLembretes, cancelar }
}

// ── Helper: mostra notificação via SW (background) ou Notification API ──
async function mostrarNotificacao(titulo: string, body: string, tag: string) {
  const opcoes = {
    body,
    icon: '/icon-192.png',
    badge: '/badge-72.png',
    tag,
    requireInteraction: false,
    silent: false,
    vibrate: [200, 100, 200],
  }

  try {
    // Preferência: SW (funciona com app minimizado no PWA)
    const reg = await navigator.serviceWorker?.ready
    if (reg?.showNotification) {
      await reg.showNotification(titulo, opcoes)
      return
    }
  } catch { /* Fallback abaixo */ }

  // Fallback: Notification API padrão (só foreground)
  if (getPermissaoSegura() === 'granted') {
    new Notification(titulo, opcoes)
  }
}

