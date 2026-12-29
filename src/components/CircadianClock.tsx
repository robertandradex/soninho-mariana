import { useEffect, useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import type { EventoTimeline, RegistroSono } from '../types'

interface Props {
  timeline: EventoTimeline[]
  sonoAtual: RegistroSono | null
  ultimoSono: RegistroSono | null
}

// Dimensões com ampla margem de respiro para evitar qualquer corte
const CX = 175
const CY = 175
const R_TRACK = 120
const TRACK_WIDTH = 14
const R_DOT = 120

// Converte hora decimal (0..24) em ângulo (12h = topo / -90°)
function timeToAngle(h: number): number {
  return ((h - 12) / 24) * 360 - 90
}

function polar(r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180
  return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) }
}

function arcPath(r: number, startH: number, endH: number): string {
  const a1 = timeToAngle(startH)
  const a2 = timeToAngle(endH)
  const p1 = polar(r, a1)
  const p2 = polar(r, a2)
  const span = ((endH - startH) % 24 + 24) % 24
  const large = span > 12 ? 1 : 0
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
}

function parseHora(s: string): number {
  const [h, m] = s.split(':').map(Number)
  return h + (m || 0) / 60
}

function horasAgora(): number {
  const n = new Date()
  return n.getHours() + n.getMinutes() / 60
}

function calcularTempoDecorrido(iso: string): string {
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (diffMin < 1) return '< 1 min'
  if (diffMin < 60) return `${diffMin} min`
  const h = Math.floor(diffMin / 60)
  const m = diffMin % 60
  return m > 0 ? `${h}h ${m}min` : `${h}h`
}

