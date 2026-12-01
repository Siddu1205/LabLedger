import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  BarChart3,
  Building2,
  ClipboardList,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { RoleBadge } from '../components/StatusBadge'

function getNavItems(role) {
  const common = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/equipment', label: 'Equipment Explorer', icon: Cpu },
  ]

  if (role === 'student') {
    return [
      ...common,
      { to: '/report-fault', label: 'Report a Fault', icon: AlertTriangle },
      { to: '/my-reports', label: 'My Reports', icon: ClipboardList },
    ]
  }

  if (role === 'staff') {
    return [
      ...common,
      { to: '/maintenance', label: 'Maintenance Queue', icon: Wrench },
      { to: '/manage-equipment', label: 'Manage Equipment', icon: Cpu },
      { to: '/report-fault', label: 'Report a Fault', icon: AlertTriangle },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    ]
  }

  // Admin
  return [
    ...common,
    { to: '/maintenance', label: 'Maintenance Queue', icon: Wrench },
    { to: '/manage-equipment', label: 'Manage Equipment', icon: Cpu },
    { to: '/laboratories', label: 'Laboratories', icon: Building2 },
    { to: '/users', label: 'Users & Roles', icon: Users },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  ]
}

export default function DashboardLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const navItems = getNavItems(user?.role)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200">
      <div>
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white font-bold text-sm">
            LL
          </div>
          <div>
            <Link to="/dashboard" className="text-base font-semibold tracking-tight text-slate-900">
              LabLedger
            </Link>
            <p className="text-[11px] text-slate-500 leading-none">Campus Asset Ops</p>
          </div>
        </div>

        <nav className="space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-4">
        <div className="rounded-lg bg-slate-50 p-3">
          <p className="truncate text-sm font-medium text-slate-900">{user?.full_name}</p>
          <p className="truncate text-xs text-slate-500">{user?.email}</p>
          <div className="mt-2">
            <RoleBadge role={user?.role} />
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-600">
              {user?.department || 'Engineering Laboratory Operations'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <RoleBadge role={user?.role} />
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
