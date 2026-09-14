import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Sparkles, ChevronRight } from 'lucide-react'
import { obterMaisAcessadas, dispararAberturaAcao, TODAS_ACOES, type InfoAcao } from '../utils/frequenciaAcoes'

interface AcoesMaisAcessadasProps {
  onAbrirTodas: () => void
}

const PADRAO_INICIAL: InfoAcao[] = [
  TODAS_ACOES.fralda,
  TODAS_ACOES.amamentacao,
  TODAS_ACOES.mamadeira,
  TODAS_ACOES.crescimento,
].filter(Boolean)

export default function AcoesMaisAcessadas({ onAbrirTodas }: AcoesMaisAcessadasProps) {
  const [maisAcessadas, setMaisAcessadas] = useState<{ acoes: InfoAcao[]; totalUsos: number }>({
    acoes: [],
    totalUsos: 0,
  })

  const carregar = useCallback(() => {
    setMaisAcessadas(obterMaisAcessadas(4))
  }, [])

  useEffect(() => {
    carregar()
    const handleAtualizacao = () => carregar()
    window.addEventListener('mariana-frequencia-atualizada', handleAtualizacao)
    return () => window.removeEventListener('mariana-frequencia-atualizada', handleAtualizacao)
  }, [carregar])

  const listaExibir = maisAcessadas.totalUsos >= 2 && maisAcessadas.acoes.length > 0
    ? maisAcessadas.acoes
    : PADRAO_INICIAL

  return (
    <div className="napper-mais-acessadas-wrap">
      <div className="mais-acessadas-head">
        <div className="mais-acessadas-head-left">
          <Sparkles size={15} className="mais-acessadas-sparkle" />
          <span className="mais-acessadas-label">
            {maisAcessadas.totalUsos >= 2 ? 'Mais Acessadas' : 'Atalhos Recomendados'}
          </span>
        </div>
        <button
          type="button"
          className="mais-acessadas-btn-todas"
          onClick={onAbrirTodas}
        >
          <span>Todas as Ações</span>
          <ChevronRight size={14} />
        </button>
      </div>

      {maisAcessadas.totalUsos < 2 && (
        <p className="mais-acessadas-dica">
          💡 Use o botão <strong>(+)</strong> abaixo para registrar. Suas opções mais frequentes aparecerão aqui automaticamente!
        </p>
      )}

      {/* Grid de Chips Inteligentes */}
      <div className="mais-acessadas-grid">
        {listaExibir.map((item) => (
          <motion.button
            key={item.id}
            type="button"
            className="mais-acessadas-card"
            style={{
              backgroundColor: item.bg,
              borderColor: item.corBorda,
            }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => dispararAberturaAcao(item.id)}
          >
            <span className="mais-acessadas-emoji">{item.icone}</span>
            <span className="mais-acessadas-title" style={{ color: item.corTexto }}>
              {item.titulo}
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  )
}