export default function CircadianClock({ timeline, sonoAtual, ultimoSono }: Props) {
  const [agora, setAgora] = useState(horasAgora())
  const [, setTick] = useState(0)

  useEffect(() => {
    const id = setInterval(() => {
      setAgora(horasAgora())
      setTick((t) => t + 1)
    }, 30_000)
    return () => clearInterval(id)
  }, [])

  // Sonecas previstas da timeline
  const sonecasPrevistas = useMemo(
    () => timeline.filter((e): e is Extract<EventoTimeline, { evento: 'soneca' }> => e.evento === 'soneca'),
    [timeline]
  )

  // Evento de acordar da manhã
  const eventoAcordou = useMemo(
    () => timeline.find((e): e is Extract<EventoTimeline, { evento: 'acordou' }> => e.evento === 'acordou'),
    [timeline]
  )

  // Hora de dormir prevista da noite
  const horaDormirPrevista = useMemo(
    () => timeline.find((e): e is Extract<EventoTimeline, { evento: 'hora_de_dormir_prevista' }> => e.evento === 'hora_de_dormir_prevista'),
    [timeline]
  )

  // Hora decimal que acordou
  const horaAcordouDecimal = useMemo(() => {
    if (ultimoSono?.fim) {
      const d = new Date(ultimoSono.fim)
      return d.getHours() + d.getMinutes() / 60
    }
    if (eventoAcordou) return parseHora(eventoAcordou.hora)
    return 7
  }, [ultimoSono, eventoAcordou])

  // Hora formatada que acordou
  const horaAcordouStr = useMemo(() => {
    if (ultimoSono?.fim) {
      return new Date(ultimoSono.fim).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
    }
    if (eventoAcordou) return eventoAcordou.hora
    return '07:00'
  }, [ultimoSono, eventoAcordou])

  // Ponto da hora atual
  const dotPos = polar(R_DOT, timeToAngle(agora))

  // Hora de dormir da noite (decimal)
  const horaDormirDecimal = horaDormirPrevista ? parseHora(horaDormirPrevista.hora) : 20

  // Estado e tempo decorrido para o centro grandão
  const dormindo = sonoAtual !== null
  const tempoExibido = dormindo
    ? calcularTempoDecorrido(sonoAtual.inicio)
    : ultimoSono?.fim
    ? calcularTempoDecorrido(ultimoSono.fim)
    : '< 1 min'

  const horaInicioDormindoStr = dormindo
    ? new Date(sonoAtual.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
    : null

  // Sono atual em andamento (arco do início até agora)
  const sonoAtualH = dormindo
    ? parseHora(new Date(sonoAtual.inicio).toTimeString().slice(0, 5))
    : null

  // Posição dos badges na borda do círculo
  const badgeAcordouPos = polar(R_TRACK, timeToAngle(horaAcordouDecimal))
  const badgeDormirPos = polar(R_TRACK, timeToAngle(horaDormirDecimal))

  return (
    <div className="napper-clock-container">
      <div className="napper-clock-box">
        <svg
          viewBox="0 0 350 350"
          className="napper-clock-svg"
          style={{ overflow: 'visible' }}
          aria-label="Relógio circadiano de 24 horas"
        >
          <defs>
            {/* Glow neon do marcador da hora atual */}
            <filter id="napperGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Gradiente do arco de dia */}
            <linearGradient id="dayArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#fbbf24" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.45" />
            </linearGradient>

            {/* Gradiente do arco de noite */}
            <linearGradient id="nightArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4338ca" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#312e81" stopOpacity="0.3" />
            </linearGradient>

            {/* Gradiente da soneca ativa */}
            <linearGradient id="napArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#c084fc" />
            </linearGradient>
          </defs>

          {/* 1. Anel de trilha base completo */}
          <circle
            cx={CX}
            cy={CY}
            r={R_TRACK}
            fill="none"
            stroke="rgba(255, 255, 255, 0.06)"
            strokeWidth={TRACK_WIDTH}
          />

          {/* 2. Setor Noturno (aprox. 20h às 07h) */}
          <path
            d={arcPath(R_TRACK, horaDormirDecimal, horaAcordouDecimal)}
            fill="none"
            stroke="url(#nightArcGrad)"
            strokeWidth={TRACK_WIDTH}
            strokeLinecap="round"
          />

          {/* 3. Setor Diurno (07h às 20h) */}
          <path
            d={arcPath(R_TRACK, horaAcordouDecimal, horaDormirDecimal)}
            fill="none"
            stroke="url(#dayArcGrad)"
            strokeWidth={TRACK_WIDTH}
            strokeLinecap="round"
          />

          {/* 4. Ticks de 3 em 3 horas (com amplo espaço para nunca cortar os números) */}
          {[12, 15, 18, 21, 0, 3, 6, 9].map((h) => {
            const posInner = polar(R_TRACK - TRACK_WIDTH / 2 - 2, timeToAngle(h))
            const posOuter = polar(R_TRACK + TRACK_WIDTH / 2 + 2, timeToAngle(h))
            const posLabel = polar(R_TRACK + TRACK_WIDTH / 2 + 14, timeToAngle(h))
            return (
              <g key={h}>
                <line
                  x1={posInner.x}
                  y1={posInner.y}
                  x2={posOuter.x}
                  y2={posOuter.y}
                  stroke="rgba(255, 255, 255, 0.22)"
                  strokeWidth={1.5}
                />
                <text
                  x={posLabel.x}
                  y={posLabel.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="9"
                  fontWeight="600"
                  fill="rgba(255, 255, 255, 0.45)"
                  fontFamily="'Outfit', -apple-system, sans-serif"
                >
                  {h === 12 ? '12h' : h === 0 ? '0h' : `${h}h`}
                </text>
              </g>
            )
          })}

          {/* 5. Sonecas previstas no anel */}
          {sonecasPrevistas.map((s, idx) => {
            const startH = parseHora(s.horaInicioPrevista)
            const endH = startH + s.duracaoPrevistaMin / 60
            const isNext = idx === 0
            const midH = startH + s.duracaoPrevistaMin / 120
            const badgePos = polar(R_TRACK, timeToAngle(midH))

            return (
              <g key={idx}>
                <motion.path
                  d={arcPath(R_TRACK, startH, endH)}
                  fill="none"
                  stroke={isNext ? '#a78bfa' : '#7c3aed'}
                  strokeWidth={TRACK_WIDTH + (isNext ? 4 : 2)}
                  strokeLinecap="round"
                  strokeDasharray={isNext ? 'none' : '4 3'}
                  opacity={isNext ? 0.95 : 0.65}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.9, delay: idx * 0.15 }}
                />

                {/* Badge flutuante da soneca com horário */}
                <g transform={`translate(${badgePos.x}, ${badgePos.y})`}>
                  <rect
                    x={-28}
                    y={-10}
                    width={56}
                    height={20}
                    rx={10}
                    fill="#1e1b4b"
                    stroke="#a78bfa"
                    strokeWidth={1.2}
                  />
                  <text
                    x={0}
                    y={3.5}
                    textAnchor="middle"
                    fill="#e0e7ff"
                    fontSize="7.5"
                    fontWeight="600"
                    fontFamily="'Outfit', sans-serif"
                  >
                    {s.horaInicioPrevista}
                  </text>
                </g>
              </g>
            )
          })}

          {/* 6. Sono atual em andamento */}
          {dormindo && sonoAtualH !== null && (
            <motion.path
              d={arcPath(R_TRACK, sonoAtualH, agora)}
              fill="none"
              stroke="url(#napArcGrad)"
              strokeWidth={TRACK_WIDTH + 6}
              strokeLinecap="round"
              initial={{ opacity: 0.7 }}
              animate={{ opacity: [0.75, 1, 0.75] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}

          {/* 7. Badge Acordou (Sol dourado brilhante) */}
          <g transform={`translate(${badgeAcordouPos.x}, ${badgeAcordouPos.y})`}>
            <circle r={14} fill="#271c08" stroke="#fbbf24" strokeWidth={1.8} />
            <circle r={11} fill="#f59e0b" opacity={0.3} />
            <g stroke="#fbbf24" strokeWidth={1.6} strokeLinecap="round">
              <circle r={4} fill="#fbbf24" stroke="none" />
              <line x1={0} y1={-8} x2={0} y2={-6} /><line x1={0} y1={6} x2={0} y2={8} />
              <line x1={-8} y1={0} x2={-6} y2={0} /><line x1={6} y1={0} x2={8} y2={0} />
              <line x1={-5.6} y1={-5.6} x2={-4.2} y2={-4.2} /><line x1={4.2} y1={4.2} x2={5.6} y2={5.6} />
              <line x1={5.6} y1={-5.6} x2={4.2} y2={-4.2} /><line x1={-4.2} y1={4.2} x2={-5.6} y2={5.6} />
            </g>
            <text
              x={0}
              y={24}
              textAnchor="middle"
              fill="#fbbf24"
              fontSize="8.5"
              fontWeight="700"
              fontFamily="'Outfit', sans-serif"
            >
              {horaAcordouStr}
            </text>
          </g>

          {/* 8. Badge Hora de Dormir da Noite */}
          <g transform={`translate(${badgeDormirPos.x}, ${badgeDormirPos.y})`}>
            <circle r={14} fill="#23142e" stroke="#f97316" strokeWidth={1.8} />
            <circle r={11} fill="#ea580c" opacity={0.3} />
            <path d="M6,-7 A8,8 0 1,0 6,7 A6.5,6.5 0 1,1 6,-7" fill="#fb923c" />
            <text
              x={0}
              y={24}
              textAnchor="middle"
              fill="#fb923c"
              fontSize="8.5"
              fontWeight="700"
              fontFamily="'Outfit', sans-serif"
            >
              {horaDormirPrevista ? horaDormirPrevista.hora : '20:00'}
            </text>
          </g>

          {/* 9. Marcador da Hora Atual */}
          <motion.circle
            cx={dotPos.x}
            cy={dotPos.y}
            r={8}
            fill="#ffffff"
            stroke="#a78bfa"
            strokeWidth={3}
            filter="url(#napperGlow)"
            animate={{ scale: [1, 1.25, 1] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* 10. Miolo central translúcido */}
          <circle
            cx={CX}
            cy={CY}
            r={76}
            fill="radial-gradient(circle, rgba(23, 21, 46, 0.9) 0%, rgba(13, 12, 29, 0.95) 100%)"
            stroke="rgba(167, 139, 250, 0.15)"
            strokeWidth={1.5}
          />
        </svg>

        {/* Informação Grandona Centralizada em HTML */}
        <div className="napper-center-content">
          <p className="napper-center-label">
            {dormindo ? 'Dormindo há' : 'Acordada por'}
          </p>
          <motion.h2
            key={tempoExibido}
            className="napper-center-time"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            {tempoExibido}
          </motion.h2>
          <p className="napper-center-sub">
            {dormindo
              ? `desde as ${horaInicioDormindoStr}`
              : `acordou às ${horaAcordouStr}`}
          </p>
        </div>
      </div>

      {/* Mini Legenda Discreta */}
      <div className="napper-clock-legend">
        <div className="legend-chip">
          <span className="legend-dot dot-sun" />
          <span>Dia</span>
        </div>
        <div className="legend-chip">
          <span className="legend-dot dot-nap" />
          <span>Sonecas</span>
        </div>
        <div className="legend-chip">
          <span className="legend-dot dot-night" />
          <span>Noite</span>
        </div>
      </div>
    </div>
  )
}
