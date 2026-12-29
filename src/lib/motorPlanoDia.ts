import type { RegistroSono } from '../types'
import {
  aprenderPadraoPessoal,
  duracaoEsperadaSono,
  indiceJanelaAtual,
  janelaPessoalPara,
  obterJanelaVigilia,
  type PrevisaoSonoDinamica,
} from './motorSonoDinamico'
import type { PrevisaoFome } from './motorFome'

export interface ItemPlanoDia {
  tipo: 'soneca' | 'noite' | 'mamada'
  inicio: Date
  fim?: Date
  emoji: string
  titulo: string
  detalhe: string
  emAndamento?: boolean
}

export interface PlanoDoDia {
  itens: ItemPlanoDia[]
  sonecasPrevistas: number
  horaDormirStr: string
  resumo: string
  confianca: 'alta' | 'media' | 'baixa'
  baseadoEmDias: boolean
}

const MIN = 60_000

function hhmm(d: Date): string {
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function fmtDur(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  if (h === 0) return `${m}min`
  return m > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

function nomeSoneca(d: Date, n: number): string {
  const h = d.getHours()
  if (h < 11) return `${n}ª soneca · manhã`
  if (h < 15) return `${n}ª soneca · meio-dia`
  return `${n}ª soneca · tarde`
}

/**
 * Plano previsto do resto do dia: sonecas, hora de dormir e mamadas.
 * Usa o padrão real da bebê (janelas por posição no dia, duração por horário,
 * hora típica de dormir) com fallback na tabela por idade.
 */
export function planejarDia(params: {
  idadeSemanas: number
  sonoAtual: RegistroSono | null
  ultimoSono: RegistroSono | null
  historicoSonos: RegistroSono[]
  previsao: PrevisaoSonoDinamica
  fome: PrevisaoFome | null
  agora?: Date
}): PlanoDoDia {
  const agora = params.agora ?? new Date()
  const { idadeSemanas, sonoAtual, ultimoSono, historicoSonos, previsao, fome } = params

  const padrao = aprenderPadraoPessoal(historicoSonos)
  const base = obterJanelaVigilia(idadeSemanas)
  const dormindo = sonoAtual !== null
  const sonoAtualNoturno =
    dormindo && (sonoAtual!.tipo === 'noite' || new Date(sonoAtual!.inicio).getHours() >= 19 || new Date(sonoAtual!.inicio).getHours() < 5)

  const itens: ItemPlanoDia[] = []
  const sonoEstimadoBase = previsao.janela.sonoEstimadoCicloMin
  const hDormirMin = padrao.horaDormirNoiteMin ?? (idadeSemanas <= 8 ? 21 * 60 : 20 * 60 + 30)

  const dataComHora = (ref: Date, minutosDia: number): Date => {
    const d = new Date(ref)
    d.setHours(Math.floor(minutosDia / 60), minutosDia % 60, 0, 0)
    return d
  }

  const idxAtual = indiceJanelaAtual(historicoSonos, ultimoSono)
  let cursorAcordou: Date | null = null // quando acorda (ou acordou) para calcular a próxima janela
  let kJanela = idxAtual + 1 // índice da janela que vem depois do próximo sono
  let primeiroInicio: Date | null = null
  let numSoneca = idxAtual + 1

  // ---- Situação atual -------------------------------------------------
  if (dormindo) {
    const ini = new Date(sonoAtual!.inicio)
    const dur = duracaoEsperadaSono({ inicio: ini, padrao, idadeSemanas, sonoEstimadoBase })
    let fimPrev = new Date(ini.getTime() + dur * MIN)
    if (fimPrev.getTime() < agora.getTime()) fimPrev = new Date(agora.getTime() + 10 * MIN)

    itens.push({
      tipo: sonoAtualNoturno ? 'noite' : 'soneca',
      inicio: ini,
      fim: fimPrev,
      emoji: sonoAtualNoturno ? '🌙' : '😴',
      titulo: sonoAtualNoturno ? 'Dormindo (noite)' : 'Dormindo agora',
      detalhe: `Deve acordar por volta das ${hhmm(fimPrev)}`,
      emAndamento: true,
    })

    cursorAcordou = fimPrev
    if (sonoAtualNoturno) {
      kJanela = 0
      numSoneca = 1
    } else {
      numSoneca = idxAtual + 2 // a soneca em andamento é a (idxAtual + 1)ª
    }
  } else {
    const h = agora.getHours()
    const passouHoraDormir = h * 60 + agora.getMinutes() >= hDormirMin - 20 || h < 5
    if (passouHoraDormir) {
      itens.push({
        tipo: 'noite',
        inicio: agora,
        emoji: '🌙',
        titulo: 'Sono da noite',
        detalhe: 'Hora de começar a rotina de dormir',
      })
    } else {
      primeiroInicio = previsao.proximoSonoAlvo.getTime() > agora.getTime() ? previsao.proximoSonoAlvo : new Date(agora.getTime() + 5 * MIN)
    }
  }

  // ---- Referência para a hora de dormir -------------------------------
  const refBed = cursorAcordou ?? agora
  let horaDormir = dataComHora(refBed, hDormirMin)
  if (horaDormir.getTime() <= refBed.getTime() + 20 * MIN) horaDormir = new Date(horaDormir.getTime() + 24 * 60 * MIN)

  let sonecasPrevistas = 0

  // ---- Projeção das sonecas ------------------------------------------
  const precisaProjetar = !(itens.length > 0 && itens[0].tipo === 'noite' && !itens[0].emAndamento)
  if (precisaProjetar) {
    let proximoInicio: Date
    if (primeiroInicio) {
      proximoInicio = primeiroInicio
    } else {
      const j = janelaPessoalPara(padrao, cursorAcordou!, kJanela) ?? base.ideal
      proximoInicio = new Date(cursorAcordou!.getTime() + j * MIN)
    }

    for (let guard = 0; guard < 6; guard++) {
      // Muito perto da hora de dormir: segue direto para a noite
      if (proximoInicio.getTime() >= horaDormir.getTime() - 45 * MIN) break

      let dur = duracaoEsperadaSono({ inicio: proximoInicio, padrao, idadeSemanas, sonoEstimadoBase })
      let obs = ''
      const limiteFim = horaDormir.getTime() - 60 * MIN
      if (proximoInicio.getTime() + dur * MIN > limiteFim) {
        const reduzida = Math.round((limiteFim - proximoInicio.getTime()) / MIN)
        if (reduzida < 25) break
        dur = reduzida
        obs = ' · cochilo curto para não atrasar a noite'
      }
      const fim = new Date(proximoInicio.getTime() + dur * MIN)

      itens.push({
        tipo: 'soneca',
        inicio: proximoInicio,
        fim,
        emoji: '⛅',
        titulo: nomeSoneca(proximoInicio, numSoneca),
        detalhe: `~${fmtDur(dur)} · acorda ~${hhmm(fim)}${obs}`,
      })
      sonecasPrevistas++
      numSoneca++

      const j = janelaPessoalPara(padrao, fim, kJanela) ?? base.ideal
      kJanela++
      proximoInicio = new Date(fim.getTime() + j * MIN)
    }

    itens.push({
      tipo: 'noite',
      inicio: horaDormir,
      emoji: '🌙',
      titulo: 'Sono da noite',
      detalhe: padrao.horaDormirNoiteMin !== null ? 'Seu horário habitual de dormir' : 'Horário estimado para a idade',
    })
  }

  // ---- Mamadas previstas ---------------------------------------------
  if (fome) {
    const limite = horaDormir.getTime() + 90 * MIN
    for (const m of fome.projecao) {
      if (m.getTime() > limite || m.getTime() > agora.getTime() + 18 * 60 * MIN) break
      itens.push({
        tipo: 'mamada',
        inicio: m,
        emoji: '🍼',
        titulo: 'Mamada provável',
        detalhe: `Intervalo habitual ~${fmtDur(fome.intervaloMin)}`,
      })
    }
  }

  itens.sort((a, b) => a.inicio.getTime() - b.inicio.getTime())

  const confianca: PlanoDoDia['confianca'] =
    padrao.qtdSonecas >= 20 && padrao.qtdNoite >= 5 ? 'alta' : padrao.qtdSonecas >= 8 ? 'media' : 'baixa'

  const totalSonecasDia = (padrao.sonecasPorDia ?? null)
  const resumo =
    sonecasPrevistas > 0
      ? `Faltam ~${sonecasPrevistas} ${sonecasPrevistas === 1 ? 'soneca' : 'sonecas'} hoje${
          totalSonecasDia ? ` (ela costuma fazer ${totalSonecasDia} por dia)` : ''
        } e a hora de dormir deve ser perto das ${hhmm(horaDormir)}.`
      : `Sem mais sonecas previstas hoje. Hora de dormir perto das ${hhmm(horaDormir)}.`

  return {
    itens,
    sonecasPrevistas,
    horaDormirStr: hhmm(horaDormir),
    resumo,
    confianca,
    baseadoEmDias: padrao.qtdSonecas >= 6,
  }
}
