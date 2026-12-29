import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import BottomNav from '../components/BottomNav'
import DocumentosTab from '../components/DocumentosTab'
import LembretesCardHome from '../components/LembretesCardHome'
import { useNotificacoes } from '../hooks/useNotificacoes'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { useCuidadores } from '../hooks/useCuidadores'
import { Plus, Trash2, Check, Calendar, Bell, X, ChevronDown, User } from 'lucide-react'

type Aba = 'agenda' | 'vacinas' | 'lembretes' | 'documentos'

// ── Tipos ─────────────────────────────────────────────────────────────────
interface EventoAgenda {
  id: string; tipo: string; titulo: string; data_hora: string
  local: string | null; observacao: string | null; concluido: boolean
  registrado_por?: string | null
}
interface VacinaRef {
  id: number; nome: string; sigla: string | null
  semanas_ideal: number; descricao: string | null; dose: number
}
interface VacinaReg {
  id: string; vacina_ref_id: number; tomada_em: string
}
interface Lembrete {
  id: string; titulo: string; descricao: string | null
  data_hora: string; recorrencia: string; ativo: boolean
}

// ── Helpers ───────────────────────────────────────────────────────────────
const TIPO_ROTULO: Record<string, string> = { consulta: 'Consulta', exame: 'Exame', outro: 'Outro' }
const REC_LABEL: Record<string, string>  = { nenhuma: 'Uma vez', diaria: 'Diária', semanal: 'Semanal', mensal: 'Mensal' }

