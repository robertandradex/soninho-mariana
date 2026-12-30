import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { DadosOnboarding } from '../types'
import { FAIXAS, validarNumeroTexto } from '../utils/validacao'
import {
  Moon, Star, Baby, Heart, ChevronRight,
  ChevronLeft, Sun, Clock
} from 'lucide-react'

const TOTAL_PASSOS = 7

const dadosIniciais: DadosOnboarding = {
  nomeBebe: '',
  dataNascimento: '',
  genero: '',
  nomeResponsavel: '',
  papel: '',
  primeiroFilho: null,
  aleitamento: '',
  pesoKg: '',
  alturaCm: '',
  horaAcordouHoje: '',
}

interface OnboardingPageProps {
  onConcluido: () => void
}

export default function OnboardingPage({ onConcluido }: OnboardingPageProps) {
  const { user } = useAuth()
  const [passo, setPasso] = useState(0)
  const [dados, setDados] = useState<DadosOnboarding>(dadosIniciais)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const [temConvite, setTemConvite] = useState<boolean | null>(null)
  const [codigoConvite, setCodigoConvite] = useState('')
  const [resgatando, setResgatando] = useState(false)

  const avancar = () => {
    setErro('')
    setPasso((p) => Math.min(p + 1, TOTAL_PASSOS - 1))
  }
  const voltar = () => setPasso((p) => Math.max(p - 1, 0))

  const atualizar = (campo: keyof DadosOnboarding, valor: unknown) => {
    setDados((prev) => ({ ...prev, [campo]: valor }))
  }


  // Resgata o convite imediatamente no passo 1
  const resgatarConvite = async () => {
    if (!codigoConvite.trim()) return
    setResgatando(true)
    setErro('')
    try {
      const { data, error } = await supabase.rpc('usar_convite', {
        p_codigo: codigoConvite.trim().toUpperCase(),
      })
      if (error) throw new Error(error.message)
      const resultado = data as { ok?: boolean; erro?: string }
      if (resultado?.erro) throw new Error(resultado.erro)
      // Sucesso — já está vinculado, entra no app
      onConcluido()
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Código inválido. Tente novamente.')
    } finally {
      setResgatando(false)
    }
  }

  // Passo final: criar o bebê e vincular o usuário
  const finalizar = async () => {

    if (!user) return
    setLoading(true)
    setErro('')

    try {
      // Fluxo de novo bebê do zero (convite já foi resgatado direto no passo 1)
      if (!dados.nomeBebe || !dados.dataNascimento) {
        throw new Error('Nome e data de nascimento são obrigatórios.')
      }
      const vPeso = validarNumeroTexto(dados.pesoKg, FAIXAS.pesoKg)
      const vAlt = validarNumeroTexto(dados.alturaCm, FAIXAS.alturaCm)
      if (!vPeso.ok) throw new Error(vPeso.erro)
      if (!vAlt.ok) throw new Error(vAlt.erro)

      // 0. Garante que a linha em public.usuarios existe para este user
      const { error: erroUsuario } = await supabase
        .from('usuarios')
        .upsert(
          {
            id: user.id,
            nome: dados.nomeResponsavel || user.email?.split('@')[0] || 'Sem nome',
            email: user.email,
          },
          { onConflict: 'id', ignoreDuplicates: false }
        )
      if (erroUsuario) throw new Error(`Erro ao salvar perfil: ${erroUsuario.message}`)

      // 1. Gera o UUID no cliente
      const bebeId = crypto.randomUUID()

        const { error: erroBebe } = await supabase
          .from('bebes')
          .insert({
            id: bebeId,
            nome: dados.nomeBebe,
            data_nascimento: dados.dataNascimento,
            genero: dados.genero || null,
            aleitamento: dados.aleitamento || null,
            peso_kg: vPeso.valor,
            altura_cm: vAlt.valor,
            primeiro_filho: dados.primeiroFilho ?? false,
          })

        if (erroBebe) throw new Error(`Erro ao criar perfil do bebê: ${erroBebe.message}`)

        // 2. Vincula o usuário ao bebê
        const { error: erroVinculo } = await supabase.from('usuario_bebe').insert({
          usuario_id: user.id,
          bebe_id: bebeId,
          papel: dados.papel || 'outro',
        })

        if (erroVinculo) throw new Error(`Erro ao vincular usuário ao bebê: ${erroVinculo.message}`)

        // 3. Atualiza o nome do responsável
        await supabase.from('usuarios')
          .update({ nome: dados.nomeResponsavel })
          .eq('id', user.id)

        // 4. Se informou hora que acordou hoje, grava o primeiro registro de sono
        if (dados.horaAcordouHoje) {
          const hoje = new Date()
          const [h, m] = dados.horaAcordouHoje.split(':').map(Number)
          hoje.setHours(h, m, 0, 0)
          await supabase.from('sono').insert({
            bebe_id: bebeId,
            inicio: new Date(hoje.getTime() - 2 * 60 * 60 * 1000).toISOString(),
            fim: hoje.toISOString(),
            tipo: 'noite',
            registrado_por: user.id,
          })
        }

      onConcluido()
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : 'Erro desconhecido')
    } finally {
      setLoading(false)
    }
  }

  const progresso = ((passo + 1) / TOTAL_PASSOS) * 100

  return (
    <div className="onboarding-page">
      {/* Fundo */}
      <div className="stars-bg" aria-hidden="true">
        {[...Array(40)].map((_, i) => (
          <span
            key={i}
            className="star-dot"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 4}s`,
              width: `${Math.random() * 2 + 1}px`,
              height: `${Math.random() * 2 + 1}px`,
            }}
          />
        ))}
      </div>

      {/* Barra de progresso */}
      <div className="onboarding-progress-bar">
        <motion.div
          className="onboarding-progress-fill"
          animate={{ width: `${progresso}%` }}
          transition={{ duration: 0.4, ease: 'easeInOut' }}
        />
      </div>

      {/* Contador de passos */}
      <p className="onboarding-step-count">{passo + 1} de {TOTAL_PASSOS}</p>

      <div className="onboarding-content">
        <AnimatePresence mode="wait">
          <motion.div
            key={passo}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="onboarding-passo"
          >
            {/* PASSO 0 — Boas-vindas / ritmo circadiano */}
            {passo === 0 && (
              <div className="ob-passo-conteudo">
                <div className="ob-circadian-clock">
                  <div className="ob-clock-ring">
                    <Sun className="ob-clock-sun" />
                    <Moon className="ob-clock-moon" />
                    {[...Array(12)].map((_, i) => (
                      <div
                        key={i}
                        className="ob-clock-tick"
                        style={{ transform: `rotate(${i * 30}deg) translateY(-60px)` }}
                      />
                    ))}
                  </div>
                </div>
                <h1 className="ob-titulo">Olá! Vamos sincronizar o relógio interno da Mariana </h1>
                <p className="ob-descricao">
                  Bebês têm um ritmo circadiano próprio. Ao registrar os horários de sono,
                  o app aprende o padrão da Mariana e prevê as próximas janelas de sono com
                  precisão crescente.
                </p>
                <button id="ob-btn-comecar" className="ob-btn-avancar" onClick={avancar}>
                  Começar <ChevronRight size={20} />
                </button>
              </div>
            )}

            {/* PASSO 1 — Tem convite? */}
            {passo === 1 && (
              <div className="ob-passo-conteudo">
                <Baby className="ob-icone-topo" />
                <h2 className="ob-titulo">Já existe um bebê cadastrado?</h2>
                <p className="ob-descricao">
                  Se outra pessoa (mãe, pai) já cadastrou o bebê, use o código de convite dela
                  para acessar os mesmos dados.
                </p>
                <div className="ob-opcoes-row">
                  <button
                    id="ob-btn-sem-convite"
                    className={`ob-opcao-card ${temConvite === false ? 'ob-opcao-ativa' : ''}`}
                    onClick={() => { setTemConvite(false); avancar() }}
                  >
                    <Baby size={28} />
                    <span>Cadastrar bebê novo</span>
                  </button>
                  <button
                    id="ob-btn-com-convite"
                    className={`ob-opcao-card ${temConvite === true ? 'ob-opcao-ativa' : ''}`}
                    onClick={() => { setTemConvite(true) }}
                  >
                    <Heart size={28} />
                    <span>Tenho um código</span>
                  </button>
                </div>
                {temConvite && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="ob-convite-input-area"
                  >
                    <input
                      id="input-codigo-convite"
                      aria-label="Código de convite"
                      type="text"
                      placeholder="CÓDIGO DE CONVITE"
                      value={codigoConvite}
                      onChange={(e) => setCodigoConvite(e.target.value.toUpperCase())}
                      className="ob-input ob-input-codigo"
                      maxLength={12}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    {erro && <p className="ob-erro" role="alert">{erro}</p>}
                    <button
                      id="ob-btn-resgatar"
                      className="ob-btn-avancar"
                      onClick={resgatarConvite}
                      disabled={!codigoConvite.trim() || resgatando}
                    >
                      {resgatando
                        ? <span className="auth-spinner" />
                        : <>Entrar com código <ChevronRight size={20} /></>}
                    </button>
                  </motion.div>
                )}
              </div>
            )}

            {/* PASSO 2 — Nome do bebê */}
            {passo === 2 && (
              <div className="ob-passo-conteudo">
                <Baby className="ob-icone-topo" />
                <h2 className="ob-titulo">Como se chama a bebê?</h2>
                <input
                  id="input-nome-bebe"
                      aria-label="Nome da bebê"
                  type="text"
                  placeholder="Nome da bebê"
                  value={dados.nomeBebe}
                  onChange={(e) => atualizar('nomeBebe', e.target.value)}
                  className="ob-input ob-input-grande"
                  autoFocus
                />
                <div className="ob-data-row">
                  <label className="ob-label" htmlFor="input-data-nascimento">Data de nascimento</label>
                  <input
                    id="input-data-nascimento"
                    type="date"
                    value={dados.dataNascimento}
                    onChange={(e) => atualizar('dataNascimento', e.target.value)}
                    className="ob-input"
                    max={new Date().toISOString().split('T')[0]}
                  />
                </div>
                <div className="ob-genero-row">
                  {(['menina', 'menino'] as const).map((g) => (
                    <button
                      key={g}
                      id={`ob-btn-genero-${g}`}
                      className={`ob-chip ${dados.genero === g ? 'ob-chip-ativo' : ''}`}
                      onClick={() => atualizar('genero', g)}
                    >
                      {g === 'menina' ? ' Menina' : ' Menino'}
                    </button>
                  ))}
                </div>
                <button
                  id="ob-btn-avancar-2"
                  className="ob-btn-avancar"
                  onClick={avancar}
                  disabled={!dados.nomeBebe || !dados.dataNascimento}
                >
                  Continuar <ChevronRight size={20} />
                </button>
              </div>
            )}

            {/* PASSO 3 — Nome e papel do responsável */}
            {passo === 3 && (
              <div className="ob-passo-conteudo">
                <Heart className="ob-icone-topo" />
                <h2 className="ob-titulo">E você, como se chama?</h2>
                <input
                  id="input-nome-responsavel"
                      aria-label="Seu nome"
                  type="text"
                  placeholder="Seu nome"
                  value={dados.nomeResponsavel}
                  onChange={(e) => atualizar('nomeResponsavel', e.target.value)}
                  className="ob-input ob-input-grande"
                  autoFocus
                />
                <p className="ob-label" style={{ marginTop: '1.5rem' }}>Você é...</p>
                <div className="ob-opcoes-row">
                  {([['mae', ' Mamãe'], ['pai', ' Papai'], ['outro', ' Outro']] as const).map(([v, label]) => (
                    <button
                      key={v}
                      id={`ob-btn-papel-${v}`}
                      className={`ob-opcao-card ob-opcao-pequena ${dados.papel === v ? 'ob-opcao-ativa' : ''}`}
                      onClick={() => atualizar('papel', v)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  id="ob-btn-avancar-3"
                  className="ob-btn-avancar"
                  onClick={avancar}
                  disabled={!dados.nomeResponsavel || !dados.papel}
                >
                  Continuar <ChevronRight size={20} />
                </button>
              </div>
            )}

            {/* PASSO 4 — Primeiro filho? */}
            {passo === 4 && (
              <div className="ob-passo-conteudo">
                <Star className="ob-icone-topo" />
                <h2 className="ob-titulo">A {dados.nomeBebe || 'bebê'} é o primeiro filho?</h2>
                <p className="ob-descricao">
                  Isso ajuda o app a calibrar a quantidade de dicas e explicações.
                </p>
                <div className="ob-opcoes-row">
                  <button
                    id="ob-btn-primeiro-sim"
                    className={`ob-opcao-card ${dados.primeiroFilho === true ? 'ob-opcao-ativa' : ''}`}
                    onClick={() => { atualizar('primeiroFilho', true); avancar() }}
                  >
                    <Baby size={32} />
                    <span>Sim, primeiro filho</span>
                  </button>
                  <button
                    id="ob-btn-primeiro-nao"
                    className={`ob-opcao-card ${dados.primeiroFilho === false ? 'ob-opcao-ativa' : ''}`}
                    onClick={() => { atualizar('primeiroFilho', false); avancar() }}
                  >
                    <Heart size={32} />
                    <span>Já temos filhos</span>
                  </button>
                </div>
              </div>
            )}

            {/* PASSO 5 — Dados opcionais */}
            {passo === 5 && (
              <div className="ob-passo-conteudo">
                <h2 className="ob-titulo">Dados opcionais</h2>
                <p className="ob-descricao">
                  Quanto mais dados, mais precisa a previsão. Mas pode pular!
                </p>

                <p className="ob-label">Aleitamento</p>
                <div className="ob-chips-row">
                  {([
                    ['exclusivo', ' Exclusivo'],
                    ['misto', ' Misto'],
                    ['formula', ' Fórmula'],
                    ['nenhum', ' Nenhum'],
                  ] as const).map(([v, label]) => (
                    <button
                      key={v}
                      id={`ob-btn-aleitamento-${v}`}
                      className={`ob-chip ${dados.aleitamento === v ? 'ob-chip-ativo' : ''}`}
                      onClick={() => atualizar('aleitamento', v)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="ob-dois-campos">
                  <div>
                    <label className="ob-label" htmlFor="input-peso">Peso (kg)</label>
                    <input
                      id="input-peso"
                      type="number"
                      step="0.1"
                      placeholder="ex: 4.2"
                      value={dados.pesoKg}
                      onChange={(e) => atualizar('pesoKg', e.target.value)}
                      className="ob-input"
                    />
                  </div>
                  <div>
                    <label className="ob-label" htmlFor="input-altura">Altura (cm)</label>
                    <input
                      id="input-altura"
                      type="number"
                      step="0.5"
                      placeholder="ex: 54"
                      value={dados.alturaCm}
                      onChange={(e) => atualizar('alturaCm', e.target.value)}
                      className="ob-input"
                    />
                  </div>
                </div>

                <div className="ob-nav-row">
                  <button className="ob-btn-voltar" onClick={avancar}>
                    Pular por agora
                  </button>
                  <button id="ob-btn-avancar-5" className="ob-btn-avancar" onClick={avancar}>
                    Continuar <ChevronRight size={20} />
                  </button>
                </div>
              </div>
            )}

            {/* PASSO 6 — Primeira missão: registrar hora que acordou */}
            {passo === 6 && (
              <div className="ob-passo-conteudo">
                <Clock className="ob-icone-topo" />
                <h2 className="ob-titulo">Primeira missão </h2>
                <p className="ob-descricao">
                  Que horas a {dados.nomeBebe || 'bebê'} acordou hoje de manhã?
                  Isso nos permite fazer a primeira previsão do dia já!
                </p>
                <input
                  id="input-hora-acordou"
                      aria-label="Hora em que a bebê acordou"
                  type="time"
                  value={dados.horaAcordouHoje}
                  onChange={(e) => atualizar('horaAcordouHoje', e.target.value)}
                  className="ob-input ob-input-time"
                />

                {erro && <p className="ob-erro" role="alert">{erro}</p>}

                <div className="ob-nav-row">
                  <button className="ob-btn-voltar" onClick={() => finalizar()}>
                    Pular por agora
                  </button>
                  <button
                    id="ob-btn-finalizar"
                    className="ob-btn-avancar ob-btn-finalizar"
                    onClick={finalizar}
                    disabled={loading}
                  >
                    {loading ? <span className="auth-spinner" /> : (
                      <>{dados.primeiroFilho ? '' : ''} Começar!</>
                    )}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Botão voltar (exceto no passo 0 e 6) */}
      {passo > 0 && passo < TOTAL_PASSOS - 1 && (
        <button
          id="ob-btn-voltar-global"
          className="ob-btn-voltar-flotante"
          onClick={voltar}
          aria-label="Voltar"
        >
          <ChevronLeft size={20} />
        </button>
      )}
    </div>
  )
}
