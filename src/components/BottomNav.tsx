import { useState, useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import Icone from './Icone'
import { motion } from 'framer-motion'
import AcoesDrawer from './AcoesDrawer'
import type { AcaoNapper } from './AcoesDrawer'
import RegistroModal from './RegistroModal'
import MedidaModal from './MedidaModal'
import LembreteModal from './LembreteModal'
import DocumentoModal from './DocumentoModal'
import ConsultaModal from './ConsultaModal'
import TemperaturaModal from './TemperaturaModal'
import MedicamentoModal from './MedicamentoModal'
import { AnimatePresence } from 'framer-motion'
import type { TipoModal } from './RegistroModal'
import { useBebe } from '../contexts/BebeContext'

export default function BottomNav() {
  const navigate = useNavigate()
  const { sonoAtual, ultimoSono, recarregarBebe } = useBebe()
  const [drawerAberto, setDrawerAberto] = useState(false)
  const [modalConfig, setModalConfig] = useState<TipoModal | null>(null)
  const [medidaModalAberto, setMedidaModalAberto] = useState(false)
  const [lembreteModalAberto, setLembreteModalAberto] = useState(false)
  const [documentoModalAberto, setDocumentoModalAberto] = useState(false)
  const [consultaModalAberto, setConsultaModalAberto] = useState(false)
  const [temperaturaModalAberto, setTemperaturaModalAberto] = useState(false)
  const [medicamentoModalAberto, setMedicamentoModalAberto] = useState(false)

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ acao: string }>
      const id = custom.detail?.acao
      if (id === 'abrir-drawer') {
        setDrawerAberto(true)
      } else if (id === 'sono-ajustar') {
        if (sonoAtual) {
          setModalConfig({ modo: 'editar', categoria: 'sono', registro: sonoAtual })
        } else {
          setModalConfig({ modo: 'criar', categoria: 'sono', subTipo: 'soneca' })
        }
      } else if (id) {
        handleAcaoNapper(id as AcaoNapper)
      }
    }
    window.addEventListener('mariana-abrir-acao', handler)
    return () => window.removeEventListener('mariana-abrir-acao', handler)
  }, [sonoAtual])

  const dormindo = sonoAtual !== null

  const calcularTempoEstado = () => {
    if (dormindo && sonoAtual) {
      const diff = Math.floor((Date.now() - new Date(sonoAtual.inicio).getTime()) / 60_000)
      return diff < 1 ? '< 1 min' : diff < 60 ? `${diff} min` : `${Math.floor(diff / 60)}h ${diff % 60}m`
    }
    if (ultimoSono?.fim) {
      const diff = Math.floor((Date.now() - new Date(ultimoSono.fim).getTime()) / 60_000)
      return diff < 1 ? '< 1 min' : diff < 60 ? `${diff} min` : `${Math.floor(diff / 60)}h ${diff % 60}m`
    }
    return 'Acordada'
  }

  const handleAcaoNapper = async (acao: AcaoNapper) => {
    switch (acao) {
      case 'acordou':
        // Abre modal para confirmar acordar com humor e motivo, ou acorda direto se preferir
        setModalConfig({ modo: 'acordar' })
        break

      case 'soneca':
        // Abre modal de sono modo criar com tipo 'soneca'
        setModalConfig({ modo: 'criar', categoria: 'sono', subTipo: 'soneca' })
        break

      case 'noite':
        // Abre modal de sono modo criar com tipo 'noite'
        setModalConfig({ modo: 'criar', categoria: 'sono', subTipo: 'noite' })
        break

      case 'despertar_noturno':
        setModalConfig({ modo: 'criar', categoria: 'sono', subTipo: 'despertar' })
        break

      case 'mamadeira':
        setModalConfig({ modo: 'criar', categoria: 'alimentacao', subTipo: 'mamadeira' })
        break

      case 'amamentacao':
        setModalConfig({ modo: 'criar', categoria: 'alimentacao', subTipo: 'peito' })
        break

      case 'ordenha':
        setModalConfig({ modo: 'criar', categoria: 'ordenha' })
        break

      case 'fralda':
        setModalConfig({ modo: 'criar', categoria: 'fralda' })
        break

      case 'crescimento':
        setMedidaModalAberto(true)
        break

      case 'consulta':
        setConsultaModalAberto(true)
        break

      case 'lembrete':
        setLembreteModalAberto(true)
        break

      case 'documento':
        setDocumentoModalAberto(true)
        break

      case 'solidos':
        setModalConfig({ modo: 'criar', categoria: 'alimentacao', subTipo: 'solidos' })
        break

      case 'temperatura':
        setTemperaturaModalAberto(true)
        break

      case 'medicamento':
        setMedicamentoModalAberto(true)
        break
    }
  }

  return (
    <>
      <nav className="bottom-nav napper-bottom-nav" role="navigation" aria-label="Menu principal">
        {/* 1. Home */}
        <NavLink to="/" end className="bottom-nav-item" id="nav-home">
          {({ isActive }) => (
            <div className="bottom-nav-inner">
              {isActive && (
                <motion.div
                  className="bottom-nav-indicator"
                  layoutId="bottom-nav-indicator"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className={`bottom-nav-icon ${isActive ? 'bottom-nav-icon-ativo' : ''}`}>
                <Icone nome="house" tamanho={24} />
              </span>
              <span className={`bottom-nav-label ${isActive ? 'bottom-nav-label-ativo' : ''}`}>Hoje</span>
            </div>
          )}
        </NavLink>

        {/* 2. Tendências & Estatísticas (Histórico com UX Napper) */}
        <NavLink to="/historico" className="bottom-nav-item" id="nav-historico">
          {({ isActive }) => (
            <div className="bottom-nav-inner">
              {isActive && (
                <motion.div
                  className="bottom-nav-indicator"
                  layoutId="bottom-nav-indicator"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className={`bottom-nav-icon ${isActive ? 'bottom-nav-icon-ativo' : ''}`}>
                <Icone nome="chart-bar" tamanho={24} />
              </span>
              <span className={`bottom-nav-label ${isActive ? 'bottom-nav-label-ativo' : ''}`}>Histórico</span>
            </div>
          )}
        </NavLink>

        {/* 3. BOTÃO CENTRAL ELEVADO (+) ESTILO NAPPER */}
        <div className="bottom-nav-fab-wrap">
          <motion.button
            id="btn-napper-fab"
            className="bottom-nav-fab"
            onClick={() => setDrawerAberto(true)}
            whileTap={{ scale: 0.9 }}
            whileHover={{ scale: 1.06 }}
            aria-label="Registrar"
          >
            <Icone nome="plus" tamanho={28} />
          </motion.button>
          <span className="bottom-nav-label">Registrar</span>
        </div>

        {/* 4. Insights (Saltos de desenvolvimento) */}
        <NavLink to="/insights" className="bottom-nav-item" id="nav-insights">
          {({ isActive }) => (
            <div className="bottom-nav-inner">
              {isActive && (
                <motion.div
                  className="bottom-nav-indicator"
                  layoutId="bottom-nav-indicator"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className={`bottom-nav-icon ${isActive ? 'bottom-nav-icon-ativo' : ''}`}>
                <Icone nome="lightbulb" tamanho={24} />
              </span>
              <span className={`bottom-nav-label ${isActive ? 'bottom-nav-label-ativo' : ''}`}>Insights</span>
            </div>
          )}
        </NavLink>

        {/* 5. Família & Agenda */}
        <NavLink to="/familia" className="bottom-nav-item" id="nav-familia">
          {({ isActive }) => (
            <div className="bottom-nav-inner">
              {isActive && (
                <motion.div
                  className="bottom-nav-indicator"
                  layoutId="bottom-nav-indicator"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className={`bottom-nav-icon ${isActive ? 'bottom-nav-icon-ativo' : ''}`}>
                <Icone nome="calendar-dots" tamanho={24} />
              </span>
              <span className={`bottom-nav-label ${isActive ? 'bottom-nav-label-ativo' : ''}`}>Família</span>
            </div>
          )}
        </NavLink>
      </nav>

      {/* Drawer de Ações 3x4 do Napper */}
      <AcoesDrawer
        aberto={drawerAberto}
        onFechar={() => setDrawerAberto(false)}
        onSelecionarAcao={handleAcaoNapper}
        dormindo={dormindo}
        tempoEstadoStr={calcularTempoEstado()}
      />

      {/* Modal de Registro com Contexto Napper */}
      {modalConfig && (
        <RegistroModal
          config={modalConfig}
          onFechar={() => setModalConfig(null)}
          onSalvo={() => {
            setModalConfig(null)
            recarregarBebe()
          }}
        />
      )}
      {/* Modal de Peso e Altura (Curva SBP/OMS) */}
      <AnimatePresence>
        {medidaModalAberto && (
          <MedidaModal
            onFechar={() => setMedidaModalAberto(false)}
            onSalvo={() => {
              setMedidaModalAberto(false)
              recarregarBebe()
            }}
          />
        )}
      </AnimatePresence>

      {/* Modal de Lembretes */}
      <AnimatePresence>
        {lembreteModalAberto && (
          <LembreteModal
            onFechar={() => setLembreteModalAberto(false)}
            onSalvo={() => {
              setLembreteModalAberto(false)
            }}
          />
        )}
      </AnimatePresence>

      {/* Modal de Documentos/Exames */}
      <AnimatePresence>
        {documentoModalAberto && (
          <DocumentoModal
            onFechar={() => setDocumentoModalAberto(false)}
            onSalvo={() => {
              setDocumentoModalAberto(false)
              navigate('/familia', { state: { aba: 'documentos' } })
            }}
          />
        )}
      </AnimatePresence>

      {/* Modal de Consulta Médica */}
      <AnimatePresence>
        {consultaModalAberto && (
          <ConsultaModal
            onFechar={() => setConsultaModalAberto(false)}
            onSalvo={() => {
              setConsultaModalAberto(false)
              recarregarBebe()
            }}
          />
        )}
      </AnimatePresence>

      {/* Modal de Temperatura */}
      <AnimatePresence>
        {temperaturaModalAberto && (
          <TemperaturaModal
            onFechar={() => setTemperaturaModalAberto(false)}
            onSalvo={() => {
              setTemperaturaModalAberto(false)
              recarregarBebe()
            }}
          />
        )}
      </AnimatePresence>

      {/* Modal de Medicamentos */}
      <AnimatePresence>
        {medicamentoModalAberto && (
          <MedicamentoModal
            onFechar={() => setMedicamentoModalAberto(false)}
            onSalvo={() => {
              setMedicamentoModalAberto(false)
              recarregarBebe()
            }}
          />
        )}
      </AnimatePresence>
    </>
  )
}
