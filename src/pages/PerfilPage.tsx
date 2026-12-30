import { useState, useCallback, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../contexts/AuthContext'
import { useBebe } from '../contexts/BebeContext'
import BottomNav from '../components/BottomNav'
import { supabase } from '../lib/supabase'
import { useConfiguracoes } from '../hooks/useConfiguracoes'
import RelatorioPediatricoModal from '../components/RelatorioPediatricoModal'
import {
  buscarTodosDadosBebe,
  calcularIdadeDetalhada,
  exportarCSV,
  exportarJSON,
} from '../lib/exportService'
import { buscarMedidas } from '../lib/medidasService'
import type { RegistroMedida } from '../lib/medidasService'
import { FAIXAS, validarNumeroTexto } from '../utils/validacao'
import {
  LogOut, Copy, Check, User, Pencil, X, Save,
  Share2, ChevronRight, Scale, Ruler, Heart, Bell,
  ArrowLeft, FileText, FileSpreadsheet, Download
} from 'lucide-react'

export default function PerfilPage() {
  const navigate = useNavigate()
  const { perfil, signOut } = useAuth()
  const { bebeAtivo, recarregarBebe } = useBebe()
  const { config, atualizarNotif } = useConfiguracoes()

  // ── Histórico de Medidas do Bebê ────────────────────────────
  const [medidas, setMedidas] = useState<RegistroMedida[]>([])

  const carregarMedidas = useCallback(async () => {
    if (!bebeAtivo) return
    const lista = await buscarMedidas(bebeAtivo.id, bebeAtivo)
    setMedidas(lista)
  }, [bebeAtivo])

  useEffect(() => {
    carregarMedidas()
  }, [carregarMedidas])

  // Calcula dinamicamente o peso e altura mais recentes registrados no app
  const ultimasMedidas = useMemo(() => {
    const comPeso = medidas.filter((m) => m.peso_kg != null)
    const comAlt = medidas.filter((m) => m.altura_cm != null)
    const comPerim = medidas.filter((m) => m.perimetro_cefalico_cm != null)

    const ultPeso = comPeso.length > 0 ? comPeso[comPeso.length - 1] : null
    const ultAlt = comAlt.length > 0 ? comAlt[comAlt.length - 1] : null
    const ultPerim = comPerim.length > 0 ? comPerim[comPerim.length - 1] : null

    // Pega o valor mais recente das medições; se não houver, usa o do cadastro do bebê
    const peso = ultPeso?.peso_kg ?? bebeAtivo?.peso_kg ?? null
    const altura = ultAlt?.altura_cm ?? bebeAtivo?.altura_cm ?? null
    const perimetro = ultPerim?.perimetro_cefalico_cm ?? null

    const dataRecente = ultPeso?.data || ultAlt?.data || null
    const ehRecente = Boolean(ultPeso?.data && ultPeso.id !== 'medida-nascimento')

    return {
      peso,
      altura,
      perimetro,
      data: dataRecente,
      ehRecente,
    }
  }, [medidas, bebeAtivo])

  // ── Modal de Relatório Pediátrico & Exportação ──────────────
  const [relatorioModalAberto, setRelatorioModalAberto] = useState(false)
  const [exportando, setExportando] = useState(false)

  const baixarCsvDireto = async () => {
    if (!bebeAtivo) return
    setExportando(true)
    const dados = await buscarTodosDadosBebe(bebeAtivo.id, undefined, bebeAtivo)
    if (dados) {
      exportarCSV(dados, bebeAtivo.nome)
    }
    setExportando(false)
  }

  const baixarJsonDireto = async () => {
    if (!bebeAtivo) return
    setExportando(true)
    const dados = await buscarTodosDadosBebe(bebeAtivo.id, undefined, bebeAtivo)
    if (dados) {
      exportarJSON(dados, bebeAtivo.nome)
    }
    setExportando(false)
  }

  // ── Editar bebê ────────────────────────────────────────────
  const [editandoBebe, setEditandoBebe] = useState(false)
  const [bebeNome,       setBebeNome]       = useState(bebeAtivo?.nome ?? '')
  const [bebeDataNasc,   setBebeDataNasc]   = useState(bebeAtivo?.data_nascimento ?? '')
  const [bebePeso,       setBebePeso]       = useState(ultimasMedidas.peso?.toString() ?? bebeAtivo?.peso_kg?.toString() ?? '')
  const [bebeAltura,     setBebeAltura]     = useState(ultimasMedidas.altura?.toString() ?? bebeAtivo?.altura_cm?.toString() ?? '')
  const [bebeGenero,     setBebeGenero]     = useState<string>(bebeAtivo?.genero ?? '')
  const [bebeAleitamento,setBebeAleitamento]= useState<string>(bebeAtivo?.aleitamento ?? '')
  const [salvandoBebe, setSalvandoBebe] = useState(false)

  const abrirEditBebe = () => {
    setBebeNome(bebeAtivo?.nome ?? '')
    setBebeDataNasc(bebeAtivo?.data_nascimento ?? '')
    setBebePeso(ultimasMedidas.peso ? ultimasMedidas.peso.toString() : (bebeAtivo?.peso_kg?.toString() ?? ''))
    setBebeAltura(ultimasMedidas.altura ? ultimasMedidas.altura.toString() : (bebeAtivo?.altura_cm?.toString() ?? ''))
    setBebeGenero(bebeAtivo?.genero ?? '')
    setBebeAleitamento(bebeAtivo?.aleitamento ?? '')
    setEditandoBebe(true)
  }

  const salvarBebe = async () => {
    if (!bebeAtivo || !bebeNome.trim()) return
    const vPeso = validarNumeroTexto(bebePeso, FAIXAS.pesoKg)
    const vAlt = validarNumeroTexto(bebeAltura, FAIXAS.alturaCm)
    const invalida = [vPeso, vAlt].find((v) => !v.ok)
    if (invalida && !invalida.ok) {
      alert(invalida.erro)
      return
    }
    const pesoNum = vPeso.ok ? vPeso.valor : null
    const altNum = vAlt.ok ? vAlt.valor : null
    setSalvandoBebe(true)

    await supabase.from('bebes').update({
      nome: bebeNome.trim(),
      data_nascimento: bebeDataNasc,
      peso_kg: pesoNum,
      altura_cm: altNum,
      genero: bebeGenero || null,
      aleitamento: bebeAleitamento || null,
    }).eq('id', bebeAtivo.id)

    await recarregarBebe()
    await carregarMedidas()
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

  const idadeDetalhada = bebeAtivo?.data_nascimento
    ? calcularIdadeDetalhada(bebeAtivo.data_nascimento)
    : null

  const dataNascTexto = bebeAtivo?.data_nascimento
    ? new Date(bebeAtivo.data_nascimento + 'T12:00:00').toLocaleDateString('pt-BR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null

  return (
    <div className="app-shell">
      <div className="page-content">
        <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}>

          {/* ── Topo com botão voltar ─────────────────────────── */}
          <div className="perfil-topo-nav">
            <button
              id="btn-voltar-perfil"
              className="perfil-btn-voltar"
              onClick={() => navigate('/')}
              aria-label="Voltar para a tela inicial"
            >
              <ArrowLeft size={18} />
              <span>Início</span>
            </button>
            <h1 className="page-titulo" style={{ margin: 0, fontSize: '1.4rem' }}>Configurações</h1>
          </div>

          {/* ── Card do bebê ────────────────────────────────── */}
          <div className="perfil-secao-wrap">
            <div className="perfil-bebe-header">
              <div className="perfil-bebe-avatar"><Heart size={28} /></div>
              <div className="perfil-bebe-info">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <p className="perfil-bebe-nome">{bebeAtivo?.nome ?? '—'}</p>
                  <span className="perfil-badge-tag">Perfil Ativo</span>
                </div>
                {bebeAtivo && (
                  <>
                    <p className="perfil-bebe-idade">
                      {idadeDetalhada?.textoCompleto ?? ''}
                      {bebeAtivo.genero ? ` · ${bebeAtivo.genero === 'menina' ? ' Menina' : ' Menino'}` : ''}
                    </p>
                    {dataNascTexto && (
                      <p className="perfil-bebe-nasc-sub">
                        Nascimento: <strong>{dataNascTexto}</strong>
                      </p>
                    )}
                  </>
                )}
              </div>
              <button id="btn-editar-bebe" className="perfil-btn-edit"
                onClick={() => editandoBebe ? setEditandoBebe(false) : abrirEditBebe()}
                title="Editar dados cadastrais do bebê"
                aria-label={editandoBebe ? 'Fechar edição do bebê' : 'Editar dados cadastrais do bebê'}>
                {editandoBebe ? <X size={16}/> : <Pencil size={16}/>}
              </button>
            </div>

            {/* Stats do bebê com as últimas medidas registradas */}
            {bebeAtivo && !editandoBebe && (
              <div className="perfil-stats">
                {ultimasMedidas.peso && (
                  <div className="perfil-stat">
                    <Scale size={14} className="perfil-stat-icon"/>
                    <p className="perfil-stat-val">{ultimasMedidas.peso} kg</p>
                    <p className="perfil-stat-label">
                      {ultimasMedidas.ehRecente ? 'Peso Atual' : 'Peso'}
                    </p>
                  </div>
                )}
                {ultimasMedidas.altura && (
                  <div className="perfil-stat">
                    <Ruler size={14} className="perfil-stat-icon"/>
                    <p className="perfil-stat-val">{ultimasMedidas.altura} cm</p>
                    <p className="perfil-stat-label">
                      {ultimasMedidas.ehRecente ? 'Altura Atual' : 'Altura'}
                    </p>
                  </div>
                )}
                {ultimasMedidas.perimetro ? (
                  <div className="perfil-stat">
                    <Ruler size={14} />
                    <p className="perfil-stat-val">{ultimasMedidas.perimetro} cm</p>
                    <p className="perfil-stat-label">P. Cefálico</p>
                  </div>
                ) : bebeAtivo.aleitamento ? (
                  <div className="perfil-stat">
                    <Heart size={14} className="perfil-stat-icon"/>
                    <p className="perfil-stat-val" style={{ fontSize:'0.72rem' }}>{bebeAtivo.aleitamento}</p>
                    <p className="perfil-stat-label">Aliment.</p>
                  </div>
                ) : null}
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
                    {(['menina', 'menino'] as const).map(g => (
                      <button key={g} className={`ob-chip ${bebeGenero===g?'ob-chip-ativo':''}`}
                        onClick={() => setBebeGenero(g)}>
                        {g === 'menina' ? ' Menina' : ' Menino'}
                      </button>
                    ))}
                  </div>

                  <label className="modal-label">Alimentação</label>
                  <div className="modal-chips">
                    {([
                      { v:'exclusivo',  l:' Amamentação' },
                      { v:'formula',    l:' Fórmula'     },
                      { v:'misto',      l:' Misto'       },
                      { v:'nenhum',     l:' Sem dados'   },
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

          {/* ── Seção de Relatórios & Exportação Útil de Dados ───────── */}
          <div className="perfil-secao-wrap perfil-export-card">
            <div className="perfil-row" style={{ marginBottom: '0.85rem' }}>
              <div className="perfil-row-icon perfil-icon-destaque"><FileText size={18} /></div>
              <div className="perfil-row-info">
                <p className="perfil-row-titulo">Relatórios & Exportação Útil</p>
                <p className="perfil-row-sub">Para levar à consulta pediátrica ou guardar cópia</p>
              </div>
            </div>

            <div className="perfil-export-botoes">
              <button
                id="btn-abrir-relatorio-pediatrico"
                className="btn-primary perfil-btn-relatorio"
                onClick={() => setRelatorioModalAberto(true)}
              >
                <FileText size={16} />
                <span>Gerar Relatório de Consulta (PDF / Imprimir)</span>
              </button>

              <div className="perfil-export-secundarios">
                <button
                  id="btn-perfil-exportar-csv"
                  className="perfil-btn-secundario"
                  onClick={baixarCsvDireto}
                  disabled={exportando}
                  title="Baixar planilha de dados compatível com Excel"
                >
                  <FileSpreadsheet size={15} />
                  <span>{exportando ? 'Gerando...' : 'Planilha (CSV)'}</span>
                </button>
                <button
                  id="btn-perfil-exportar-json"
                  className="perfil-btn-secundario"
                  onClick={baixarJsonDireto}
                  disabled={exportando}
                  title="Baixar cópia de segurança completa em JSON"
                >
                  <Download size={15} />
                  <span>{exportando ? 'Gerando...' : 'Backup (JSON)'}</span>
                </button>
              </div>
            </div>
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
                  aria-label={editandoUser ? 'Fechar edição do seu nome' : 'Editar seu nome'}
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
                <p className="perfil-row-titulo">Compartilhar com o parceiro(a)</p>
                <p className="perfil-row-sub">Gere um código de convite para outro celular</p>
              </div>
              {!codigoConvite && (
                <button id="btn-gerar-convite" className="perfil-btn-edit"
                  aria-label="Gerar código de convite"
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
                <span className="config-notif-titulo"> Soneca</span>
                <button
                  id="btn-toggle-soneca"
                  aria-label="Avisos de soneca"
                  aria-pressed={config.notificacoes.sonecaAtivo}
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
                <span className="config-notif-titulo"> Compromissos</span>
                <button
                  id="btn-toggle-compromisso"
                  aria-label="Avisos de compromissos"
                  aria-pressed={config.notificacoes.compromissoAtivo}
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
                <span className="config-notif-titulo"> Hora de dormir</span>
                <button
                  id="btn-toggle-dormir"
                  aria-label="Avisos de hora de dormir"
                  aria-pressed={config.notificacoes.dormirAtivo}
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

          {/* ── Privacidade e termos ────────────────────────── */}
          <div className="perfil-secao-wrap">
            <div className="perfil-row" style={{ marginBottom: '0.5rem' }}>
              <div className="perfil-row-icon"><FileText size={18}/></div>
              <div className="perfil-row-info">
                <p className="perfil-row-titulo">Privacidade e termos</p>
                <p className="perfil-row-sub">Como os dados da família são tratados neste app privado</p>
              </div>
            </div>
            <div className="perfil-export-secundarios">
              <button id="btn-abrir-privacidade" className="perfil-btn-secundario"
                onClick={() => navigate('/privacidade')}>
                <span>Política de privacidade</span>
              </button>
              <button id="btn-abrir-termos" className="perfil-btn-secundario"
                onClick={() => navigate('/termos')}>
                <span>Termos de uso</span>
              </button>
            </div>
          </div>

          {/* ── Sair ────────────────────────────────────────── */}
          <button
            id="btn-sair"
            className="perfil-btn-sair"
            onClick={signOut}
            style={{ marginTop: '1.25rem' }}
          >
            <LogOut size={16}/>
            Sair da conta
          </button>

          {/* Espaçador generoso para nunca ser ocultado pela barra de navegação no celular */}
          <div style={{ height: '6rem' }} />
        </motion.div>
      </div>

      {/* Modal de Relatório Pediátrico */}
      <AnimatePresence>
        {relatorioModalAberto && (
          <RelatorioPediatricoModal onFechar={() => setRelatorioModalAberto(false)} />
        )}
      </AnimatePresence>

      <BottomNav />
    </div>
  )
}
