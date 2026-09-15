import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import {
  X, Printer, Share2, FileSpreadsheet, Download,
  Check, Scale, Moon, Heart, Baby,
  AlertCircle
} from 'lucide-react'
import { useBebe } from '../contexts/BebeContext'
import {
  buscarTodosDadosBebe,
  calcularRelatorioPediatrico,
  gerarTextoWhatsApp,
  exportarCSV,
  exportarJSON,
} from '../lib/exportService'
import type {
  DadosCompletosBebe,
  RelatorioPediatrico
} from '../lib/exportService'

interface Props {
  onFechar: () => void
}

type PeriodoFiltro = 7 | 15 | 30 | undefined

export default function RelatorioPediatricoModal({ onFechar }: Props) {
  const { bebeAtivo } = useBebe()
  const [periodo, setPeriodo] = useState<PeriodoFiltro>(30)
  const [carregando, setCarregando] = useState(true)
  const [dadosBrutos, setDadosBrutos] = useState<DadosCompletosBebe | null>(null)
  const [relatorio, setRelatorio] = useState<RelatorioPediatrico | null>(null)
  const [copiado, setCopiado] = useState(false)

  const carregar = useCallback(async (dias?: number) => {
    if (!bebeAtivo) return
    setCarregando(true)
    const dados = await buscarTodosDadosBebe(bebeAtivo.id, dias, bebeAtivo)
    if (dados) {
      setDadosBrutos(dados)
      const rel = calcularRelatorioPediatrico(dados)
      setRelatorio(rel)
    }
    setCarregando(false)
  }, [bebeAtivo])

  useEffect(() => {
    carregar(periodo)
  }, [periodo, carregar])

  const trocarPeriodo = (p: PeriodoFiltro) => {
    setPeriodo(p)
  }

  const copiarWhatsApp = () => {
    if (!relatorio) return
    const txt = gerarTextoWhatsApp(relatorio)
    navigator.clipboard.writeText(txt)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2500)
  }

  const handlePrint = () => {
    window.print()
  }

  const handleCsv = () => {
    if (!dadosBrutos || !bebeAtivo) return
    exportarCSV(dadosBrutos, bebeAtivo.nome)
  }

  const handleJson = () => {
    if (!dadosBrutos || !bebeAtivo) return
    exportarJSON(dadosBrutos, bebeAtivo.nome)
  }

  return createPortal(
    <div className="relatorio-modal-overlay">
      <motion.div
        className="relatorio-modal-sheet"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 30 }}
        transition={{ duration: 0.25 }}
      >
        {/* Header do Modal (Ocultado na impressão) */}
        <div className="relatorio-modal-header no-print">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.2rem' }}>🩺</span>
              <h2 className="relatorio-modal-title">Relatório de Consulta Pediátrica</h2>
            </div>
            <p className="relatorio-modal-sub">
              Compilação clínica para levar ao médico ou acompanhar o desenvolvimento
            </p>
          </div>
          <button
            id="btn-fechar-relatorio"
            className="relatorio-btn-close"
            onClick={onFechar}
            aria-label="Fechar relatório"
          >
            <X size={20} />
          </button>
        </div>

        {/* Barra de Filtros de Período (Ocultado na impressão) */}
        <div className="relatorio-filtros-bar no-print">
          <span className="relatorio-filtro-label">Período:</span>
          <div className="relatorio-filtros-botoes">
            {([
              { v: 7, l: '7 dias' },
              { v: 15, l: '15 dias' },
              { v: 30, l: '30 dias' },
              { v: undefined, l: 'Tudo' },
            ] as { v: PeriodoFiltro; l: string }[]).map((f) => (
              <button
                key={f.l}
                className={`relatorio-filtro-btn ${periodo === f.v ? 'relatorio-filtro-ativo' : ''}`}
                onClick={() => trocarPeriodo(f.v)}
                disabled={carregando}
              >
                {f.l}
              </button>
            ))}
          </div>

          <div className="relatorio-acoes-topo">
            <button
              id="btn-copiar-relatorio-whats"
              className="relatorio-acao-chip"
              onClick={copiarWhatsApp}
              title="Copiar texto para WhatsApp"
              disabled={carregando || !relatorio}
            >
              {copiado ? <Check size={14} color="#34d399" /> : <Share2 size={14} />}
              <span>{copiado ? 'Copiado!' : 'WhatsApp'}</span>
            </button>
            <button
              id="btn-imprimir-relatorio"
              className="relatorio-acao-chip relatorio-acao-destaque"
              onClick={handlePrint}
              title="Imprimir ou Salvar como PDF"
              disabled={carregando || !relatorio}
            >
              <Printer size={14} />
              <span>PDF / Imprimir</span>
            </button>
          </div>
        </div>

        {/* Conteúdo do Relatório */}
        <div className="relatorio-modal-corpo">
          {carregando ? (
            <div className="relatorio-carregando">
              <span className="auth-spinner" style={{ width: 32, height: 32 }} />
              <p>Compilando dados de sono, alimentação e crescimento...</p>
            </div>
          ) : !relatorio ? (
            <div className="relatorio-vazio">
              <AlertCircle size={36} color="#ef4444" />
              <p>Não foi possível carregar os registros deste bebê.</p>
            </div>
          ) : (
            <div className="relatorio-documento-folha" id="relatorio-imprimivel">
              {/* Cabeçalho do Laudo Clínico */}
              <header className="relatorio-clinico-header">
                <div className="relatorio-clinico-topo">
                  <div>
                    <span className="relatorio-doc-tag">REGISTRO DE ACOMPANHAMENTO INFANTIL</span>
                    <h1 className="relatorio-bebe-nome">{relatorio.bebeNome}</h1>
                    <p className="relatorio-bebe-detalhes">
                      Nascimento: <strong>{new Date(relatorio.dataNascimento).toLocaleDateString('pt-BR')}</strong>
                      {' · '}
                      Idade: <strong>{relatorio.idadeFormatada}</strong>
                      {' · '}
                      Gênero: <strong>{relatorio.genero}</strong>
                    </p>
                  </div>
                  <div className="relatorio-data-emissao">
                    <p className="relatorio-emissao-label">Período Avaliado</p>
                    <p className="relatorio-emissao-val">{relatorio.periodoTexto}</p>
                    <p className="relatorio-emissao-sub">
                      Emitido em: {new Date().toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                </div>

                <div className="relatorio-faixa-dados">
                  <div className="relatorio-faixa-item">
                    <span className="relatorio-faixa-k">Alimentação:</span>
                    <span className="relatorio-faixa-v">{relatorio.aleitamento}</span>
                  </div>
                  <div className="relatorio-faixa-item">
                    <span className="relatorio-faixa-k">Peso Atual:</span>
                    <span className="relatorio-faixa-v">
                      {relatorio.crescimento.pesoAtualKg ? `${relatorio.crescimento.pesoAtualKg} kg` : '—'}
                    </span>
                  </div>
                  <div className="relatorio-faixa-item">
                    <span className="relatorio-faixa-k">Estatura:</span>
                    <span className="relatorio-faixa-v">
                      {relatorio.crescimento.alturaAtualCm ? `${relatorio.crescimento.alturaAtualCm} cm` : '—'}
                    </span>
                  </div>
                  <div className="relatorio-faixa-item">
                    <span className="relatorio-faixa-k">Ganho Ponderal Recente:</span>
                    <span className="relatorio-faixa-v" style={{ color: '#10b981', fontWeight: 700 }}>
                      {relatorio.crescimento.ganhoPonderalRecenteGdia !== null
                        ? `${relatorio.crescimento.ganhoPonderalRecenteGdia >= 0 ? '+' : ''}${relatorio.crescimento.ganhoPonderalRecenteGdia} g/dia`
                        : '—'}
                    </span>
                  </div>
                </div>
              </header>

              {/* Grid de Resumo dos 4 Pilares Clínicos */}
              <div className="relatorio-pilares-grid">
                {/* Pilar 1: Sono */}
                <div className="relatorio-pilar-card">
                  <div className="relatorio-pilar-header">
                    <Moon size={16} className="relatorio-icon-pilar" />
                    <h3 className="relatorio-pilar-titulo">Padrão de Sono</h3>
                  </div>
                  <div className="relatorio-pilar-corpo">
                    <div className="relatorio-metrica-row">
                      <span>Sono total médio (24h)</span>
                      <strong>{relatorio.sono.totalHorasDiaMedio}h / dia</strong>
                    </div>
                    <div className="relatorio-metrica-row">
                      <span>Sono Noturno médio</span>
                      <strong>{relatorio.sono.horasNoturnasDiaMedio}h</strong>
                    </div>
                    <div className="relatorio-metrica-row">
                      <span>Sonecas diurnas</span>
                      <strong>
                        {relatorio.sono.sonecasPorDiaMedio} sonecas/dia (~{relatorio.sono.duracaoMediaSonecaMin}m)
                      </strong>
                    </div>
                    {relatorio.sono.despertaresNoturnosMedio > 0 && (
                      <div className="relatorio-metrica-row">
                        <span>Despertares noturnos</span>
                        <strong>~{relatorio.sono.despertaresNoturnosMedio} por noite</strong>
                      </div>
                    )}
                  </div>
                </div>

                {/* Pilar 2: Alimentação */}
                <div className="relatorio-pilar-card">
                  <div className="relatorio-pilar-header">
                    <Heart size={16} className="relatorio-icon-pilar" />
                    <h3 className="relatorio-pilar-titulo">Alimentação</h3>
                  </div>
                  <div className="relatorio-pilar-corpo">
                    <div className="relatorio-metrica-row">
                      <span>Frequência média</span>
                      <strong>~{relatorio.alimentacao.mamadasPorDiaMedio} mamadas/dia</strong>
                    </div>
                    <div className="relatorio-metrica-row">
                      <span>Tipo de oferta</span>
                      <strong>{relatorio.alimentacao.predominancia}</strong>
                    </div>
                    {relatorio.alimentacao.duracaoMediaPeitoMin > 0 && (
                      <div className="relatorio-metrica-row">
                        <span>Tempo médio peito</span>
                        <strong>{relatorio.alimentacao.duracaoMediaPeitoMin} min</strong>
                      </div>
                    )}
                    {relatorio.alimentacao.volumeMedioMamadeiraMl > 0 && (
                      <div className="relatorio-metrica-row">
                        <span>Volume médio mamadeira</span>
                        <strong>{relatorio.alimentacao.volumeMedioMamadeiraMl} ml</strong>
                      </div>
                    )}
                  </div>
                </div>

                {/* Pilar 3: Eliminações */}
                <div className="relatorio-pilar-card">
                  <div className="relatorio-pilar-header">
                    <Baby size={16} className="relatorio-icon-pilar" />
                    <h3 className="relatorio-pilar-titulo">Eliminações (Fraldas)</h3>
                  </div>
                  <div className="relatorio-pilar-corpo">
                    <div className="relatorio-metrica-row">
                      <span>Trocas de xixi diárias</span>
                      <strong>~{relatorio.eliminacoes.xixisPorDiaMedio} fraldas/dia</strong>
                    </div>
                    <div className="relatorio-metrica-row">
                      <span>Evacuações (cocô)</span>
                      <strong>~{relatorio.eliminacoes.cocosPorDiaMedio} trocas/dia</strong>
                    </div>
                    <div className="relatorio-metrica-row">
                      <span>Total registrado</span>
                      <strong>{relatorio.eliminacoes.totalFraldas} registros</strong>
                    </div>
                  </div>
                </div>

                {/* Pilar 4: Ganho Ponderal */}
                <div className="relatorio-pilar-card">
                  <div className="relatorio-pilar-header">
                    <Scale size={16} className="relatorio-icon-pilar" />
                    <h3 className="relatorio-pilar-titulo">Ganho Ponderal</h3>
                  </div>
                  <div className="relatorio-pilar-corpo">
                    <div className="relatorio-metrica-row">
                      <span>Taxa de ganho diário</span>
                      <strong style={{ color: '#10b981' }}>
                        {relatorio.crescimento.ganhoPonderalRecenteGdia !== null
                          ? `+${relatorio.crescimento.ganhoPonderalRecenteGdia} g/dia`
                          : 'Necessita de 2 pesagens'}
                      </strong>
                    </div>
                    <div className="relatorio-metrica-row">
                      <span>Perímetro cefálico</span>
                      <strong>
                        {relatorio.crescimento.perimetroAtualCm
                          ? `${relatorio.crescimento.perimetroAtualCm} cm`
                          : '—'}
                      </strong>
                    </div>
                    <div className="relatorio-metrica-row">
                      <span>Total medições</span>
                      <strong>{relatorio.crescimento.historicoMedidas.length} pesagens</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tabela de Evolução do Crescimento */}
              <section className="relatorio-secao">
                <h3 className="relatorio-secao-titulo">
                  <span>⚖️</span> Tabela de Evolução Física & Ganho Ponderal
                </h3>

                {relatorio.crescimento.historicoMedidas.length === 0 ? (
                  <p className="relatorio-sem-dados">Nenhuma medição física registrada ainda.</p>
                ) : (
                  <div className="relatorio-tabela-scroll">
                    <table className="relatorio-tabela">
                      <thead>
                        <tr>
                          <th>Data</th>
                          <th>Idade</th>
                          <th>Peso</th>
                          <th>Ganho Total</th>
                          <th>Velocidade Ganho</th>
                          <th>Estatura</th>
                          <th>PC</th>
                          <th>Observações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {relatorio.crescimento.historicoMedidas.map((m) => (
                          <tr key={m.id}>
                            <td>{new Date(m.data).toLocaleDateString('pt-BR')}</td>
                            <td>{m.idadeFormatada}</td>
                            <td><strong>{m.pesoKg ? `${m.pesoKg} kg` : '—'}</strong></td>
                            <td>
                              {m.ganhoTotalG !== null ? (
                                <span className={m.ganhoTotalG >= 0 ? 'ganho-positivo' : 'ganho-negativo'}>
                                  {m.ganhoTotalG >= 0 ? `+${m.ganhoTotalG} g` : `${m.ganhoTotalG} g`}
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td>
                              {m.ganhoDiaG !== null ? (
                                <span className={m.ganhoDiaG >= 0 ? 'ganho-positivo' : 'ganho-negativo'}>
                                  {m.ganhoDiaG >= 0 ? `+${m.ganhoDiaG} g/dia` : `${m.ganhoDiaG} g/dia`}
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td>{m.alturaCm ? `${m.alturaCm} cm` : '—'}</td>
                            <td>{m.perimetroCefalicoCm ? `${m.perimetroCefalicoCm} cm` : '—'}</td>
                            <td className="relatorio-obs-celula">{m.observacao || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Status de Vacinação */}
              <section className="relatorio-secao">
                <h3 className="relatorio-secao-titulo">
                  <span>💉</span> Acompanhamento Vacinal
                </h3>
                <div className="relatorio-vacinas-grid">
                  <div>
                    <h4 className="relatorio-subtitulo-vacina">Vacinas Já Aplicadas ({relatorio.vacinas.tomadas.length})</h4>
                    {relatorio.vacinas.tomadas.length === 0 ? (
                      <p className="relatorio-sem-dados">Nenhuma vacina registrada como aplicada.</p>
                    ) : (
                      <ul className="relatorio-lista-vacinas">
                        {relatorio.vacinas.tomadas.map((v, i) => (
                          <li key={i} className="relatorio-item-vacina vacina-ok">
                            <Check size={14} color="#10b981" />
                            <span>
                              <strong>{v.nome}</strong> (dose {v.dose})
                              <small> · {new Date(v.tomadaEm).toLocaleDateString('pt-BR')}</small>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <h4 className="relatorio-subtitulo-vacina">
                      Pendentes para a Faixa Etária ({relatorio.vacinas.pendentesIdade.length})
                    </h4>
                    {relatorio.vacinas.pendentesIdade.length === 0 ? (
                      <p className="relatorio-sem-dados" style={{ color: '#10b981' }}>
                        ✓ Todas as vacinas esperadas para a idade estão em dia!
                      </p>
                    ) : (
                      <ul className="relatorio-lista-vacinas">
                        {relatorio.vacinas.pendentesIdade.map((v, i) => (
                          <li key={i} className="relatorio-item-vacina vacina-pendente">
                            <AlertCircle size={14} color="#f59e0b" />
                            <span>
                              <strong>{v.nome}</strong> (dose {v.dose})
                              <small> · Recomendada para {Math.round(v.semanasIdeal / 4.33)} meses</small>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>

              {/* Exames e Documentos Recentes */}
              {relatorio.documentos.length > 0 && (
                <section className="relatorio-secao">
                  <h3 className="relatorio-secao-titulo">
                    <span>📑</span> Exames e Prescrições Recentes Anexados
                  </h3>
                  <div className="relatorio-docs-grid">
                    {relatorio.documentos.slice(0, 6).map((doc, idx) => (
                      <div key={idx} className="relatorio-doc-card">
                        <div className="relatorio-doc-card-top">
                          <span className="relatorio-doc-badge">{doc.categoria.toUpperCase()}</span>
                          <span className="relatorio-doc-data">
                            {new Date(doc.data).toLocaleDateString('pt-BR')}
                          </span>
                        </div>
                        <p className="relatorio-doc-titulo">{doc.titulo}</p>
                        {doc.medico && <p className="relatorio-doc-medico">Profissional: {doc.medico}</p>}
                        {doc.observacoes && <p className="relatorio-doc-obs">{doc.observacoes}</p>}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Rodapé Clínico para Impressão */}
              <footer className="relatorio-clinico-footer">
                <div className="relatorio-assinatura-box">
                  <div className="relatorio-linha-assinatura" />
                  <p>Assinatura / Carimbo do(a) Pediatra</p>
                </div>
                <div className="relatorio-disclaimer-box">
                  <p>
                    Relatório gerado com os registros cronometrados e sincronizados pelos pais
                    no aplicativo <strong>Mariana Sono</strong>. Documento de apoio para consulta clínica.
                  </p>
                </div>
              </footer>
            </div>
          )}
        </div>

        {/* Rodapé de Ações de Exportação (Ocultado na impressão) */}
        <div className="relatorio-modal-rodape no-print">
          <div className="relatorio-rodape-export-grupo">
            <span className="relatorio-rodape-label">Exportar dados brutos:</span>
            <button
              id="btn-exportar-csv"
              className="relatorio-rodape-btn"
              onClick={handleCsv}
              disabled={carregando || !dadosBrutos}
              title="Baixar planilha compatível com Excel"
            >
              <FileSpreadsheet size={15} />
              Planilha (CSV)
            </button>
            <button
              id="btn-exportar-json"
              className="relatorio-rodape-btn"
              onClick={handleJson}
              disabled={carregando || !dadosBrutos}
              title="Baixar backup completo estruturado em JSON"
            >
              <Download size={15} />
              Backup (JSON)
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className="btn-secondary"
              onClick={onFechar}
              style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
            >
              Fechar
            </button>
            <button
              className="btn-primary"
              onClick={handlePrint}
              disabled={carregando || !relatorio}
              style={{ padding: '0.5rem 1.25rem', fontSize: '0.85rem' }}
            >
              <Printer size={15} />
              Imprimir / PDF
            </button>
          </div>
        </div>
      </motion.div>
    </div>,
    document.body
  )
}
