import { motion } from 'framer-motion'
import { Baby, CalendarClock, Info, Milk, Moon, CloudSun } from 'lucide-react'
import type { PlanoDoDia } from '../lib/motorPlanoDia'
import type { PrevisaoFome } from '../lib/motorFome'

interface Props {
  plano: PlanoDoDia
  fome: PrevisaoFome | null
}

const ROTULO_CONFIANCA = {
  alta: 'Confiança alta',
  media: 'Confiança média',
  baixa: 'Aprendendo o ritmo',
} as const

function hhmm(d: Date): string {
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function textoTempo(min: number): string {
  if (min <= 0) return 'agora'
  if (min < 60) return `em ${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `em ${h}h${String(m).padStart(2, '0')}` : `em ${h}h`
}

export default function PlanoDoDiaCard({ plano, fome }: Props) {
  const agora = Date.now()

  return (
    <motion.section
      className="plano-dia-card"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      aria-label="Previsões do dia"
    >
      <header className="plano-dia-head">
        <div className="plano-dia-head-ico">
          <CalendarClock size={18} />
        </div>
        <div className="plano-dia-head-txt">
          <h4>Previsões do dia</h4>
          <p>Sonecas, hora de dormir e mamadas</p>
        </div>
        <span className={`plano-dia-conf plano-dia-conf-${plano.confianca}`}>{ROTULO_CONFIANCA[plano.confianca]}</span>
      </header>

      {/* Fome */}
      {fome && (
        <div className="plano-fome" style={{ borderColor: `${fome.cor}55`, background: `${fome.cor}14` }}>
          <div className="plano-fome-ico"><Milk size={22} /></div>
          <div className="plano-fome-body">
            <div className="plano-fome-top">
              <strong>Próxima mamada ~{fome.proximaHoraStr}</strong>
              <span className="plano-fome-tag" style={{ color: fome.cor, borderColor: `${fome.cor}66` }}>
                {fome.statusLabel}
              </span>
            </div>
            <p className="plano-fome-sub">
              {textoTempo(fome.minutosAte)} · faixa ±{fome.margemMin} min · última às {fome.ultimaHoraStr}
            </p>
            <p className="plano-fome-dica">
              <Baby size={12} /> {fome.dica}
            </p>
            <p className="plano-fome-conf">
              {fome.amostras >= 3
                ? `Baseado em ${fome.amostras} intervalos reais entre mamadas`
                : 'Ainda poucos registros: usando a média da idade'}
            </p>
          </div>
        </div>
      )}

      {/* Linha do tempo */}
      <ol className="plano-lista">
        {plano.itens.map((item, i) => {
          const passou = !item.emAndamento && item.inicio.getTime() < agora - 5 * 60_000
          return (
            <li
              key={`${item.tipo}-${i}-${item.inicio.getTime()}`}
              className={`plano-item plano-item-${item.tipo} ${item.emAndamento ? 'plano-item-ativo' : ''} ${passou ? 'plano-item-passou' : ''}`}
            >
              <span className="plano-item-hora">{hhmm(item.inicio)}</span>
              <span className="plano-item-linha" aria-hidden="true">
                <span className="plano-item-bolinha">
                  {item.tipo === 'mamada' ? <Milk size={15} /> : item.tipo === 'noite' ? <Moon size={15} /> : <CloudSun size={15} />}
                </span>
              </span>
              <div className="plano-item-corpo">
                <strong>{item.titulo}</strong>
                <span>{item.detalhe}</span>
              </div>
            </li>
          )
        })}
      </ol>

      <p className="plano-resumo">
        <Info size={13} /> {plano.resumo}
      </p>
      {!plano.baseadoEmDias && (
        <p className="plano-aviso">
          Registre as sonecas e os horários que ela acorda: quanto mais registros, mais certeiras ficam as previsões.
        </p>
      )}
    </motion.section>
  )
}
