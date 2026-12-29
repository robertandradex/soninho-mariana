import { useState, useEffect, useCallback } from 'react'
import Icone from './Icone'
import { obterUltimasUtilizadas, dispararAberturaAcao, type InfoAcao } from '../utils/frequenciaAcoes'

interface UltimosUsadosProps {
  /** Ações que já estão nos botões rápidos da Home (não repetir) */
  excluir?: string[]
}

/**
 * Últimos botões utilizados, na ordem de recência gravada neste aparelho.
 * Sem uso gravado ainda, a seção não aparece (Home limpa no primeiro uso);
 * com só frequência antiga, o rótulo diz "Mais usados".
 */
export default function UltimosUsados({ excluir = [] }: UltimosUsadosProps) {
  const [estado, setEstado] = useState<{ acoes: InfoAcao[]; origem: 'recentes' | 'frequentes' | 'nenhuma' }>({
    acoes: [],
    origem: 'nenhuma',
  })

  const carregar = useCallback(() => {
    setEstado(obterUltimasUtilizadas(4, excluir))
    // excluir é uma lista fixa da Home
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    carregar()
    window.addEventListener('mariana-frequencia-atualizada', carregar)
    return () => window.removeEventListener('mariana-frequencia-atualizada', carregar)
  }, [carregar])

  if (estado.acoes.length === 0) return null

  return (
    <section aria-label={estado.origem === 'recentes' ? 'Últimos usados' : 'Mais usados'}>
      <h2 className="rm-secao-titulo">
        {estado.origem === 'recentes' ? 'Últimos usados' : 'Mais usados'}
      </h2>
      <div className="rm-ultimos">
        {estado.acoes.map((acao) => (
          <button
            key={acao.id}
            type="button"
            className="rm-ultimo-btn"
            onClick={() => dispararAberturaAcao(acao.id)}
          >
            <Icone nome={acao.icone} tamanho={24} />
            <span>{acao.titulo}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