function formatDH(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
    + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
}
function toInputDT(iso?: string) {
  const d = iso ? new Date(iso) : new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function idadeSemanas(dataNasc: string) {
  return Math.floor((Date.now() - new Date(dataNasc).getTime()) / (7*24*3600*1000))
}

// ══════════════════════════════════════════════════════════════════════════
export default function ExtrasPage() {
  const location = useLocation()
  const [aba, setAba] = useState<Aba>(() => {
    const estadoAba = (location.state as { aba?: Aba } | null)?.aba
    return estadoAba && ['agenda', 'vacinas', 'lembretes', 'documentos'].includes(estadoAba)
      ? estadoAba
      : 'agenda'
  })

  useEffect(() => {
    const estadoAba = (location.state as { aba?: Aba } | null)?.aba
    if (estadoAba && ['agenda', 'vacinas', 'lembretes', 'documentos'].includes(estadoAba)) {
      setAba(estadoAba)
    }
  }, [location.state])

  return (
    <div className="app-shell">
      <div className="extras-page">
        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}>
          <h1 className="page-titulo">Família</h1>
          <div className="historico-abas historico-abas-scroll" style={{ marginBottom:'1.1rem' }}>
            {([
              { id:'agenda',     label:'Agenda'     },
              { id:'vacinas',    label:'Vacinas'    },
              { id:'lembretes',  label:'Lembretes'  },
              { id:'documentos', label:'Documentos' },
            ] as { id: Aba; label: string }[]).map(a => (
              <button key={a.id} id={`btn-extras-${a.id}`}
                className={`historico-aba-btn ${aba===a.id ? 'historico-aba-ativa' : ''}`}
                onClick={() => setAba(a.id)}>
                {a.label}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={aba}
              initial={{ opacity:0, x:20 }} animate={{ opacity:1, x:0 }}
              exit={{ opacity:0, x:-20 }} transition={{ duration:0.18 }}>
              {aba==='agenda'     && <AgendaTab />}
              {aba==='vacinas'    && <VacinasTab />}
              {aba==='lembretes'  && <LembretesTab />}
              {aba==='documentos' && <DocumentosTab />}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
      <BottomNav />
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// ABA AGENDA
// ══════════════════════════════════════════════════════════════════════════
function AgendaTab() {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()
  const { obterInfoAutor } = useCuidadores(bebeAtivo?.id)
  const { agendarCompromissos } = useNotificacoes()
  const [eventos, setEventos] = useState<EventoAgenda[]>([])
  const [loading, setLoading] = useState(true)
  const [mostrarForm, setMostrarForm] = useState(false)
  // form
  const [tipo, setTipo] = useState<'consulta'|'exame'|'outro'>('consulta')
  const [titulo, setTitulo] = useState('')
  const [dataHora, setDataHora] = useState(toInputDT())
  const [local, setLocal] = useState('')
  const [obs, setObs] = useState('')
  const [salvando, setSalvando] = useState(false)

  const buscar = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)
    const { data } = await supabase.from('agenda').select('*')
      .eq('bebe_id', bebeAtivo.id).order('data_hora')
    const lista = data ?? []
    setEventos(lista)
    // Agenda notificações para todos os compromissos futuros não concluídos
    const futuros = lista.filter(e => !e.concluido && new Date(e.data_hora) > new Date())
    agendarCompromissos(futuros)
    setLoading(false)
  }, [bebeAtivo, agendarCompromissos])

  useEffect(() => { buscar() }, [buscar])

  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['agenda'],
    userId: user?.id,
    onChange: buscar,
  })

  const salvar = async () => {
    if (!bebeAtivo || !user || !titulo.trim()) return
    setSalvando(true)
    await supabase.from('agenda').insert({
      bebe_id: bebeAtivo.id, tipo, titulo: titulo.trim(),
      data_hora: new Date(dataHora).toISOString(),
      local: local.trim() || null, observacao: obs.trim() || null,
      registrado_por: user.id,
    })
    setTitulo(''); setLocal(''); setObs(''); setMostrarForm(false)
    setSalvando(false); buscar()
  }

  const toggleConcluido = async (ev: EventoAgenda) => {
    await supabase.from('agenda').update({ concluido: !ev.concluido }).eq('id', ev.id)
    buscar()
  }

  const deletar = async (id: string) => {
    await supabase.from('agenda').delete().eq('id', id)
    buscar()
  }

  const futuros  = eventos.filter(e => !e.concluido && new Date(e.data_hora) >= new Date())
  const passados = eventos.filter(e =>  e.concluido || new Date(e.data_hora) <  new Date())

  return (
    <div className="extras-tab">
      {/* Botão adicionar */}
      <button id="btn-nova-agenda" className="extras-fab" onClick={() => setMostrarForm(v => !v)}>
        {mostrarForm ? <X size={18}/> : <Plus size={18}/>}
        {mostrarForm ? 'Cancelar' : 'Novo evento'}
      </button>

      {/* Formulário */}
      <AnimatePresence>
        {mostrarForm && (
          <motion.div className="extras-form"
            initial={{ height:0, opacity:0 }} animate={{ height:'auto', opacity:1 }}
            exit={{ height:0, opacity:0 }} transition={{ duration:0.25 }}>
            <div className="modal-chips" style={{ marginBottom:'0.5rem' }}>
              {(['consulta','exame','outro'] as const).map(t => (
                <button key={t} className={`ob-chip ${tipo===t?'ob-chip-ativo':''}`}
                  onClick={() => setTipo(t)}>
                  {TIPO_ROTULO[t]} {t.charAt(0).toUpperCase()+t.slice(1)}
                </button>
              ))}
            </div>
            <input className="ob-input" placeholder="Título (ex: Pediatra Dr. Silva)"
              value={titulo} onChange={e => setTitulo(e.target.value)} />
            <input className="ob-input ob-input-time-edit" type="datetime-local"
              value={dataHora} onChange={e => setDataHora(e.target.value)} />
            <input className="ob-input" placeholder="Local (opcional)"
              value={local} onChange={e => setLocal(e.target.value)} />
            <textarea className="ob-input" placeholder="Observações (opcional)"
              rows={2} value={obs} onChange={e => setObs(e.target.value)} />
            <button className="btn-primary" onClick={salvar} disabled={salvando || !titulo.trim()}>
              {salvando ? 'Salvando...' : 'Salvar evento'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div>{[...Array(3)].map((_,i) => <div key={i} className="historico-skeleton" style={{marginBottom:8}}/>)}</div>
      ) : eventos.length === 0 ? (
        <div className="historico-vazio"><Calendar size={36}/><p>Nenhum evento na agenda.</p></div>
      ) : (
        <>
          {futuros.length > 0 && (
            <div>
              <p className="extras-secao-titulo">Próximos</p>
              {futuros.map((ev,i) => {
                const infoAutor = ev.registrado_por ? obterInfoAutor(ev.registrado_por) : null
                return (
                  <motion.div key={ev.id} className="extras-item"
                    initial={{opacity:0,x:-14}} animate={{opacity:1,x:0}} transition={{delay:i*0.04}}>
                    <span className="extras-emoji">{TIPO_ROTULO[ev.tipo]}</span>
                    <div className="extras-item-info">
                      <p className="extras-item-titulo">{ev.titulo}</p>
                      <p className="extras-item-sub">
                        {formatDH(ev.data_hora)}
                        {ev.local ? ` · ${ev.local}` : ''}
                        {infoAutor && (
                          <span
                            className={`historico-card-autor-badge ${infoAutor.ehVoce ? 'autor-badge-voce' : 'autor-badge-outro'}`}
                            title={`Criado por ${infoAutor.textoBadge}`}
                          >
                            <User size={10} />
                            <span>{infoAutor.textoBadge}</span>
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="extras-item-acoes">
                      <button className="historico-btn-editar" title="Marcar como feito"
                        onClick={() => toggleConcluido(ev)}><Check size={13}/></button>
                      <button className="historico-btn-editar extras-btn-del"
                        onClick={() => deletar(ev.id)}><Trash2 size={13}/></button>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
          {passados.length > 0 && (
            <div style={{marginTop:'0.75rem'}}>
              <p className="extras-secao-titulo" style={{opacity:0.5}}>Concluídos / passados</p>
              {passados.map((ev,i) => {
                const infoAutor = ev.registrado_por ? obterInfoAutor(ev.registrado_por) : null
                return (
                  <motion.div key={ev.id} className="extras-item extras-item-done"
                    initial={{opacity:0,x:-14}} animate={{opacity:1,x:0}} transition={{delay:i*0.04}}>
                    <span className="extras-emoji" style={{opacity:0.5}}>{TIPO_ROTULO[ev.tipo]}</span>
                    <div className="extras-item-info">
                      <p className="extras-item-titulo extras-item-done-txt">{ev.titulo}</p>
                      <p className="extras-item-sub">
                        {formatDH(ev.data_hora)}
                        {infoAutor && (
                          <span
                            className={`historico-card-autor-badge ${infoAutor.ehVoce ? 'autor-badge-voce' : 'autor-badge-outro'}`}
                            title={`Criado por ${infoAutor.textoBadge}`}
                          >
                            <User size={10} />
                            <span>{infoAutor.textoBadge}</span>
                          </span>
                        )}
                      </p>
                    </div>
                    <button className="historico-btn-editar extras-btn-del"
                      onClick={() => deletar(ev.id)}><Trash2 size={13}/></button>
                  </motion.div>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// ABA VACINAS
// ══════════════════════════════════════════════════════════════════════════
function VacinasTab() {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()
  const [refs, setRefs]   = useState<VacinaRef[]>([])
  const [regs, setRegs]   = useState<VacinaReg[]>([])
  const [loading, setLoading] = useState(true)
  const [expandida, setExpandida] = useState<number|null>(null)

  const buscar = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)
    const [{ data: r }, { data: v }] = await Promise.all([
      supabase.from('vacinas_referencia').select('*').order('semanas_ideal'),
      supabase.from('vacinas_registradas').select('*').eq('bebe_id', bebeAtivo.id),
    ])
    setRefs(r ?? [])
    setRegs(v ?? [])
    setLoading(false)
  }, [bebeAtivo])

  useEffect(() => { buscar() }, [buscar])

  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['vacinas_registradas'],
    userId: user?.id,
    onChange: buscar,
  })

  const toggleVacina = async (ref: VacinaRef) => {
    if (!bebeAtivo || !user) return
    const reg = regs.find(r => r.vacina_ref_id === ref.id)
    if (reg) {
      await supabase.from('vacinas_registradas').delete().eq('id', reg.id)
      setRegs(prev => prev.filter(r => r.id !== reg.id))
    } else {
      const { data } = await supabase.from('vacinas_registradas').insert({
        bebe_id: bebeAtivo.id, vacina_ref_id: ref.id,
        tomada_em: new Date().toISOString().slice(0,10),
        registrado_por: user.id,
      }).select().single()
      if (data) setRegs(prev => [...prev, data])
    }
  }

  const semanasBebe = bebeAtivo ? idadeSemanas(bebeAtivo.data_nascimento) : 0
  const tomadas = new Set(regs.map(r => r.vacina_ref_id))

  // Agrupa por faixa de idade
  const grupos: Record<string, VacinaRef[]> = {}
  for (const ref of refs) {
    const w = ref.semanas_ideal
    const label = w === 0 ? 'Ao nascer'
      : w <= 9  ? '2 meses'
      : w <= 18 ? '4 meses'
      : w <= 27 ? '6 meses'
      : w <= 40 ? '9 meses'
      : w <= 53 ? '12 meses'
      : w <= 66 ? '15 meses'
      : `${Math.round(w/4)} meses`
    grupos[label] = grupos[label] ?? []
    grupos[label].push(ref)
  }

  if (loading) return <div>{[...Array(4)].map((_,i)=><div key={i} className="historico-skeleton" style={{marginBottom:8}}/>)}</div>

  return (
    <div className="extras-tab">
      <p className="extras-hint">Toque na vacina para marcar como tomada · {bebeAtivo?.nome} está na semana {semanasBebe}</p>
      {Object.entries(grupos).map(([grupo, vacinas]) => {
        const todasTomadas = vacinas.every(v => tomadas.has(v.id))
        const faixaAtual = vacinas.some(v => Math.abs(v.semanas_ideal - semanasBebe) <= 4)
        return (
          <div key={grupo} className={`vacinas-grupo ${faixaAtual ? 'vacinas-grupo-atual' : ''}`}>
            <button className="vacinas-grupo-header"
              onClick={() => setExpandida(expandida===vacinas[0].id ? null : vacinas[0].id)}>
              <span className="vacinas-grupo-label">
                {todasTomadas ? '' : faixaAtual ? '' : ''} {grupo}
              </span>
              <span className="vacinas-grupo-prog">{vacinas.filter(v=>tomadas.has(v.id)).length}/{vacinas.length}</span>
              <ChevronDown size={14} style={{ transform: expandida===vacinas[0].id ? 'rotate(180deg)' : 'none', transition:'0.2s' }}/>
            </button>
            <AnimatePresence>
              {expandida===vacinas[0].id && (
                <motion.div initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}}
                  exit={{height:0,opacity:0}} transition={{duration:0.22}}>
                  {vacinas.map(ref => {
                    const tomada = tomadas.has(ref.id)
                    return (
                      <button key={ref.id} className={`vacina-item ${tomada?'vacina-tomada':''}`}
                        onClick={() => toggleVacina(ref)}>
                        <span className={`vacina-check ${tomada?'vacina-check-on':''}`}><Check size={11}/></span>
                        <div className="vacina-info">
                          <p className="vacina-nome">{ref.nome}{ref.dose > 1 ? ` (D${ref.dose})` : ''}</p>
                          {ref.descricao && <p className="vacina-desc">{ref.descricao}</p>}
                        </div>
                      </button>
                    )
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// ABA LEMBRETES
// ══════════════════════════════════════════════════════════════════════════
function LembretesTab() {
  const { bebeAtivo } = useBebe()
  const { agendarLembretes } = useNotificacoes()
  const { user } = useAuth()
  const [lembretes, setLembretes] = useState<Lembrete[]>([])
  const [loading, setLoading] = useState(true)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [descricao, setDescricao] = useState('')
  const [dataHora, setDataHora] = useState(toInputDT())
  const [recorrencia, setRecorrencia] = useState<'nenhuma'|'diaria'|'semanal'|'mensal'>('nenhuma')
  const [salvando, setSalvando] = useState(false)

  const buscar = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)
    const { data } = await supabase.from('lembretes').select('*')
      .eq('bebe_id', bebeAtivo.id).order('data_hora')
    setLembretes(data ?? [])
    setLoading(false)
  }, [bebeAtivo])

  useEffect(() => { buscar() }, [buscar])

  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['lembretes'],
    userId: user?.id,
    onChange: buscar,
  })

  const salvar = async () => {
    if (!bebeAtivo || !user || !titulo.trim()) return
    setSalvando(true)
    await supabase.from('lembretes').insert({
      bebe_id: bebeAtivo.id, titulo: titulo.trim(),
      descricao: descricao.trim() || null,
      data_hora: new Date(dataHora).toISOString(),
      recorrencia, registrado_por: user.id,
    })
    setTitulo(''); setDescricao(''); setMostrarForm(false)
    setSalvando(false); buscar()
  }

  const toggleAtivo = async (l: Lembrete) => {
    await supabase.from('lembretes').update({ ativo: !l.ativo }).eq('id', l.id)
    setLembretes(prev => prev.map(x => x.id===l.id ? {...x, ativo:!x.ativo} : x))
  }

  const deletar = async (id: string) => {
    await supabase.from('lembretes').delete().eq('id', id)
    setLembretes(prev => prev.filter(x => x.id !== id))
  }

  return (
    <div className="extras-tab">
      {/* Checklist de hoje (morava na Home; tesoura 29/12) */}
      <LembretesCardHome
        onAgendarNotificacoes={(lista) => {
          if (bebeAtivo) agendarLembretes(lista, bebeAtivo.nome)
        }}
      />
      <button id="btn-novo-lembrete" className="extras-fab" onClick={() => setMostrarForm(v=>!v)}>
        {mostrarForm ? <X size={18}/> : <Plus size={18}/>}
        {mostrarForm ? 'Cancelar' : 'Novo lembrete'}
      </button>

      <AnimatePresence>
        {mostrarForm && (
          <motion.div className="extras-form"
            initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}}
            exit={{height:0,opacity:0}} transition={{duration:0.25}}>
            <input className="ob-input" placeholder="Título (ex: Vitamina D)"
              value={titulo} onChange={e => setTitulo(e.target.value)} />
            <input className="ob-input ob-input-time-edit" type="datetime-local"
              value={dataHora} onChange={e => setDataHora(e.target.value)} />
            <div className="modal-chips">
              {(['nenhuma','diaria','semanal','mensal'] as const).map(r => (
                <button key={r} className={`ob-chip ${recorrencia===r?'ob-chip-ativo':''}`}
                  onClick={() => setRecorrencia(r)}>
                  {REC_LABEL[r]}
                </button>
              ))}
            </div>
            <textarea className="ob-input" placeholder="Notas (opcional)"
              rows={2} value={descricao} onChange={e => setDescricao(e.target.value)} />
            <button className="btn-primary" onClick={salvar} disabled={salvando || !titulo.trim()}>
              {salvando ? 'Salvando...' : 'Salvar lembrete'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div>{[...Array(3)].map((_,i) => <div key={i} className="historico-skeleton" style={{marginBottom:8}}/>)}</div>
      ) : lembretes.length === 0 ? (
        <div className="historico-vazio"><Bell size={36}/><p>Nenhum lembrete ainda.</p></div>
      ) : (
        <div>
          {lembretes.map((l,i) => (
            <motion.div key={l.id} className={`extras-item ${!l.ativo?'extras-item-done':''}`}
              initial={{opacity:0,x:-14}} animate={{opacity:1,x:0}} transition={{delay:i*0.04}}>
              <button className={`lembrete-toggle ${l.ativo?'lembrete-toggle-on':''}`}
                onClick={() => toggleAtivo(l)}>
                <Bell size={14}/>
              </button>
              <div className="extras-item-info">
                <p className={`extras-item-titulo ${!l.ativo?'extras-item-done-txt':''}`}>{l.titulo}</p>
                <p className="extras-item-sub">
                  {formatDH(l.data_hora)}
                  {l.recorrencia !== 'nenhuma' && ` · ${REC_LABEL[l.recorrencia]}`}
                </p>
              </div>
              <button className="historico-btn-editar extras-btn-del"
                onClick={() => deletar(l.id)}><Trash2 size={13}/></button>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}

