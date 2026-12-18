import { useQuery } from '@tanstack/react-query'
import { BarChart3, FolderKanban, GraduationCap, LogOut, Moon, Play, Rocket, School, Sun, Users } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { classeApi } from '../services/backend'

const NAV = {
  etudiant: [
    { to: '/etudiant/projets', label: 'Projets', icon: FolderKanban },
    { to: '/etudiant/simulation', label: 'Ma simulation', icon: Play },
    { to: '/etudiant/tableau-de-bord', label: 'Tableau de bord', icon: BarChart3 },
  ],
  professeur: [
    { to: '/professeur/scenarios', label: 'Scénarios', icon: FolderKanban },
    { to: '/professeur/classe', label: 'Ma classe', icon: Users },
    { to: '/professeur/avancement', label: 'Avancement', icon: BarChart3 },
    { to: '/professeur/etudiants', label: 'Étudiants', icon: GraduationCap },
  ],
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-indigo-600 text-white shadow-sm'
      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
  }`

export default function Layout() {
  const { user, logout } = useAuth()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()
  const navItems = NAV[user?.role ?? 'etudiant']
  const estProf = user?.role === 'professeur'
  // Pour un professeur : nombre de classes réellement gérées (plus d'identifiant d'organisation en dur).
  const classes = useQuery({ queryKey: ['classes'], queryFn: classeApi.classes, enabled: estProf })
  const detail = estProf
    ? classes.data ? `${classes.data.length} classe(s)` : ''
    : ''
  const RoleIcon = user?.role === 'professeur' ? School : GraduationCap

  const handleLogout = () => {
    logout()
    navigate(user?.role === 'professeur' ? '/login/professeur' : '/login')
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Barre latérale (ordinateur) */}
      <aside className="hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:flex">
        <div className="mb-8 flex items-center gap-2 px-2">
          <div className="rounded-xl bg-indigo-600 p-2 text-white">
            <Rocket size={20} />
          </div>
          <div>
            <p className="text-lg font-bold leading-none text-indigo-600">ASPEN</p>
            <p className="text-[11px] text-slate-500">Simulateur de projet</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={linkClass}>
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <p className="flex items-center gap-2 truncate px-2 text-sm font-medium"><RoleIcon size={14} />{user?.role === 'professeur' ? 'Professeur' : 'Étudiant'}</p>
          <p className="truncate px-2 text-xs text-slate-500">{user?.name}{detail && ` · ${detail}`}</p>
        </div>
      </aside>

      <div className="flex h-screen min-w-0 flex-1 flex-col">
        {/* Barre du haut */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 md:px-8">
          <div className="flex items-center gap-2 md:hidden">
            <Rocket size={20} className="text-indigo-600" />
            <span className="font-bold text-indigo-600">ASPEN</span>
          </div>
          <div className="hidden md:block" />
          <div className="flex items-center gap-2">
            <button
              onClick={toggle}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Changer le thème"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </header>

        {/* Navigation (mobile) */}
        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900 md:hidden">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={linkClass}>
              <Icon size={16} />
              <span className="whitespace-nowrap">{label}</span>
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}