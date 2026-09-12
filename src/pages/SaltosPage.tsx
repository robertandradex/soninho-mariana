import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useBebe } from '../contexts/BebeContext'
import { useAuth } from '../contexts/AuthContext'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { Check, ChevronDown, ChevronUp, Zap, Star, Baby, AlertCircle, Heart, Lightbulb } from 'lucide-react'

// ── Tipos ────────────────────────────────────────────────────────────────
interface Salto {
  id: number
  nome: string
  semana_ini: number
  semana_fim: number
  descricao: string
  cor: string
  sinais: string[]
  como_ajudar: string[]
}

interface Habilidade {
  id: number
  salto_id: number | null
  semana_ini: number
  semana_fim: number
  categoria: string
  nome: string
  descricao: string
  registrada?: boolean
}

interface Atividade {
  id: number
  salto_id: number
  nome: string
  descricao: string
  duracao_min: number | null
  categoria: string
  materiais: string
}

const CATEGORIA_EMOJI: Record<string, string> = {
  motor: '💪', cognitivo: '🧠', social: '💛', sensorial: '👀', linguagem: '💬',
}

const ATIVIDADE_EMOJI: Record<string, string> = {
  sensorial: '✨', motor: '🏃', cognitivo: '🧩', social: '🤝', linguagem: '💬', brincadeira: '🎮',
}

function idadeSemanas(dataNascimento: string) {
  const diff = Date.now() - new Date(dataNascimento).getTime()
  return Math.floor(diff / (1000 * 60 * 60 * 24 * 7))
}

