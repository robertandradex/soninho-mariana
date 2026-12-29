import { motion } from 'framer-motion'
import { Moon, Sun, Sparkles, AlertTriangle, CheckCircle2, Clock } from 'lucide-react'
import type { PrevisaoSonoDinamica } from '../lib/motorSonoDinamico'

interface SweetSpotCardProps {
  previsao: PrevisaoSonoDinamica
}

export default function SweetSpotCard({ previsao }: SweetSpotCardProps) {
  const {
    ehNoite,
    dormindo,
    idadeSemanas,
    janela,
    minutosAcordada,
    proximoSonoHoraStr,
    faseSweetSpot,
    faseLabel,
    faseCor,
    progressoJanelaPct,
    mensagemDestaque,
    dicaAcolhedora,
    ciclosProjetados,
    calibracaoInfo,
  } = previsao

  const tituloCard = dormindo
    ? 'Dormindo Agora'
    : ehNoite
    ? 'Janela da Noite'
    : 'Janela de Sono'

  return (
    <motion.div
      className="napper-sweetspot-card"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* 1. Header do SweetSpot */}
      <div className="sweetspot-head">
        <div className="sweetspot-head-left">
          <div
            className="sweetspot-icon-wrap"
            style={{
              backgroundColor: ehNoite ? 'rgba(167, 139, 250, 0.15)' : 'rgba(251, 191, 36, 0.15)',
              borderColor: ehNoite ? 'rgba(167, 139, 250, 0.35)' : 'rgba(251, 191, 36, 0.35)',
            }}
          >
            {ehNoite ? <Moon size={18} className="text-purple-400" /> : <Sun size={18} className="text-amber-400" />}
          </div>
          <div className="sweetspot-head-text">
            <div className="sweetspot-title-row">
              <h4 className="sweetspot-titulo">{tituloCard}</h4>
              <span
                className="sweetspot-badge-fase"
                style={{
                  backgroundColor: `${faseCor}20`,
                  borderColor: `${faseCor}50`,
                  color: faseCor,
                }}
              >
                <span className="sweetspot-badge-dot" style={{ backgroundColor: faseCor }} />
                {faseLabel}
              </span>
            </div>
            <p className="sweetspot-sub">
              Janela ideal ({idadeSemanas.toFixed(0)} sem): <strong>{janela.min} a {janela.max} min</strong>
            </p>
            {calibracaoInfo?.motivoAjuste && !dormindo && (
              <p className="sweetspot-ajuste-tag">
                <span>{calibracaoInfo.motivoAjuste}</span>
              </p>
            )}
            {calibracaoInfo?.calibradoComHistorico && !calibracaoInfo?.motivoAjuste && !dormindo && (
              <p className="sweetspot-ajuste-tag">
                <span>Calibrado com o ritmo real da Mariana</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 2. Barra Visual da Janela de Vigília (se acordada) */}
      {!dormindo && (
        <div className="sweetspot-progress-section">
          <div className="sweetspot-progress-labels">
            <span>Acordada: <strong>{minutosAcordada} min</strong></span>
            <span>
              Hora ideal:{' '}
              <strong>
                {minutosAcordada > janela.max
                  ? `Expirou (~${proximoSonoHoraStr})`
                  : minutosAcordada >= janela.ideal
                  ? `Ninar agora`
                  : proximoSonoHoraStr}
              </strong>
            </span>
          </div>

          <div className="sweetspot-progress-track">
            <motion.div
              className="sweetspot-progress-fill"
              style={{
                width: `${Math.min(100, Math.max(8, progressoJanelaPct))}%`,
                backgroundColor: faseCor,
                boxShadow: `0 0 10px ${faseCor}80`,
              }}
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, Math.max(8, progressoJanelaPct))}%` }}
              transition={{ duration: 0.6 }}
            />
            {/* Marcador SweetSpot no track */}
            <div
              className="sweetspot-target-line"
              style={{ left: '85%' }}
              title="SweetSpot ideal"
            />
          </div>

          <div className="sweetspot-track-legend">
            <span>0m (acordou)</span>
            <span style={{ color: '#34d399', fontWeight: 600 }}>SweetSpot (~{janela.ideal}m)</span>
            <span>{janela.max}m (limite)</span>
          </div>
        </div>
      )}

      {/* 3. Mensagem Contextual e Dica Pediátrica */}
      <div className="sweetspot-msg-box">
        <div className="sweetspot-msg-main">
          {faseSweetSpot === 'sweetspot' ? (
            <Sparkles size={16} style={{ color: '#34d399', flexShrink: 0, marginTop: 2 }} />
          ) : faseSweetSpot === 'sobrecansaço' || faseSweetSpot === 'limite' ? (
            <AlertTriangle size={16} style={{ color: '#f59e0b', flexShrink: 0, marginTop: 2 }} />
          ) : (
            <CheckCircle2 size={16} style={{ color: '#38bdf8', flexShrink: 0, marginTop: 2 }} />
          )}
          <p className="sweetspot-msg-text">{mensagemDestaque}</p>
        </div>
        <p className="sweetspot-msg-dica">{dicaAcolhedora}</p>
      </div>

      {/* 4. Próximos Ciclos Realistas (em vez da tabela estática) */}
      <div className="sweetspot-ciclos-section">
        <div className="sweetspot-ciclos-head">
          <Clock size={13} style={{ color: '#94a3b8' }} />
          <span>Próximos Ciclos Estimados</span>
        </div>

        <div className="sweetspot-ciclos-grid">
          {ciclosProjetados.map((ciclo, idx) => (
            <div key={idx} className="sweetspot-ciclo-card">
              <div className="ciclo-card-top">
                <span className="ciclo-card-icone">{ciclo.tipo === 'noite' ? <Moon size={18} /> : <Sun size={18} />}</span>
                <span className="ciclo-card-hora">{ciclo.horaInicio}</span>
              </div>
              <p className="ciclo-card-titulo">{ciclo.titulo}</p>
              <p className="ciclo-card-sub">{ciclo.subtitulo}</p>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  )
}
