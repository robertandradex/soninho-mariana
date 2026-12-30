import { createPortal } from 'react-dom'
import { useState, useEffect, useMemo, useRef } from 'react'
import { motion } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import type { RegistroSono, RegistroAmamentacao, RegistroFralda, RegistroOrdenha } from '../types'
import { X, Check, Trash2 } from 'lucide-react'
import Icone, { type NomeIcone } from './Icone'
import { FAIXAS, validarNumeroTexto } from '../utils/validacao'

// -----------------------------------------------------------------------
// Tipos suportados pelo modal
// -----------------------------------------------------------------------
export type TipoModal =
  | { modo: 'criar'; categoria: 'alimentacao'; subTipo?: 'mamadeira' | 'peito' | 'solidos' }
  | { modo: 'criar'; categoria: 'fralda'; subTipo?: string }
  | { modo: 'criar'; categoria: 'ordenha' }
  | { modo: 'criar'; categoria: 'sono'; subTipo?: 'soneca' | 'noite' | 'despertar' }
  | { modo: 'acordar'; registro?: RegistroSono }
  | { modo: 'editar'; categoria: 'sono'; registro: RegistroSono }
  | { modo: 'editar'; categoria: 'amamentacao'; registro: RegistroAmamentacao }
  | { modo: 'editar'; categoria: 'fralda'; registro: RegistroFralda }
  | { modo: 'editar'; categoria: 'ordenha'; registro: RegistroOrdenha }

interface RegistroModalProps {
  config: TipoModal
  onFechar: () => void
  onSalvo: () => void
}

// Converte com segurança string datetime-local ou ISO para Date no fuso local (100% compatível com iOS Safari)
export function parseDatetimeLocal(str: string): Date {
  if (!str) return new Date()
  const cleanStr = str.trim()
  // Se for string ISO com Z ou offset UTC explícito
  if (cleanStr.endsWith('Z') || /[+-]\d{2}(?::?\d{2})?$/.test(cleanStr)) {
    const d = new Date(cleanStr)
    return isNaN(d.getTime()) ? new Date() : d
  }
  // Se for string de input local: "YYYY-MM-DDTHH:mm" (sem fuso)
  const match = cleanStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/)
  if (match) {
    const [, ano, mes, dia, hora, min, seg] = match
    return new Date(
      Number(ano),
      Number(mes) - 1,
      Number(dia),
      Number(hora),
      Number(min),
      seg ? Number(seg) : 0
    )
  }
  const d = new Date(cleanStr)
  return isNaN(d.getTime()) ? new Date() : d
}

