import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../contexts/AuthContext'
import { useBebe } from '../contexts/BebeContext'
import BottomNav from '../components/BottomNav'
import { supabase } from '../lib/supabase'
import { useConfiguracoes } from '../hooks/useConfiguracoes'
import {
  LogOut, Copy, Check, User, Pencil, X, Save,
  Share2, ChevronRight, Scale, Ruler, Heart, Bell
} from 'lucide-react'

function calcularIdade(dataNasc: string) {
  const diff = Date.now() - new Date(dataNasc).getTime()
  const semanas = Math.floor(diff / (7 * 24 * 3600 * 1000))
  const meses   = Math.floor(semanas / 4.33)
  const dias    = Math.floor(diff / (24 * 3600 * 1000))
  if (meses > 0) return `${meses} ${meses === 1 ? 'mês' : 'meses'}`
  if (semanas > 0) return `${semanas} semana${semanas > 1 ? 's' : ''}`
  return `${dias} dias`
}

export default function PerfilPage() {
  const { perfil, signOut } = useAuth()
  const { bebeAtivo, recarregarBebe } = useBebe()
  const { config, atualizarNotif } = useConfiguracoes()

  // ── Editar bebê ────────────────────────────────────────────
  const [editandoBebe, setEditandoBebe] = useState(false)
  const [bebeNome,       setBebeNome]       = useState(bebeAtivo?.nome ?? '')
  const [bebeDataNasc,   setBebeDataNasc]   = useState(bebeAtivo?.data_nascimento ?? '')
  const [bebePeso,       setBebePeso]       = useState(bebeAtivo?.peso_kg?.toString() ?? '')
  const [bebeAltura,     setBebeAltura]     = useState(bebeAtivo?.altura_cm?.toString() ?? '')
  const [bebeGenero,     setBebeGenero]     = useState<string>(bebeAtivo?.genero ?? '')
  const [bebeAleitamento,setBebeAleitamento]= useState<string>(bebeAtivo?.aleitamento ?? '')
  const [salvandoBebe, setSalvandoBebe] = useState(false)

  const abrirEditBebe = () => {
    setBebeNome(bebeAtivo?.nome ?? '')
    setBebeDataNasc(bebeAtivo?.data_nascimento ?? '')
    setBebePeso(bebeAtivo?.peso_kg?.toString() ?? '')
    setBebeAltura(bebeAtivo?.altura_cm?.toString() ?? '')
    setBebeGenero(bebeAtivo?.genero ?? '')
    setBebeAleitamento(bebeAtivo?.aleitamento ?? '')
    setEditandoBebe(true)
  }

  const salvarBebe = async () => {
    if (!bebeAtivo || !bebeNome.trim()) return
    setSalvandoBebe(true)
    await supabase.from('bebes').update({
      nome: bebeNome.trim(),
      data_nascimento: bebeDataNasc,
      peso_kg: bebePeso ? parseFloat(bebePeso) : null,
      altura_cm: bebeAltura ? parseFloat(bebeAltura) : null,
      genero: bebeGenero || null,
      aleitamento: bebeAleitamento || null,
    }).eq('id', bebeAtivo.id)
    await recarregarBebe()
    setSalvandoBebe(false)
    setEditandoBebe(false)
  }

  // ── Editar usuário ─────────────────────────────────────────
  const [editandoUser, setEditandoUser] = useState(false)
  const [userName, setUserName] = useState(perfil?.nome ?? '')
  const [salvandoUser, setSalvandoUser] = useState(false)

  const salvarUser = async () => {
    if (!perfil || !userName.trim()) return
    setSalvandoUser(true)
    await supabase.from('usuarios').update({ nome: userName.trim() }).eq('id', perfil.id)
    setSalvandoUser(false)
    setEditandoUser(false)
  }

  // ── Convite ────────────────────────────────────────────────
  const [codigoConvite, setCodigoConvite] = useState('')
  const [gerandoConvite, setGerandoConvite] = useState(false)
  const [copiado, setCopiado] = useState(false)

  const gerarConvite = useCallback(async () => {
    if (!bebeAtivo || !perfil) return
    setGerandoConvite(true)
    const { data } = await supabase.from('convites')
      .insert({ bebe_id: bebeAtivo.id, criado_por: perfil.id })
      .select('codigo').single()
    if (data) setCodigoConvite(data.codigo)
    setGerandoConvite(false)
  }, [bebeAtivo, perfil])

  const copiarCodigo = () => {
    navigator.clipboard.writeText(codigoConvite)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <div className="app-shell">
      <div className="page-content">
        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}>

          <h1 className="page-titulo">Perfil</h1>

          {/* ── Card do bebê ────────────────────────────────── */}
          <div className="perfil-secao-wrap">
            <div className="perfil-bebe-header">
              <div className="perfil-bebe-avatar">👶</div>
              <div className="perfil-bebe-info">
                <p className="perfil-bebe-nome">{bebeAtivo?.nome ?? '—'}</p>
                {bebeAtivo && (
                  <p className="perfil-bebe-idade">
                    {calcularIdade(bebeAtivo.data_nascimento)}
                    {bebeAtivo.genero ? ` · ${bebeAtivo.genero}` : ''}
                  </p>
                )}
              </div>
              <button id="btn-editar-bebe" className="perfil-btn-edit"
                onClick={() => editandoBebe ? setEditandoBebe(false) : abrirEditBebe()}>
                {editandoBebe ? <X size={16}/> : <Pencil size={16}/>}
              </button>
            </div>

            {/* Stats do bebê */}
            {bebeAtivo && !editandoBebe && (
              <div className="perfil-stats">
                {bebeAtivo.peso_kg && (
                  <div className="perfil-stat">
                    <Scale size={14} className="perfil-stat-icon"/>
                    <p className="perfil-stat-val">{bebeAtivo.peso_kg} kg</p>
                    <p className="perfil-stat-label">Peso</p>
                  </div>
                )}
                {bebeAtivo.altura_cm && (
                  <div className="perfil-stat">
                    <Ruler size={14} className="perfil-stat-icon"/>
                    <p className="perfil-stat-val">{bebeAtivo.altura_cm} cm</p>
                    <p className="perfil-stat-label">Altura</p>
                  </div>
                )}
                {bebeAtivo.aleitamento && (
                  <div className="perfil-stat">
                    <Heart size={14} className="perfil-stat-icon"/>
                    <p className="perfil-stat-val" style={{ fontSize:'0.72rem' }}>{bebeAtivo.aleitamento}</p>
                    <p className="perfil-stat-label">Aliment.</p>
                  </div>
                )}
              </div>
            )}

            {/* Form de edição do bebê */}
            <AnimatePresence>
              {editandoBebe && (
                <motion.div className="perfil-edit-form"
                  initial={{ height:0, opacity:0 }} animate={{ height:'auto', opacity:1 }}
                  exit={{ height:0, opacity:0 }} transition={{ duration:0.25 }}>

                  <label className="modal-label">Nome</label>
                  <input className="ob-input" value={bebeNome}
                    onChange={e => setBebeNome(e.target.value)} placeholder="Nome do bebê" />

                  <label className="modal-label">Data de nascimento</label>
                  <input className="ob-input" type="date" value={bebeDataNasc}
                    onChange={e => setBebeDataNasc(e.target.value)} />

                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.5rem' }}>
                    <div>
                      <label className="modal-label">Peso (kg)</label>
                      <input className="ob-input" type="number" step="0.1" placeholder="3.5"
                        value={bebePeso} onChange={e => setBebePeso(e.target.value)} />
                    </div>
                    <div>
                      <label className="modal-label">Altura (cm)</label>
                      <input className="ob-input" type="number" step="0.5" placeholder="50"
                        value={bebeAltura} onChange={e => setBebeAltura(e.target.value)} />
                    </div>
                  </div>

                  <label className="modal-label">Gênero</label>
                  <div className="modal-chips">
                    {(['menina','menino','outro'] as const).map(g => (
                      <button key={g} className={`ob-chip ${bebeGenero===g?'ob-chip-ativo':''}`}
                        onClick={() => setBebeGenero(g)}>
                        {g==='menina'?'👧':g==='menino'?'👦':'🧒'} {g.charAt(0).toUpperCase()+g.slice(1)}
                      </button>
                    ))}
                  </div>

                  <label className="modal-label">Alimentação</label>
                  <div className="modal-chips">
                    {([
                      { v:'exclusivo',  l:'🤱 Amamentação' },
                      { v:'formula',    l:'🍼 Fórmula'     },
                      { v:'misto',      l:'🔄 Misto'       },
                      { v:'nenhum',     l:'⬜ Sem dados'   },
                    ]).map(({ v, l }) => (
                      <button key={v} className={`ob-chip ${bebeAleitamento===v?'ob-chip-ativo':''}`}
                        onClick={() => setBebeAleitamento(v)}>
                        {l}
                      </button>
                    ))}
                  </div>

                  <button className="btn-primary" onClick={salvarBebe}
                    disabled={salvandoBebe || !bebeNome.trim()}>
                    <Save size={15}/>
                    {salvandoBebe ? 'Salvando...' : 'Salvar alterações'}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── Card do responsável ─────────────────────────── */}
          <div className="perfil-secao-wrap">
            <div className="perfil-row">
              <div className="perfil-row-icon"><User size={18}/></div>
              <div className="perfil-row-info">
                {editandoUser ? (
                  <input className="ob-input" value={userName}
                    onChange={e => setUserName(e.target.value)}
                    style={{ marginBottom:'0.4rem' }} autoFocus />
                ) : (
                  <p className="perfil-row-titulo">{perfil?.nome}</p>
                )}
                <p className="perfil-row-sub">{perfil?.email}</p>
              </div>
              <div style={{ display:'flex', gap:'0.4rem' }}>
                {editandoUser && (
                  <button className="perfil-btn-edit" onClick={salvarUser} disabled={salvandoUser}>
                    {salvandoUser ? <span className="auth-spinner" style={{width:14,height:14}}/> : <Check size={16}/>}
                  </button>
                )}
                <button id="btn-editar-usuario" className="perfil-btn-edit"
                  onClick={() => setEditandoUser(v => !v)}>
                  {editandoUser ? <X size={16}/> : <Pencil size={16}/>}
                </button>
              </div>
            </div>
          </div>

          {/* ── Compartilhar acesso ─────────────────────────── */}
          <div className="perfil-secao-wrap">
            <div className="perfil-row" style={{ marginBottom: codigoConvite ? '0.75rem' : 0 }}>
              <div className="perfil-row-icon"><Share2 size={18}/></div>
              <div className="perfil-row-info">
                <p className="perfil-row-titulo">Compartilhar com o pai</p>
                <p className="perfil-row-sub">Gere um código de convite para outro celular</p>
              </div>
              {!codigoConvite && (
                <button id="btn-gerar-convite" className="perfil-btn-edit"
                  onClick={gerarConvite} disabled={gerandoConvite}>
                  {gerandoConvite
                    ? <span className="auth-spinner" style={{width:14,height:14}}/>
                    : <ChevronRight size={16}/>}
                </button>
              )}
            </div>

            {codigoConvite && (
              <div className="perfil-convite-box">
                <code className="perfil-codigo">{codigoConvite}</code>
                <button id="btn-copiar-codigo" className="btn-primary" onClick={copiarCodigo}
                  style={{ padding:'0.4rem 1rem', fontSize:'0.8rem' }}>
                  {copiado ? <><Check size={14}/> Copiado!</> : <><Copy size={14}/> Copiar</>}
                </button>
                <p className="modal-hint">Válido por 24h. O outro usuário usa esse código no cadastro.</p>
              </div>
            )}
          </div>

          {/* ── Configurações de notificações ─────────────────── */}
          <div className="perfil-secao-wrap">
            <div className="perfil-row" style={{ marginBottom: '0.85rem' }}>
              <div className="perfil-row-icon"><Bell size={18} /></div>
              <div className="perfil-row-info">
                <p className="perfil-row-titulo">Notificações</p>
                <p className="perfil-row-sub">Personalize os avisos do app</p>
              </div>
            </div>

            {/* Soneca */}
            <div className="config-notif-grupo">
              <div className="config-notif-header">
                <span className="config-notif-titulo">🌙 Soneca</span>
                <button
                  id="btn-toggle-soneca"
                  className={`config-toggle ${config.notificacoes.sonecaAtivo ? 'config-toggle-on' : ''}`}
                  onClick={() => atualizarNotif({ sonecaAtivo: !config.notificacoes.sonecaAtivo })}
                >
                  <span className="config-toggle-thumb" />
                </button>
              </div>
              {config.notificacoes.sonecaAtivo && (
                <div className="config-notif-chips">
                  <p className="config-chips-label">Avisar quantos minutos antes?</p>
                  <div className="modal-chips">
                    {[5, 10, 15, 20, 30].map(v => (
                      <button key={v}
                        className={`ob-chip ob-chip-sm ${config.notificacoes.sonecaMinAntes === v ? 'ob-chip-ativo' : ''}`}
                        onClick={() => atualizarNotif({ sonecaMinAntes: v })}>
                        {v} min
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Compromissos */}
            <div className="config-notif-grupo">
              <div className="config-notif-header">
                <span className="config-notif-titulo">📅 Compromissos</span>
                <button
                  id="btn-toggle-compromisso"
                  className={`config-toggle ${config.notificacoes.compromissoAtivo ? 'config-toggle-on' : ''}`}
                  onClick={() => atualizarNotif({ compromissoAtivo: !config.notificacoes.compromissoAtivo })}
                >
                  <span className="config-toggle-thumb" />
                </button>
              </div>
              {config.notificacoes.compromissoAtivo && (
                <div className="config-notif-chips">
                  <p className="config-chips-label">Avisar quanto tempo antes?</p>
                  <div className="modal-chips">
                    {[15, 30, 60, 120].map(v => (
                      <button key={v}
                        className={`ob-chip ob-chip-sm ${config.notificacoes.compromissoMinAntes === v ? 'ob-chip-ativo' : ''}`}
                        onClick={() => atualizarNotif({ compromissoMinAntes: v })}>
                        {v < 60 ? `${v} min` : `${v / 60}h`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Hora de dormir noturna */}
            <div className="config-notif-grupo" style={{ borderBottom: 'none', paddingBottom: 0 }}>
              <div className="config-notif-header">
                <span className="config-notif-titulo">🌛 Hora de dormir</span>
                <button
                  id="btn-toggle-dormir"
                  className={`config-toggle ${config.notificacoes.dormirAtivo ? 'config-toggle-on' : ''}`}
                  onClick={() => atualizarNotif({ dormirAtivo: !config.notificacoes.dormirAtivo })}
                >
                  <span className="config-toggle-thumb" />
                </button>
              </div>
              {config.notificacoes.dormirAtivo && (
                <div className="config-notif-chips">
                  <p className="config-chips-label">Avisar quantos minutos antes?</p>
                  <div className="modal-chips">
                    {[10, 15, 20, 30, 45].map(v => (
                      <button key={v}
                        className={`ob-chip ob-chip-sm ${config.notificacoes.dormirMinAntes === v ? 'ob-chip-ativo' : ''}`}
                        onClick={() => atualizarNotif({ dormirMinAntes: v })}>
                        {v} min
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Sair ────────────────────────────────────────── */}
          <button id="btn-sair" className="perfil-btn-sair" onClick={signOut}>
            <LogOut size={16}/>
            Sair da conta
          </button>

          <div style={{ height:'1rem' }}/>
        </motion.div>
      </div>
      <BottomNav />
    </div>
  )
}

