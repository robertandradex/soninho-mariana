import { NavLink } from 'react-router-dom'
import { Home, BarChart2, Lightbulb, User, CalendarDays } from 'lucide-react'
import { motion } from 'framer-motion'

const itens = [
  { to: '/',         icon: Home,         label: 'Home',      id: 'nav-home'      },
  { to: '/historico',icon: BarChart2,     label: 'Histórico',  id: 'nav-historico'  },
  { to: '/insights', icon: Lightbulb,     label: 'Insights',  id: 'nav-insights'  },
  { to: '/familia',  icon: CalendarDays,  label: 'Família',   id: 'nav-familia'   },
  { to: '/perfil',   icon: User,          label: 'Perfil',    id: 'nav-perfil'    },
]

export default function BottomNav() {
  return (
    <nav className="bottom-nav" role="navigation" aria-label="Menu principal">
      {itens.map(({ to, icon: Icon, label, id }) => (
        <NavLink key={to} to={to} end={to === '/'} id={id} className="bottom-nav-item">
          {({ isActive }) => (
            <div className="bottom-nav-inner">
              {isActive && (
                <motion.div
                  className="bottom-nav-indicator"
                  layoutId="bottom-nav-indicator"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <Icon
                size={22}
                className={`bottom-nav-icon ${isActive ? 'bottom-nav-icon-ativo' : ''}`}
              />
              <span className={`bottom-nav-label ${isActive ? 'bottom-nav-label-ativo' : ''}`}>
                {label}
              </span>
            </div>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