// ── Componente principal ──────────────────────────────────────────────────
export default function SaltosPage() {
  const { bebeAtivo } = useBebe()
  const { user } = useAuth()
  const [saltos, setSaltos]         = useState<Salto[]>([])
  const [habilidades, setHabilidades] = useState<Habilidade[]>([])
  const [atividades, setAtividades]   = useState<Atividade[]>([])
  const [saltoAberto, setSaltoAberto] = useState<number | null>(null)
  const [secaoAberta, setSecaoAberta] = useState<'sinais'|'habilidades'|'atividades'|'ajuda'|null>('atividades')
  const [loading, setLoading]         = useState(true)

  const semanaAtual = bebeAtivo ? idadeSemanas(bebeAtivo.data_nascimento) : 0

  const buscarDados = useCallback(async () => {
    if (!bebeAtivo) return
    setLoading(true)

    const [{ data: s }, { data: h }, { data: a }, { data: reg }] = await Promise.all([
      supabase.from('saltos_referencia').select('*').order('semana_ini'),
      supabase.from('habilidades_referencia').select('*').order('semana_ini'),
      supabase.from('atividades_referencia').select('*'),
      supabase.from('habilidades_registradas')
        .select('habilidade_id, registrado_em')
        .eq('bebe_id', bebeAtivo.id),
    ])

    const registradas = new Set((reg ?? []).map((r) => r.habilidade_id))
    const habilidadesComStatus = (h ?? []).map((hab) => ({
      ...hab,
      registrada: registradas.has(hab.id),
    }))

    setSaltos(s ?? [])
    setHabilidades(habilidadesComStatus)
    setAtividades(a ?? [])
    setLoading(false)
  }, [bebeAtivo])

  useEffect(() => { buscarDados() }, [buscarDados])

  // Recarrega apenas o status das habilidades sem piscar a tela
  const recarregarHabilidades = useCallback(async () => {
    if (!bebeAtivo) return
    const { data: reg } = await supabase
      .from('habilidades_registradas')
      .select('habilidade_id, registrado_em')
      .eq('bebe_id', bebeAtivo.id)

    const registradas = new Set((reg ?? []).map((r) => r.habilidade_id))
    setHabilidades((prev) =>
      prev.map((hab) => ({
        ...hab,
        registrada: registradas.has(hab.id),
      }))
    )
  }, [bebeAtivo])

  // Realtime: sincroniza marcação de habilidades/desenvolvimento instantaneamente entre dispositivos
  useRealtimeSync({
    bebeId: bebeAtivo?.id,
    tabelas: ['habilidades_registradas'],
    userId: user?.id,
    onChange: recarregarHabilidades,
  })

  // Auto-abre o salto atual
  useEffect(() => {
    if (saltos.length === 0) return
    const atual = saltos.find(s => semanaAtual >= s.semana_ini && semanaAtual <= s.semana_fim)
    const proximo = saltos.find(s => s.semana_ini > semanaAtual && s.semana_ini - semanaAtual <= 4)
    if (atual) setSaltoAberto(atual.id)
    else if (proximo) setSaltoAberto(proximo.id)
  }, [saltos, semanaAtual])

  const toggleHabilidade = async (hab: Habilidade) => {
    if (!bebeAtivo || !user) return
    if (hab.registrada) {
      await supabase.from('habilidades_registradas')
        .delete().eq('bebe_id', bebeAtivo.id).eq('habilidade_id', hab.id)
    } else {
      await supabase.from('habilidades_registradas')
        .insert({ bebe_id: bebeAtivo.id, habilidade_id: hab.id, registrado_por: user.id })
    }
    setHabilidades(prev => prev.map(h => h.id === hab.id ? { ...h, registrada: !h.registrada } : h))
  }

  const statusSalto = (s: Salto) => {
    if (semanaAtual >= s.semana_ini && semanaAtual <= s.semana_fim) return 'atual'
    if (s.semana_ini > semanaAtual && s.semana_ini - semanaAtual <= 4) return 'proximo'
    if (s.semana_fim < semanaAtual) return 'passado'
    return 'futuro'
  }

  const habDoSalto    = (id: number) => habilidades.filter(h => h.salto_id === id)
  const atividadesDoSalto = (id: number) => atividades.filter(a => a.salto_id === id)

  const saltoAtualOuProximo = saltos.find(s => {
    const st = statusSalto(s)
    return st === 'atual' || st === 'proximo'
  })

  if (!bebeAtivo) return null

  return (
    <div className="saltos-container">

      {/* Semana atual */}
      <motion.div className="saltos-semana-badge"
        initial={{ opacity:0, y:-10 }} animate={{ opacity:1, y:0 }}>
        <Baby size={14} />
        <span>{bebeAtivo.nome} está na <strong>semana {semanaAtual}</strong></span>
      </motion.div>

      {loading ? (
        <div>{[...Array(4)].map((_,i) =>
          <div key={i} className="historico-skeleton" style={{ height:72, marginBottom:8 }}/>)}</div>
      ) : (
        <>
          {/* ── Card destaque ─────────────────────────────── */}
          {saltoAtualOuProximo && (
            <motion.div className={`salto-destaque salto-destaque-${statusSalto(saltoAtualOuProximo)}`}
              style={{ borderColor: saltoAtualOuProximo.cor + '60' }}
              initial={{ opacity:0, scale:0.96 }} animate={{ opacity:1, scale:1 }} transition={{ delay:0.1 }}>
              <div className="salto-destaque-topo">
                <span className="salto-destaque-badge"
                  style={{ background: saltoAtualOuProximo.cor+'28', color: saltoAtualOuProximo.cor }}>
                  {statusSalto(saltoAtualOuProximo)==='atual'
                    ? <><Zap size={12}/> Em andamento</>
                    : <><Star size={12}/> Em {saltoAtualOuProximo.semana_ini-semanaAtual} semanas</>}
                </span>
                <span className="salto-semanas" style={{ color: saltoAtualOuProximo.cor }}>
                  sem. {saltoAtualOuProximo.semana_ini}–{saltoAtualOuProximo.semana_fim}
                </span>
              </div>
              <h3 className="salto-destaque-nome">{saltoAtualOuProximo.nome}</h3>
              <p className="salto-destaque-desc">{saltoAtualOuProximo.descricao}</p>

              {/* Mini-sinais no destaque */}
              {(saltoAtualOuProximo.sinais ?? []).length > 0 && (
                <div className="salto-destaque-sinais">
                  <p className="salto-secao-titulo" style={{fontSize:'0.7rem',marginBottom:'0.4rem'}}>
                    <AlertCircle size={11}/> Sinais comuns agora
                  </p>
                  <ul className="salto-sinais-list">
                    {saltoAtualOuProximo.sinais.slice(0,3).map((s,i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </motion.div>
          )}

          {/* ── Timeline de saltos ─────────────────────────── */}
          <div className="saltos-lista">
            {saltos.map((salto, i) => {
              const status   = statusSalto(salto)
              const aberto   = saltoAberto === salto.id
              const habs     = habDoSalto(salto.id)
              const atv      = atividadesDoSalto(salto.id)
              const habsOk   = habs.filter(h => h.registrada).length
              const sinais   = salto.sinais ?? []
              const ajuda    = salto.como_ajudar ?? []

              return (
                <motion.div key={salto.id}
                  className={`salto-card salto-card-${status}`}
                  style={{ borderLeftColor: status!=='futuro' ? salto.cor : undefined }}
                  initial={{ opacity:0, x:-20 }} animate={{ opacity:1, x:0 }}
                  transition={{ delay: i*0.04 }}>

                  {/* Header clicável */}
                  <button className="salto-card-header"
                    onClick={() => setSaltoAberto(aberto ? null : salto.id)}>
                    <div className="salto-card-left">
                      <div className="salto-bolinha"
                        style={{ background: status!=='futuro' ? salto.cor : undefined }}>
                        {status==='passado' ? <Check size={10}/> : i+1}
                      </div>
                      <div>
                        <p className="salto-card-nome">{salto.nome}</p>
                        <p className="salto-card-semana">
                          Semana {salto.semana_ini}–{salto.semana_fim}
                          {status==='atual'   && <span className="salto-badge-atual"> · agora</span>}
                          {status==='proximo' && <span className="salto-badge-proximo"> · em breve</span>}
                          {status==='passado' && habs.length>0 &&
                            <span className="salto-badge-progresso"> · {habsOk}/{habs.length} hab.</span>}
                        </p>
                      </div>
                    </div>
                    {aberto ? <ChevronUp size={16} className="salto-chevron"/> : <ChevronDown size={16} className="salto-chevron"/>}
                  </button>

                  {/* Corpo expandido */}
                  <AnimatePresence>
                    {aberto && (
                      <motion.div className="salto-card-body"
                        initial={{ height:0, opacity:0 }} animate={{ height:'auto', opacity:1 }}
                        exit={{ height:0, opacity:0 }} transition={{ duration:0.25 }}>

                        <p className="salto-desc">{salto.descricao}</p>

                        {/* ── Sinais ── */}
                        {sinais.length > 0 && (
                          <div className="salto-secao-collapse">
                            <button className="salto-secao-btn"
                              onClick={() => setSecaoAberta(secaoAberta==='sinais' ? null : 'sinais')}>
                              <span className="salto-secao-titulo">
                                <AlertCircle size={13}/> Sinais que ela está neste salto
                              </span>
                              {secaoAberta==='sinais' ? <ChevronUp size={13}/> : <ChevronDown size={13}/>}
                            </button>
                            <AnimatePresence>
                              {secaoAberta==='sinais' && (
                                <motion.ul className="salto-sinais-list salto-sinais-full"
                                  initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}}
                                  exit={{height:0,opacity:0}} transition={{duration:0.2}}>
                                  {sinais.map((s,j) => <li key={j}>{s}</li>)}
                                </motion.ul>
                              )}
                            </AnimatePresence>
                          </div>
                        )}

                        {/* ── Habilidades ── */}
                        {habs.length > 0 && (
                          <div className="salto-secao-collapse">
                            <button className="salto-secao-btn"
                              onClick={() => setSecaoAberta(secaoAberta==='habilidades' ? null : 'habilidades')}>
                              <span className="salto-secao-titulo">
                                <Star size={13}/> Habilidades desta fase
                                <span className="salto-prog-pill">{habsOk}/{habs.length}</span>
                              </span>
                              {secaoAberta==='habilidades' ? <ChevronUp size={13}/> : <ChevronDown size={13}/>}
                            </button>
                            <AnimatePresence>
                              {secaoAberta==='habilidades' && (
                                <motion.div className="salto-habilidades"
                                  initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}}
                                  exit={{height:0,opacity:0}} transition={{duration:0.2}}>
                                  {habs.map(hab => (
                                    <button key={hab.id}
                                      className={`hab-item ${hab.registrada?'hab-registrada':''}`}
                                      onClick={() => toggleHabilidade(hab)}
                                      title={hab.descricao}>
                                      <span className="hab-cat">{CATEGORIA_EMOJI[hab.categoria]}</span>
                                      <div className="hab-texto">
                                        <span className="hab-nome">{hab.nome}</span>
                                        {hab.descricao && <span className="hab-detalhe">{hab.descricao}</span>}
                                      </div>
                                      <span className={`hab-check ${hab.registrada?'hab-check-on':''}`}>
                                        <Check size={11}/>
                                      </span>
                                    </button>
                                  ))}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}

                        {/* ── Atividades ── */}
                        {atv.length > 0 && (
                          <div className="salto-secao-collapse">
                            <button className="salto-secao-btn"
                              onClick={() => setSecaoAberta(secaoAberta==='atividades' ? null : 'atividades')}>
                              <span className="salto-secao-titulo">
                                <Lightbulb size={13}/> Atividades sugeridas
                                <span className="salto-prog-pill" style={{background:'rgba(139,92,246,0.15)',color:'var(--purple-400)'}}>
                                  {atv.length}
                                </span>
                              </span>
                              {secaoAberta==='atividades' ? <ChevronUp size={13}/> : <ChevronDown size={13}/>}
                            </button>
                            <AnimatePresence>
                              {secaoAberta==='atividades' && (
                                <motion.div className="salto-atividades"
                                  initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}}
                                  exit={{height:0,opacity:0}} transition={{duration:0.2}}>
                                  {atv.map((a,j) => (
                                    <motion.div key={a.id} className="atv-card"
                                      initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}
                                      transition={{delay:j*0.04}}>
                                      <div className="atv-card-header">
                                        <span className="atv-emoji">{ATIVIDADE_EMOJI[a.categoria??'brincadeira']}</span>
                                        <div className="atv-card-info">
                                          <p className="atv-nome">{a.nome}</p>
                                          <div className="atv-meta">
                                            {a.duracao_min && (
                                              <span className="atv-tag">⏱ {a.duracao_min} min</span>
                                            )}
                                            {a.categoria && (
                                              <span className="atv-tag">{a.categoria}</span>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                      <p className="atv-desc">{a.descricao}</p>
                                      {a.materiais && a.materiais !== 'Nenhum' && (
                                        <p className="atv-materiais">🎒 {a.materiais}</p>
                                      )}
                                    </motion.div>
                                  ))}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}

                        {/* ── Como ajudar ── */}
                        {ajuda.length > 0 && (
                          <div className="salto-secao-collapse">
                            <button className="salto-secao-btn"
                              onClick={() => setSecaoAberta(secaoAberta==='ajuda' ? null : 'ajuda')}>
                              <span className="salto-secao-titulo">
                                <Heart size={13}/> Como ajudar nesta fase
                              </span>
                              {secaoAberta==='ajuda' ? <ChevronUp size={13}/> : <ChevronDown size={13}/>}
                            </button>
                            <AnimatePresence>
                              {secaoAberta==='ajuda' && (
                                <motion.ul className="salto-ajuda-list"
                                  initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}}
                                  exit={{height:0,opacity:0}} transition={{duration:0.2}}>
                                  {ajuda.map((tip,j) => (
                                    <li key={j}><span className="ajuda-bullet">💜</span>{tip}</li>
                                  ))}
                                </motion.ul>
                              )}
                            </AnimatePresence>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )
            })}
          </div>

          {/* Habilidades gerais da semana */}
          {habilidades.filter(h => !h.salto_id && semanaAtual >= h.semana_ini && semanaAtual <= h.semana_fim).length > 0 && (
            <div className="salto-secao" style={{ marginTop:'1.5rem' }}>
              <p className="salto-secao-titulo"><Baby size={14}/> Habilidades da semana {semanaAtual}</p>
              <div className="salto-habilidades">
                {habilidades
                  .filter(h => !h.salto_id && semanaAtual >= h.semana_ini && semanaAtual <= h.semana_fim)
                  .map(hab => (
                    <button key={hab.id}
                      className={`hab-item ${hab.registrada?'hab-registrada':''}`}
                      onClick={() => toggleHabilidade(hab)}>
                      <span className="hab-cat">{CATEGORIA_EMOJI[hab.categoria]}</span>
                      <div className="hab-texto">
                        <span className="hab-nome">{hab.nome}</span>
                        {hab.descricao && <span className="hab-detalhe">{hab.descricao}</span>}
                      </div>
                      <span className={`hab-check ${hab.registrada?'hab-check-on':''}`}><Check size={11}/></span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