// Formata um objeto Date para string no formato do input: "YYYY-MM-DDTHH:mm" no horário LOCAL do usuário
export function toDatetimeLocal(d: Date): string {
  if (isNaN(d.getTime())) d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// Converte uma string ISO (vinda do banco em UTC) para o formato do input no horário LOCAL do usuário
export function toLocalDatetime(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '' : toDatetimeLocal(d)
}

export default function RegistroModal({ config, onFechar, onSalvo }: RegistroModalProps) {
  const { bebeAtivo, registrarDormiu, registrarAcordou } = useBebe()
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [confirmandoDelete, setConfirmandoDelete] = useState(false)
  const [sucesso, setSucesso] = useState('')

  // --- horários ---
  const [horario, setHorario] = useState(toDatetimeLocal(new Date()))
  const [sonoInicio, setSonoInicio] = useState(toDatetimeLocal(new Date()))
  const [sonoFim, setSonoFim] = useState('')
  const [sonoTipo, setSonoTipo] = useState<'soneca' | 'noite'>('soneca')
  const [sonoJaAcordou, setSonoJaAcordou] = useState(false)

  // --- contexto de sono estilo Napper ---
  const [sonoComo, setSonoComo] = useState<string>('berco')
  const [sonoDificuldade, setSonoDificuldade] = useState<string>('normal')
  const [sonoComoAcordou, setSonoComoAcordou] = useState<string>('natural')
  const [sonoHumor, setSonoHumor] = useState<string>('bom_humor')
  const [observacao, setObservacao] = useState<string>('')

  // --- campos de alimentação ---
  const [tipoAlim, setTipoAlim] = useState<'mamadeira' | 'peito' | 'solidos'>('mamadeira')
  const [lado, setLado] = useState<'esquerdo' | 'direito' | 'ambos'>('esquerdo')
  const ladoTocadoRef = useRef(false)
  const [duracaoMin, setDuracaoMin] = useState('')
  const [volumeMl, setVolumeMl] = useState('')
  const volumeTocadoRef = useRef(false)
  const [ultimoVolumeMl, setUltimoVolumeMl] = useState<number | null>(null)
  const [origemMamadeira, setOrigemMamadeira] = useState<'formula' | 'ordenhado'>('formula')
  // --- sólidos / introdução alimentar ---
  const [tipoSolidos, setTipoSolidos] = useState<'frutas' | 'salgada' | 'blw' | 'lanche'>('frutas')
  const [aceitacaoSolidos, setAceitacaoSolidos] = useState<'tudo' | 'boa_parte' | 'pouco' | 'recusou'>('tudo')
  const [alimentosSolidos, setAlimentosSolidos] = useState('')

  // --- campos de fralda ---
  const [tipoFralda, setTipoFralda] = useState<'xixi' | 'coco' | 'ambos'>('xixi')

  // --- campos de ordenha ---
  const [ordVolume, setOrdVolume] = useState('')
  const [ordLado, setOrdLado] = useState<'esquerdo' | 'direito' | 'ambos'>('ambos')
  const [ordDuracao, setOrdDuracao] = useState('')

  // Preenche campos de acordo com a configuração
  useEffect(() => {
    if (config.modo === 'criar') {
      if (config.categoria === 'alimentacao' && config.subTipo) {
        setTipoAlim(config.subTipo)
      }
      if (config.categoria === 'sono') {
        if (config.subTipo) {
          setSonoTipo(config.subTipo === 'noite' ? 'noite' : 'soneca')
        }
        setSonoInicio(toDatetimeLocal(new Date()))
        setSonoFim('')
        setSonoJaAcordou(false)
      }
    }

    if (config.modo === 'acordar') {
      setHorario(toDatetimeLocal(new Date()))
    }

    if (config.modo === 'editar') {
      if (config.categoria === 'sono') {
        const r = config.registro
        setSonoInicio(toLocalDatetime(r.inicio))
        setSonoFim(r.fim ? toLocalDatetime(r.fim) : '')
        setSonoJaAcordou(Boolean(r.fim))
        setSonoTipo(r.tipo)
        setSonoComo(r.como || r.onde || 'berco')
        setSonoDificuldade(r.dificuldade || 'normal')
        setSonoComoAcordou(r.como_acordou || 'natural')
        setSonoHumor(r.humor || 'bom_humor')
        setObservacao(r.observacao || '')
      }
      if (config.categoria === 'amamentacao') {
        const r = config.registro
        setTipoAlim(r.tipo)
        setLado(r.lado ?? 'esquerdo')
        setDuracaoMin(r.duracao_min ? String(r.duracao_min) : '')
        setVolumeMl(r.volume_ml ? String(r.volume_ml) : '')
        setOrigemMamadeira(r.origem ?? 'formula')
        setHorario(toLocalDatetime(r.horario))
      }
      if (config.categoria === 'fralda') {
        const r = config.registro
        setTipoFralda(r.tipo)
        setHorario(toLocalDatetime(r.horario))
        setObservacao(r.observacao ?? '')
      }
      if (config.categoria === 'ordenha') {
        const r = config.registro
        setOrdVolume(r.volume_ml ? String(r.volume_ml) : '')
        setOrdLado(r.lado ?? 'ambos')
        setOrdDuracao(r.duracao_min ? String(r.duracao_min) : '')
        setHorario(toLocalDatetime(r.horario))
        setObservacao(r.observacao ?? '')
      }
    }
  }, [config])


  // Mamada nova no peito: pré-seleciona o lado oposto ao da última mamada
  // (consulta leve de 1 registro; se falhar ou a última foi "ambos",
  // mantém o padrão atual). Não sobrescreve se a pessoa já tocou num lado.
  const bebeAtivoIdModal = bebeAtivo?.id
  useEffect(() => {
    if (config.modo !== 'criar' || config.categoria !== 'alimentacao' || config.subTipo !== 'peito') return
    if (!bebeAtivoIdModal) return
    let ativo = true
    supabase
      .from('amamentacao')
      .select('lado')
      .eq('bebe_id', bebeAtivoIdModal)
      .eq('tipo', 'peito')
      .not('lado', 'is', null)
      .order('horario', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!ativo || ladoTocadoRef.current) return
        if (data?.lado === 'esquerdo') setLado('direito')
        else if (data?.lado === 'direito') setLado('esquerdo')
      })
    return () => {
      ativo = false
    }
  }, [config, bebeAtivoIdModal])

  // Mamadeira nova: pré-preenche com a última quantidade real registrada
  // (editável; se a pessoa já tocou no campo, não sobrescreve).
  useEffect(() => {
    if (config.modo !== 'criar' || config.categoria !== 'alimentacao') return
    if (!bebeAtivoIdModal) return
    let ativo = true
    supabase
      .from('amamentacao')
      .select('volume_ml')
      .eq('bebe_id', bebeAtivoIdModal)
      .eq('tipo', 'mamadeira')
      .not('volume_ml', 'is', null)
      .gt('volume_ml', 0)
      .order('horario', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!ativo || !data?.volume_ml) return
        setUltimoVolumeMl(data.volume_ml)
        if (!volumeTocadoRef.current) setVolumeMl(String(data.volume_ml))
      })
    return () => {
      ativo = false
    }
  }, [config, bebeAtivoIdModal])

  // Ajuste rápido de minutos (Nudge estilo Napper)
  const ajustarMinutos = (deltaMin: number, target: 'horario' | 'inicio' | 'fim' = 'horario') => {
    let baseStr = horario
    if (target === 'inicio') baseStr = sonoInicio
    if (target === 'fim') baseStr = sonoFim || toDatetimeLocal(new Date())

    const d = parseDatetimeLocal(baseStr)
    d.setMinutes(d.getMinutes() + deltaMin)
    const novoValor = toDatetimeLocal(d)

    if (target === 'horario') setHorario(novoValor)
    if (target === 'inicio') setSonoInicio(novoValor)
    if (target === 'fim') {
      setSonoFim(novoValor)
      setSonoJaAcordou(true)
    }
  }

  const resetarAgora = (target: 'horario' | 'inicio' | 'fim' = 'horario') => {
    const agora = toDatetimeLocal(new Date())
    if (target === 'horario') setHorario(agora)
    if (target === 'inicio') setSonoInicio(agora)
    if (target === 'fim') {
      setSonoFim(agora)
      setSonoJaAcordou(true)
    }
  }

  // Atalho para definir horário de início retroativo
  const aplicarInicioRetroativo = (minutosAtras: number) => {
    const d = new Date()
    d.setMinutes(d.getMinutes() - minutosAtras)
    setSonoInicio(toDatetimeLocal(d))
  }

  // Atalho para duração rápida de sono: nunca joga o horário de acordar para o futuro
  const aplicarDuracaoSono = (minutos: number) => {
    const agora = new Date()
    const dInicio = parseDatetimeLocal(sonoInicio)
    let dFim = new Date(dInicio.getTime() + minutos * 60_000)

    if (dFim.getTime() > agora.getTime()) {
      dFim = agora
      const novoInicio = new Date(agora.getTime() - minutos * 60_000)
      setSonoInicio(toDatetimeLocal(novoInicio))
    }

    setSonoFim(toDatetimeLocal(dFim))
    setSonoJaAcordou(true)
  }

  // Duração calculada do sono para feedback visual
  const duracaoSonoCalculada = useMemo(() => {
    if (!sonoInicio || !sonoFim || !sonoJaAcordou) return null
    const ini = parseDatetimeLocal(sonoInicio).getTime()
    const fim = parseDatetimeLocal(sonoFim).getTime()
    const diff = Math.round((fim - ini) / 60_000)
    if (diff <= 0) return { diffMin: 0, str: 'Horário de término deve ser após o início' }
    const h = Math.floor(diff / 60)
    const m = diff % 60
    return {
      diffMin: diff,
      str: h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`,
    }
  }, [sonoInicio, sonoFim, sonoJaAcordou])

  // Ação de Salvar / Registrar com fallback de colunas para garantir persistência 100%
  const salvar = async () => {
    if (!bebeAtivo || !user) return

    // Volume/duração: > 0 e dentro de faixa sã, senão nada é gravado
    // (antes, 0, negativo ou 99999 iam direto para o banco).
    const ehAlimentacao =
      (config.modo === 'criar' && config.categoria === 'alimentacao') ||
      (config.modo === 'editar' && config.categoria === 'amamentacao')
    const ehOrdenha =
      (config.modo === 'criar' || config.modo === 'editar') &&
      config.categoria === 'ordenha'
    const vVolume = validarNumeroTexto(volumeMl, FAIXAS.volumeMl)
    const vDuracao = validarNumeroTexto(duracaoMin, FAIXAS.duracaoMin)
    const vOrdVolume = validarNumeroTexto(ordVolume, FAIXAS.volumeMl)
    const vOrdDuracao = validarNumeroTexto(ordDuracao, FAIXAS.duracaoMin)
    const checagens = [
      ...(ehAlimentacao && tipoAlim === 'mamadeira' ? [vVolume] : []),
      ...(ehAlimentacao && tipoAlim === 'peito' ? [vDuracao] : []),
      ...(ehOrdenha ? [vOrdVolume, vOrdDuracao] : []),
    ]
    const invalida = checagens.find((c) => !c.ok)
    if (invalida && !invalida.ok) {
      alert(invalida.erro)
      return
    }
    const volumeValidado = vVolume.ok ? vVolume.valor : null
    const duracaoValidada = vDuracao.ok ? vDuracao.valor : null
    const ordVolumeValidado = vOrdVolume.ok ? vOrdVolume.valor : null
    const ordDuracaoValidada = vOrdDuracao.ok ? vOrdDuracao.valor : null

    setLoading(true)

    try {
      const limiteFuturoMs = Date.now() + 2 * 60_000

      // 1. MODO ACORDAR (Finaliza sono ativo com contexto)
      if (config.modo === 'acordar') {
        const dFim = parseDatetimeLocal(horario)
        if (dFim.getTime() > limiteFuturoMs) {
          alert('O horário em que acordou não pode estar no futuro. Ajuste a data/hora e tente novamente.')
          setLoading(false)
          return
        }
        const fimIso = dFim.toISOString()
        await registrarAcordou({
          horarioFim: fimIso,
          como_acordou: sonoComoAcordou,
          humor: sonoHumor,
          observacao: observacao || undefined,
        })
        setSucesso('Registro salvo!')
        setTimeout(onSalvo, 800)
        return
      }

      // 2. MODO CRIAR
      if (config.modo === 'criar') {
        if (config.categoria === 'sono') {
          const dInicio = parseDatetimeLocal(sonoInicio)
          if (dInicio.getTime() > limiteFuturoMs) {
            alert('O horário em que dormiu não pode estar no futuro. Ajuste a data/hora e tente novamente.')
            setLoading(false)
            return
          }
          const dFim = sonoJaAcordou && sonoFim ? parseDatetimeLocal(sonoFim) : null
          if (dFim && dFim.getTime() > limiteFuturoMs) {
            alert('O horário em que acordou não pode estar no futuro. Ajuste a data/hora e tente novamente.')
            setLoading(false)
            return
          }
          if (dFim && dFim.getTime() <= dInicio.getTime()) {
            alert('O horário em que acordou deve ser depois do horário que dormiu.')
            setLoading(false)
            return
          }
          const inicioIso = dInicio.toISOString()
          const fimIso = dFim ? dFim.toISOString() : null

          // Se tem fim preenchido, insere sono completo fechado
          if (fimIso) {
            const payloadCompleto: Record<string, unknown> = {
              bebe_id: bebeAtivo.id,
              inicio: inicioIso,
              fim: fimIso,
              tipo: sonoTipo,
              onde: sonoComo,
              como: sonoComo,
              dificuldade: sonoDificuldade,
              como_acordou: sonoComoAcordou,
              humor: sonoHumor,
              observacao: observacao || null,
              registrado_por: user.id,
            }
            let { error } = await supabase.from('sono').insert(payloadCompleto)
            if (error && (error.code === '42703' || error.message?.includes('column'))) {
              const res = await supabase.from('sono').insert({
                bebe_id: bebeAtivo.id,
                inicio: inicioIso,
                fim: fimIso,
                tipo: sonoTipo,
                onde: sonoComo,
                registrado_por: user.id,
              })
              error = res.error
            }
            if (error) {
              console.error('Erro ao inserir sono:', error)
              throw error
            }
          } else {
            // Abre novo sono em andamento usando o contexto
            await registrarDormiu({
              tipo: sonoTipo,
              como: sonoComo,
              dificuldade: sonoDificuldade,
              observacao: observacao || undefined,
              horarioInicio: inicioIso,
            })
          }
        }

        if (config.categoria === 'alimentacao') {
          const payload: Record<string, unknown> = {
            bebe_id: bebeAtivo.id,
            tipo: tipoAlim,
            horario: parseDatetimeLocal(horario).toISOString(),
            registrado_por: user.id,
          }
          if (tipoAlim === 'peito') {
            payload.lado = lado
            payload.duracao_min = duracaoValidada
          } else if (tipoAlim === 'solidos') {
            payload.volume_ml = null
            const notaSolidos = [
              alimentosSolidos ? `Alimentos: ${alimentosSolidos}` : null,
              observacao || null,
            ].filter(Boolean).join(' • ')
            payload.origem = `solidos:${tipoSolidos}:${aceitacaoSolidos}${notaSolidos ? `:${notaSolidos}` : ''}`
            payload.duracao_min = aceitacaoSolidos === 'tudo' ? 4 : aceitacaoSolidos === 'boa_parte' ? 3 : aceitacaoSolidos === 'pouco' ? 2 : 1
          } else {
            payload.volume_ml = volumeValidado
            payload.origem = origemMamadeira
          }
          const { error } = await supabase.from('amamentacao').insert(payload)
          if (error) throw error
        }

        if (config.categoria === 'fralda') {
          const { error } = await supabase.from('fraldas').insert({
            bebe_id: bebeAtivo.id,
            tipo: tipoFralda,
            horario: parseDatetimeLocal(horario).toISOString(),
            observacao: observacao || null,
            registrado_por: user.id,
          })
          if (error) throw error
        }

        if (config.categoria === 'ordenha') {
          const payload: Record<string, unknown> = {
            bebe_id: bebeAtivo.id,
            volume_ml: ordVolumeValidado,
            lado: ordLado,
            horario: parseDatetimeLocal(horario).toISOString(),
            registrado_por: user.id,
          }
          let { error } = await supabase.from('ordenha').insert({
            ...payload,
            duracao_min: ordDuracaoValidada,
            observacao: observacao || null,
          })
          if (error && (error.code === '42703' || error.message?.includes('column'))) {
            const res = await supabase.from('ordenha').insert(payload)
            error = res.error
          }
          if (error) throw error
        }
      }

      // 3. MODO EDITAR
      if (config.modo === 'editar') {
        if (config.categoria === 'sono') {
          const dInicio = parseDatetimeLocal(sonoInicio)
          if (dInicio.getTime() > limiteFuturoMs) {
            alert('O horário em que dormiu não pode estar no futuro. Ajuste a data/hora e tente novamente.')
            setLoading(false)
            return
          }
          const dFim = sonoJaAcordou && sonoFim ? parseDatetimeLocal(sonoFim) : null
          if (dFim && dFim.getTime() > limiteFuturoMs) {
            alert('O horário em que acordou não pode estar no futuro. Ajuste a data/hora e tente novamente.')
            setLoading(false)
            return
          }
          if (dFim && dFim.getTime() <= dInicio.getTime()) {
            alert('O horário em que acordou deve ser depois do horário que dormiu.')
            setLoading(false)
            return
          }
          const fimIso = dFim ? dFim.toISOString() : null
          const payloadCompleto: Record<string, unknown> = {
            inicio: dInicio.toISOString(),
            fim: fimIso,
            tipo: sonoTipo,
            onde: sonoComo,
            como: sonoComo,
            dificuldade: sonoDificuldade,
            como_acordou: sonoComoAcordou,
            humor: sonoHumor,
            observacao: observacao || null,
          }

          let { error } = await supabase
            .from('sono')
            .update(payloadCompleto)
            .eq('id', config.registro.id)

          if (error && (error.code === '42703' || error.message?.includes('column'))) {
            const res = await supabase
              .from('sono')
              .update({
                inicio: dInicio.toISOString(),
                fim: fimIso,
                tipo: sonoTipo,
                onde: sonoComo,
              })
              .eq('id', config.registro.id)
            error = res.error
          }
          if (error) {
            console.error('Erro ao atualizar sono:', error)
            throw error
          }
        }

        if (config.categoria === 'amamentacao') {
          const payload: Record<string, unknown> = {
            tipo: tipoAlim,
            horario: parseDatetimeLocal(horario).toISOString(),
          }
          if (tipoAlim === 'peito') {
            payload.lado = lado
            payload.duracao_min = duracaoValidada
            payload.volume_ml = null
            payload.origem = null
          } else {
            payload.volume_ml = volumeValidado
            payload.origem = origemMamadeira
            payload.lado = null
            payload.duracao_min = null
          }
          const { error } = await supabase.from('amamentacao').update(payload).eq('id', config.registro.id)
          if (error) throw error
        }

        if (config.categoria === 'fralda') {
          const { error } = await supabase
            .from('fraldas')
            .update({
              tipo: tipoFralda,
              horario: parseDatetimeLocal(horario).toISOString(),
              observacao: observacao || null,
            })
            .eq('id', config.registro.id)
          if (error) throw error
        }

        if (config.categoria === 'ordenha') {
          let { error } = await supabase
            .from('ordenha')
            .update({
              volume_ml: ordVolumeValidado,
              lado: ordLado,
              duracao_min: ordDuracaoValidada,
              horario: parseDatetimeLocal(horario).toISOString(),
              observacao: observacao || null,
            })
            .eq('id', config.registro.id)

          if (error && (error.code === '42703' || error.message?.includes('column'))) {
            const res = await supabase
              .from('ordenha')
              .update({
                volume_ml: ordVolumeValidado,
                lado: ordLado,
                horario: parseDatetimeLocal(horario).toISOString(),
              })
              .eq('id', config.registro.id)
            error = res.error
          }
          if (error) throw error
        }
      }

      setSucesso('Registro salvo!')
      setTimeout(onSalvo, 800)
    } catch (err: any) {
      console.error('Falha ao salvar:', err)
      alert(`Erro ao salvar: ${err?.message || 'Verifique sua conexão.'}`)
    } finally {
      setLoading(false)
    }
  }

  // Deletar registro existente
  const deletar = async () => {
    if (config.modo !== 'editar') return
    setLoading(true)
    try {
      const tabela =
        config.categoria === 'amamentacao'
          ? 'amamentacao'
          : config.categoria === 'fralda'
          ? 'fraldas'
          : config.categoria
      const { error } = await supabase.from(tabela).delete().eq('id', config.registro.id)
      if (error) throw error
      onSalvo()
    } catch (err: any) {
      console.error('Falha ao excluir:', err)
      alert(`Erro ao excluir: ${err?.message || 'Tente novamente.'}`)
    } finally {
      setLoading(false)
    }
  }

  // Título e Ícone do modal
  const obterTituloModal = () => {
    if (config.modo === 'acordar') return { icone: 'sun' as NomeIcone, titulo: 'Mariana Acordou' }
    if (config.modo === 'criar') {
      if (config.categoria === 'sono') {
        return config.subTipo === 'noite'
          ? { icone: 'moon' as NomeIcone, titulo: 'Hora de Dormir' }
          : { icone: 'moon' as NomeIcone, titulo: 'Soneca' }
      }
      if (config.categoria === 'alimentacao') {
        return tipoAlim === 'peito'
          ? { icone: 'baby' as NomeIcone, titulo: 'Amamentação' }
          : tipoAlim === 'solidos'
          ? { icone: 'baby' as NomeIcone, titulo: 'Sólidos / Papinha' }
          : { icone: 'drop' as NomeIcone, titulo: 'Mamadeira' }
      }
      if (config.categoria === 'fralda') return { icone: 'drop' as NomeIcone, titulo: 'Troca de Fralda' }
      if (config.categoria === 'ordenha') return { icone: 'drop' as NomeIcone, titulo: 'Ordenha de Leite' }
    }
    return { icone: 'clock' as NomeIcone, titulo: 'Editar Registro' }
  }

  const { icone, titulo } = obterTituloModal()

  // Opções de "Como dormiu" estilo Napper
  const OPCOES_COMO = [
    { id: 'berco', label: 'Na cama / berço', emoji: '' },
    { id: 'colo', label: 'No braço / colo', emoji: '' },
    { id: 'peito', label: 'Amamentação', emoji: '' },
    { id: 'cama_compartilhada', label: 'Ao meu lado', emoji: '' },
    { id: 'mamadeira', label: 'Mamadeira', emoji: '' },
    { id: 'carrinho', label: 'Carrinho de bebê', emoji: '' },
    { id: 'carro', label: 'No carro', emoji: '' },
    { id: 'balanco', label: 'Balanço', emoji: '' },
  ]

  const modalContent = (
    <motion.div
      className="modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onFechar}
    >
      <motion.div
        className="modal-card napper-modal-card"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Puxador no topo do modal */}
        <div className="modal-drag-handle" />

        {/* Topo do modal */}
        <div className="modal-topo">
          <div className="modal-titulo-wrap">
            <span className="modal-topo-icon"><Icone nome={icone} tamanho={26} /></span>
            <h2 className="modal-titulo">{titulo}</h2>
          </div>
          <button className="modal-btn-fechar" onClick={onFechar} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        {/* Feedback de sucesso */}
        {sucesso ? (
          <div className="modal-sucesso">
            <Check size={36} className="modal-sucesso-icon" />
            <p>{sucesso}</p>
          </div>
        ) : (
          <>
            <div className="modal-form napper-modal-form">
              {/* ========================================================
                  FLUXO 1: ACORDAR (Napper Print 6)
                  ======================================================== */}
              {config.modo === 'acordar' && (
                <>
                  <div className="napper-section-block">
                    <label className="modal-label">Horário que acordou</label>
                    <div className="napper-nudge-bar">
                      <button type="button" onClick={() => ajustarMinutos(-5)}>-5m</button>
                      <button type="button" onClick={() => ajustarMinutos(-1)}>-1m</button>
                      <button type="button" className="nudge-agora" onClick={() => resetarAgora()}>Agora</button>
                      <button type="button" onClick={() => ajustarMinutos(+1)}>+1m</button>
                      <button type="button" onClick={() => ajustarMinutos(+5)}>+5m</button>
                    </div>
                    <input
                      type="datetime-local"
                      value={horario}
                      onChange={(e) => setHorario(e.target.value)}
                      className="ob-input ob-input-time-edit"
                    />
                  </div>

                  {/* Humor ao acordar */}
                  <div className="napper-section-block">
                    <label className="modal-label">Humor ao acordar</label>
                    <div className="napper-chips-grid-3">
                      {[
                        { id: 'mau_humor', label: 'Mau humor', emoji: '' },
                        { id: 'neutro', label: 'Neutro(a)', emoji: '' },
                        { id: 'bom_humor', label: 'Bom humor', emoji: '' },
                      ].map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          className={`napper-chip-card ${sonoHumor === h.id ? 'napper-chip-ativo' : ''}`}
                          onClick={() => setSonoHumor(h.id)}
                        >
                          <span className="napper-chip-text">{h.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Como acordou */}
                  <div className="napper-section-block">
                    <label className="modal-label">Como acordou?</label>
                    <div className="napper-chips-grid-2">
                      {[
                        { id: 'natural', label: 'Acordou naturalmente', emoji: '' },
                        { id: 'interrompido', label: 'Criança acordada', emoji: '' },
                      ].map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className={`napper-chip-card ${sonoComoAcordou === c.id ? 'napper-chip-ativo' : ''}`}
                          onClick={() => setSonoComoAcordou(c.id)}
                        >
                          <span className="napper-chip-text">{c.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Observação */}
                  <div className="napper-section-block">
                    <label className="modal-label">Comentário (opcional)</label>
                    <input
                      type="text"
                      placeholder="Ex: acordou sorrindo e bem disposta"
                      value={observacao}
                      onChange={(e) => setObservacao(e.target.value)}
                      className="ob-input"
                    />
                  </div>
                </>
              )}

              {/* ========================================================
                  FLUXO 2: SONECA / SONO (Criar ou Editar - Napper Prints 4, 5, 8)
                  ======================================================== */}
              {(config.modo === 'criar' && config.categoria === 'sono' ||
                config.modo === 'editar' && config.categoria === 'sono') && (
                <>
                  {/* Tipo de sono */}
                  <div className="modal-chips" style={{ marginBottom: '0.75rem' }}>
                    <button
                      type="button"
                      className={`ob-chip ${sonoTipo === 'soneca' ? 'ob-chip-ativo' : ''}`}
                      onClick={() => setSonoTipo('soneca')}
                    >
                       Soneca
                    </button>
                    <button
                      type="button"
                      className={`ob-chip ${sonoTipo === 'noite' ? 'ob-chip-ativo' : ''}`}
                      onClick={() => setSonoTipo('noite')}
                    >
                       Hora de dormir
                    </button>
                  </div>

                  {/* Estado do Sono: Ainda dormindo vs Já acordou */}
                  <div className="napper-section-block">
                    <label className="modal-label">Situação atual da Mariana</label>
                    <div className="napper-chips-grid-2">
                      <button
                        type="button"
                        className={`napper-chip-card ${!sonoJaAcordou ? 'napper-chip-ativo' : ''}`}
                        onClick={() => {
                          setSonoJaAcordou(false)
                          setSonoFim('')
                        }}
                      >
                        <span className="napper-chip-emoji"><Icone nome="moon" tamanho={24} /></span>
                        <span className="napper-chip-text">Ainda está dormindo</span>
                      </button>
                      <button
                        type="button"
                        className={`napper-chip-card ${sonoJaAcordou ? 'napper-chip-ativo' : ''}`}
                        onClick={() => {
                          setSonoJaAcordou(true)
                          if (!sonoFim) aplicarDuracaoSono(45)
                        }}
                      >
                        <span className="napper-chip-emoji"><Icone nome="sun" tamanho={24} /></span>
                        <span className="napper-chip-text">Já acordou</span>
                      </button>
                    </div>
                  </div>

                  {/* Horário de Início com Presets Retroativos e Nudge Bar */}
                  <div className="napper-section-block">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="modal-label">Hora que dormiu</label>
                      <span style={{ fontSize: '0.75rem', color: 'var(--cor-texto-sub)' }}>
                        Quando começou?
                      </span>
                    </div>

                    {/* Presets rápidos para quando esqueceu de marcar */}
                    <div className="napper-quick-num-row" style={{ marginBottom: '0.5rem' }}>
                      {[
                        { label: 'Agora', min: 0 },
                        { label: '-15m', min: 15 },
                        { label: '-30m', min: 30 },
                        { label: '-1h', min: 60 },
                        { label: '-2h', min: 120 },
                      ].map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          className="napper-quick-num-btn"
                          onClick={() => aplicarInicioRetroativo(item.min)}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>

                    <div className="napper-nudge-bar">
                      <button type="button" onClick={() => ajustarMinutos(-5, 'inicio')}>-5m</button>
                      <button type="button" onClick={() => ajustarMinutos(-1, 'inicio')}>-1m</button>
                      <button type="button" className="nudge-agora" onClick={() => resetarAgora('inicio')}>Agora</button>
                      <button type="button" onClick={() => ajustarMinutos(+1, 'inicio')}>+1m</button>
                      <button type="button" onClick={() => ajustarMinutos(+5, 'inicio')}>+5m</button>
                    </div>

                    <input
                      type="datetime-local"
                      value={sonoInicio}
                      onChange={(e) => setSonoInicio(e.target.value)}
                      className="ob-input ob-input-time-edit"
                    />
                  </div>

                  {/* Seção de Término / Duração (quando já acordou) */}
                  {sonoJaAcordou && (
                    <div className="napper-section-block">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label className="modal-label">Duração estimada (igual mamada)</label>
                        {duracaoSonoCalculada && (
                          <span style={{ fontSize: '0.78rem', color: 'var(--cor-primaria)', fontWeight: 600 }}>
                            {duracaoSonoCalculada.str}
                          </span>
                        )}
                      </div>

                      {/* Chips de Duração Rápida */}
                      <div className="napper-quick-num-row" style={{ marginBottom: '0.6rem' }}>
                        {[
                          { m: 30, label: '30m' },
                          { m: 45, label: '45m' },
                          { m: 60, label: '1h' },
                          { m: 90, label: '1h30' },
                          { m: 120, label: '2h' },
                          { m: 180, label: '3h' },
                        ].map((d) => (
                          <button
                            key={d.label}
                            type="button"
                            className={`napper-quick-num-btn ${duracaoSonoCalculada?.diffMin === d.m ? 'active' : ''}`}
                            onClick={() => aplicarDuracaoSono(d.m)}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>

                      <label className="modal-label" style={{ marginTop: '0.5rem' }}>Hora exata que acordou</label>
                      <div className="napper-nudge-bar">
                        <button type="button" onClick={() => ajustarMinutos(-5, 'fim')}>-5m</button>
                        <button type="button" onClick={() => ajustarMinutos(-1, 'fim')}>-1m</button>
                        <button type="button" className="nudge-agora" onClick={() => resetarAgora('fim')}>Agora</button>
                        <button type="button" onClick={() => ajustarMinutos(+1, 'fim')}>+1m</button>
                        <button type="button" onClick={() => ajustarMinutos(+5, 'fim')}>+5m</button>
                      </div>

                      <input
                        type="datetime-local"
                        value={sonoFim}
                        onChange={(e) => {
                          setSonoFim(e.target.value)
                          setSonoJaAcordou(true)
                        }}
                        className="ob-input ob-input-time-edit"
                      />
                    </div>
                  )}

                  {/* Seção Iniciar: Dificuldade */}
                  <div className="napper-section-block">
                    <label className="modal-label">Como foi para pegar no sono?</label>
                    <div className="napper-chips-grid-2">
                      {[
                        { id: 'demorou', label: 'Demorou para dormir', emoji: '' },
                        { id: 'irritada', label: 'Chateadinha(o)', emoji: '' },
                      ].map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          className={`napper-chip-card ${sonoDificuldade === d.id ? 'napper-chip-ativo' : ''}`}
                          onClick={() => setSonoDificuldade(sonoDificuldade === d.id ? 'normal' : d.id)}
                        >
                          <span className="napper-chip-text">{d.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Seção Como: Onde dormiu */}
                  <div className="napper-section-block">
                    <label className="modal-label">Onde / Como dormiu?</label>
                    <div className="napper-como-grid">
                      {OPCOES_COMO.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className={`napper-chip-card ${sonoComo === c.id ? 'napper-chip-ativo' : ''}`}
                          onClick={() => setSonoComo(c.id)}
                        >
                          <span className="napper-chip-text">{c.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Se preencheu o fim, pergunta o humor ao acordar */}
                  {sonoFim && (
                    <div className="napper-section-block">
                      <label className="modal-label">Humor ao acordar</label>
                      <div className="napper-chips-grid-3">
                        {[
                          { id: 'mau_humor', label: 'Mau humor', emoji: '' },
                          { id: 'neutro', label: 'Neutro(a)', emoji: '' },
                          { id: 'bom_humor', label: 'Bom humor', emoji: '' },
                        ].map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            className={`napper-chip-card ${sonoHumor === h.id ? 'napper-chip-ativo' : ''}`}
                            onClick={() => setSonoHumor(h.id)}
                          >
                            <span className="napper-chip-text">{h.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Comentário */}
                  <div className="napper-section-block">
                    <label className="modal-label">Comentário (opcional)</label>
                    <input
                      type="text"
                      placeholder="Ex: dormiu fácil ouvindo cantiga"
                      value={observacao}
                      onChange={(e) => setObservacao(e.target.value)}
                      className="ob-input"
                    />
                  </div>
                </>
              )}

              {/* ========================================================
                  FLUXO 3: ALIMENTAÇÃO (Criar ou Editar)
                  ======================================================== */}
              {(config.modo === 'criar' && config.categoria === 'alimentacao' ||
                config.modo === 'editar' && config.categoria === 'amamentacao') && (
                <>
                  <div className="modal-chips">
                    <button
                      type="button"
                      className={`ob-chip ${tipoAlim === 'mamadeira' ? 'ob-chip-ativo' : ''}`}
                      onClick={() => setTipoAlim('mamadeira')}
                    >
                       Mamadeira
                    </button>
                    <button
                      type="button"
                      className={`ob-chip ${tipoAlim === 'peito' ? 'ob-chip-ativo' : ''}`}
                      onClick={() => setTipoAlim('peito')}
                    >
                       Amamentação (Peito)
                    </button>
                    <button
                      type="button"
                      className={`ob-chip ${tipoAlim === 'solidos' ? 'ob-chip-ativo' : ''}`}
                      onClick={() => setTipoAlim('solidos')}
                    >
                       Sólidos (Papinha)
                    </button>
                  </div>

                  {/* Nudge bar de horário */}
                  <div className="napper-section-block">
                    <label className="modal-label">Horário</label>
                    <div className="napper-nudge-bar">
                      <button type="button" onClick={() => ajustarMinutos(-5)}>-5m</button>
                      <button type="button" onClick={() => ajustarMinutos(-1)}>-1m</button>
                      <button type="button" className="nudge-agora" onClick={() => resetarAgora()}>Agora</button>
                      <button type="button" onClick={() => ajustarMinutos(+1)}>+1m</button>
                      <button type="button" onClick={() => ajustarMinutos(+5)}>+5m</button>
                    </div>
                    <input
                      type="datetime-local"
                      value={horario}
                      onChange={(e) => setHorario(e.target.value)}
                      className="ob-input ob-input-time-edit"
                    />
                  </div>

                  {tipoAlim === 'peito' ? (
                    <>
                      <label className="modal-label">Lado do Peito</label>
                      <div className="modal-chips">
                        {[
                          { v: 'esquerdo' as const, label: 'Esquerdo' },
                          { v: 'direito' as const, label: 'Direito' },
                          { v: 'ambos' as const, label: 'Ambos' },
                        ].map(({ v, label }) => (
                          <button
                            key={v}
                            type="button"
                            className={`ob-chip ${lado === v ? 'ob-chip-ativo' : ''}`}
                            onClick={() => { ladoTocadoRef.current = true; setLado(v) }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <label className="modal-label">Duração (minutos)</label>
                      <div className="napper-quick-num-row">
                        {['10', '15', '20', '30'].map((m) => (
                          <button
                            key={m}
                            type="button"
                            className={`napper-quick-num-btn ${duracaoMin === m ? 'active' : ''}`}
                            onClick={() => setDuracaoMin(m)}
                          >
                            {m} min
                          </button>
                        ))}
                      </div>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        placeholder="ou digite os minutos"
                        value={duracaoMin}
                        onChange={(e) => setDuracaoMin(e.target.value)}
                        className="ob-input"
                      />
                    </>
                  ) : tipoAlim === 'solidos' ? (
                    <>
                      {/* Tipo de refeição sólida */}
                      <label className="modal-label">Tipo de Refeição</label>
                      <div className="modal-chips">
                        {[
                          { id: 'frutas' as const, label: ' Papinha Doce (Frutas)' },
                          { id: 'salgada' as const, label: ' Papinha Salgada (Almoço/Jantar)' },
                          { id: 'blw' as const, label: ' BLW / Pedaços' },
                          { id: 'lanche' as const, label: ' Lanchinho' },
                        ].map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            className={`ob-chip ${tipoSolidos === r.id ? 'ob-chip-ativo' : ''}`}
                            onClick={() => setTipoSolidos(r.id)}
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>

                      {/* Aceitação da comida */}
                      <label className="modal-label" style={{ marginTop: '0.6rem' }}>Aceitação da Refeição</label>
                      <div className="napper-chips-grid-2">
                        {[
                          { id: 'tudo' as const, label: 'Comeu tudo', emoji: '' },
                          { id: 'boa_parte' as const, label: 'Comeu boa parte', emoji: '' },
                          { id: 'pouco' as const, label: 'Comeu só um pouco', emoji: '' },
                          { id: 'recusou' as const, label: 'Recusou / Não quis', emoji: '' },
                        ].map((ac) => (
                          <button
                            key={ac.id}
                            type="button"
                            className={`napper-chip-card ${aceitacaoSolidos === ac.id ? 'napper-chip-ativo' : ''}`}
                            onClick={() => setAceitacaoSolidos(ac.id)}
                          >
                            <span className="napper-chip-text">{ac.label}</span>
                          </button>
                        ))}
                      </div>

                      {/* Alimentos oferecidos */}
                      <label className="modal-label" style={{ marginTop: '0.6rem' }}>Alimentos Oferecidos</label>
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
                        {[
                          'Banana',
                          'Maçã',
                          'Mamão',
                          'Abacate',
                          'Cenoura',
                          'Batata doce',
                          'Abóbora',
                          'Frango',
                          'Carne',
                          'Feijão',
                        ].map((alim) => (
                          <button
                            key={alim}
                            type="button"
                            className={`ob-chip ${alimentosSolidos.includes(alim) ? 'ob-chip-ativo' : ''}`}
                            onClick={() => {
                              setAlimentosSolidos((prev) => {
                                if (prev.includes(alim)) {
                                  return prev.replace(alim, '').replace(/,\s*,/g, ',').replace(/^,\s*|,\s*$/g, '').trim()
                                }
                                return prev ? `${prev}, ${alim}` : alim
                              })
                            }}
                            style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                          >
                            {alim}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        placeholder="Ex: Banana com aveia amassadinha"
                        value={alimentosSolidos}
                        onChange={(e) => setAlimentosSolidos(e.target.value)}
                        className="ob-input"
                      />

                      {/* Observação */}
                      <label className="modal-label" style={{ marginTop: '0.6rem' }}>Comentário / Reação (opcional)</label>
                      <input
                        type="text"
                        placeholder="Ex: adorou a textura, abriu a boca com vontade"
                        value={observacao}
                        onChange={(e) => setObservacao(e.target.value)}
                        className="ob-input"
                      />
                    </>
                  ) : (
                    <>
                      <label className="modal-label">Origem do Leite</label>
                      <div className="modal-chips">
                        <button
                          type="button"
                          className={`ob-chip ${origemMamadeira === 'formula' ? 'ob-chip-ativo' : ''}`}
                          onClick={() => setOrigemMamadeira('formula')}
                        >
                          Fórmula infantil
                        </button>
                        <button
                          type="button"
                          className={`ob-chip ${origemMamadeira === 'ordenhado' ? 'ob-chip-ativo' : ''}`}
                          onClick={() => setOrigemMamadeira('ordenhado')}
                        >
                          Leite materno ordenhado
                        </button>
                      </div>

                      <label className="modal-label">Volume (ml)</label>
                      {ultimoVolumeMl !== null && config.modo === 'criar' && (
                        <p className="rm-campo-dica">
                          Última mamadeira: {ultimoVolumeMl} ml — já preenchido, edite se mudou.
                        </p>
                      )}
                      <div className="napper-quick-num-row">
                        {[...new Set([
                          ...(ultimoVolumeMl !== null ? [String(ultimoVolumeMl)] : []),
                          '90', '120', '150', '180', '210',
                        ])].slice(0, 5).map((v) => (
                          <button
                            key={v}
                            type="button"
                            className={`napper-quick-num-btn ${volumeMl === v ? 'active' : ''}`}
                            onClick={() => { volumeTocadoRef.current = true; setVolumeMl(v) }}
                          >
                            {v} ml
                          </button>
                        ))}
                      </div>
                      <input
                        type="number"
                        min="10"
                        max="500"
                        step="5"
                        placeholder="ex: 120"
                        value={volumeMl}
                        onChange={(e) => { volumeTocadoRef.current = true; setVolumeMl(e.target.value) }}
                        className="ob-input"
                      />
                    </>
                  )}
                </>
              )}

              {/* ========================================================
                  FLUXO 4: FRALDA (Criar ou Editar)
                  ======================================================== */}
              {(config.modo === 'criar' && config.categoria === 'fralda' ||
                config.modo === 'editar' && config.categoria === 'fralda') && (
                <>
                  <div className="napper-section-block">
                    <label className="modal-label">Conteúdo da Fralda</label>
                    <div className="napper-chips-grid-3">
                      {[
                        { v: 'xixi' as const, label: 'Xixi', desc: 'Molhada' },
                        { v: 'coco' as const, label: 'Cocô', desc: 'Suja' },
                        { v: 'ambos' as const, label: 'Mista', desc: 'Xixi e cocô' },
                      ].map(({ v, label, desc }) => (
                        <button
                          key={v}
                          type="button"
                          className={`napper-chip-card ${tipoFralda === v ? 'napper-chip-ativo' : ''}`}
                          onClick={() => setTipoFralda(v)}
                        >
                          <span className="napper-chip-text">{label}</span>
                          <span className="napper-chip-sub">{desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="napper-section-block">
                    <label className="modal-label">Horário da troca</label>
                    <div className="napper-nudge-bar">
                      <button type="button" onClick={() => ajustarMinutos(-5)}>-5m</button>
                      <button type="button" onClick={() => ajustarMinutos(-1)}>-1m</button>
                      <button type="button" className="nudge-agora" onClick={() => resetarAgora()}>Agora</button>
                      <button type="button" onClick={() => ajustarMinutos(+1)}>+1m</button>
                      <button type="button" onClick={() => ajustarMinutos(+5)}>+5m</button>
                    </div>
                    <input
                      type="datetime-local"
                      value={horario}
                      onChange={(e) => setHorario(e.target.value)}
                      className="ob-input ob-input-time-edit"
                    />
                  </div>

                  <div className="napper-section-block">
                    <label className="modal-label">Observação (opcional)</label>
                    <input
                      type="text"
                      placeholder="Ex: fralda bem cheia, pomada aplicada"
                      value={observacao}
                      onChange={(e) => setObservacao(e.target.value)}
                      className="ob-input"
                    />
                  </div>
                </>
              )}

              {/* ========================================================
                  FLUXO 5: ORDENHA (Criar ou Editar)
                  ======================================================== */}
              {(config.modo === 'criar' && config.categoria === 'ordenha' ||
                config.modo === 'editar' && config.categoria === 'ordenha') && (
                <>
                  <div className="napper-section-block">
                    <label className="modal-label">Volume ordenhado (ml)</label>
                    <input
                      type="number"
                      min="10"
                      max="500"
                      step="5"
                      placeholder="ex: 80"
                      value={ordVolume}
                      onChange={(e) => setOrdVolume(e.target.value)}
                      className="ob-input"
                    />
                  </div>

                  <div className="napper-section-block">
                    <label className="modal-label">Lado</label>
                    <div className="modal-chips">
                      {[
                        { v: 'esquerdo' as const, label: 'Esquerdo' },
                        { v: 'direito' as const, label: 'Direito' },
                        { v: 'ambos' as const, label: 'Ambos' },
                      ].map(({ v, label }) => (
                        <button
                          key={v}
                          type="button"
                          className={`ob-chip ${ordLado === v ? 'ob-chip-ativo' : ''}`}
                          onClick={() => setOrdLado(v)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="napper-section-block">
                    <label className="modal-label">Horário da extração</label>
                    <div className="napper-nudge-bar">
                      <button type="button" onClick={() => ajustarMinutos(-5)}>-5m</button>
                      <button type="button" onClick={() => ajustarMinutos(-1)}>-1m</button>
                      <button type="button" className="nudge-agora" onClick={() => resetarAgora()}>Agora</button>
                      <button type="button" onClick={() => ajustarMinutos(+1)}>+1m</button>
                      <button type="button" onClick={() => ajustarMinutos(+5)}>+5m</button>
                    </div>
                    <input
                      type="datetime-local"
                      value={horario}
                      onChange={(e) => setHorario(e.target.value)}
                      className="ob-input ob-input-time-edit"
                    />
                  </div>
                </>
              )}
            </div>

            {/* ---- Botões de Ação Fixos no Rodapé (Compatível com iOS) ---- */}
            <div className="modal-acoes">
              {config.modo === 'editar' && !confirmandoDelete && (
                <button
                  id="btn-deletar-registro"
                  className="modal-btn-deletar"
                  onClick={() => setConfirmandoDelete(true)}
                >
                  <Trash2 size={16} /> Excluir
                </button>
              )}
              {confirmandoDelete && (
                <div className="modal-confirmar-delete">
                  <span>Confirmar exclusão?</span>
                  <button onClick={deletar} className="modal-btn-deletar">
                    Sim, excluir
                  </button>
                  <button onClick={() => setConfirmandoDelete(false)} className="ob-btn-voltar">
                    Cancelar
                  </button>
                </div>
              )}
              <button
                id="btn-salvar-registro"
                className="ob-btn-avancar"
                onClick={salvar}
                disabled={loading}
              >
                {loading ? (
                  <span className="auth-spinner" />
                ) : config.modo === 'acordar' ? (
                  'Confirmar que Acordou '
                ) : config.modo === 'editar' ? (
                  'Salvar Alterações'
                ) : (
                  'Registrar'
                )}
              </button>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  )

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body)
  }
  return modalContent
}
