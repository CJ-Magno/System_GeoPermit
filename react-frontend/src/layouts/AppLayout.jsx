import { useState, useRef, useEffect } from 'react'
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { initials } from '../utils/formatters'
import {
  LayoutDashboard, Building2, FileText, Map, BarChart2, Users,
  Bell, ChevronDown, Menu, X, LogOut, User,
  AlertCircle, AlertTriangle, Info, ShieldAlert, CheckCheck,
} from 'lucide-react'
import { mockNotifications } from '../mocks/notifications'

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

const NOTIF_ICON = {
  warning: { bg: 'bg-amber-50', color: 'text-amber-500', Icon: AlertCircle },
  error: { bg: 'bg-red-50', color: 'text-red-500', Icon: AlertTriangle },
  hazard: { bg: 'bg-red-50', color: 'text-red-600', Icon: ShieldAlert },
  info: { bg: 'bg-blue-50', color: 'text-blue-500', Icon: Info },
}

function NotificationPanel({ readIds, setReadIds, onClose }) {
  const navigate = useNavigate()

  const persist = (next) => {
    try { localStorage.setItem('gp_notif_read', JSON.stringify([...next])) } catch {}
  }

  const markRead = (id) => {
    setReadIds(prev => { const next = new Set(prev).add(id); persist(next); return next })
  }

  const markAllRead = () => {
    const all = new Set(mockNotifications.map(n => n.id))
    setReadIds(all)
    persist(all)
  }

  const unread = mockNotifications.filter(n => !readIds.has(n.id)).length

  return (
    <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 z-50 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-gray-900">Notifications</span>
          {unread > 0 && (
            <span className="text-[10px] font-bold text-white bg-red-500 rounded-full px-1.5 py-0.5 leading-none">{unread}</span>
          )}
        </div>
        {unread > 0 && (
          <button onClick={markAllRead} className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors">
            <CheckCheck size={12} /> Mark all read
          </button>
        )}
      </div>

      <div className="max-h-[360px] overflow-y-auto divide-y divide-gray-50">
        {mockNotifications.map(notif => {
          const isRead = readIds.has(notif.id)
          const { bg, color, Icon } = NOTIF_ICON[notif.type] || NOTIF_ICON.info
          return (
            <button
              key={notif.id}
              onClick={() => { markRead(notif.id); navigate(notif.link); onClose() }}
              className={`w-full text-left flex gap-3 px-4 py-3.5 hover:bg-gray-50 transition-colors ${!isRead ? 'bg-blue-50/30' : ''}`}
            >
              <div className={`w-8 h-8 rounded-xl ${bg} ${color} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                <Icon size={15} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-gray-800 leading-snug">{notif.title}</div>
                <div className="text-xs text-gray-500 mt-0.5 leading-relaxed">{notif.message}</div>
                <div className="text-[10px] text-gray-400 mt-1 font-medium">{timeAgo(notif.created_at)}</div>
              </div>
              {!isRead && <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0 mt-2" />}
            </button>
          )
        })}
      </div>

      {mockNotifications.length === 0 && (
        <div className="py-10 text-center text-sm text-gray-400">No notifications</div>
      )}
    </div>
  )
}

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/buildings', label: 'Building Inventory', icon: Building2 },
  { to: '/permits', label: 'Permit Monitoring', icon: FileText },
  { to: '/map', label: 'Hazard Risk Map', icon: Map },
  { to: '/reports', label: 'Reports', icon: BarChart2 },
]

function Sidebar({ collapsed, onClose }) {
  const { user, logout, isAdmin } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <aside
      style={{ backgroundColor: '#14254A' }}
      className={`flex flex-col h-full ${collapsed ? 'w-16' : 'w-56'} transition-all duration-200`}
    >
      <div className="flex items-center gap-2 px-4 py-5 border-b border-white/10">
        <div className="w-8 h-8 rounded bg-blue-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">G</div>
        {!collapsed && (
          <div>
            <div className="text-white font-bold text-sm leading-tight">GeoPermit</div>
            <div className="text-blue-300 text-[9px] uppercase tracking-wider leading-tight">Building & Permit Monitoring</div>
          </div>
        )}
        {onClose && (
          <button onClick={onClose} className="ml-auto text-white/60 hover:text-white lg:hidden">
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="flex-1 py-3 space-y-0.5 px-2">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 ${
                isActive
                  ? 'bg-white/[0.13] text-white font-semibold'
                  : 'text-white/55 hover:bg-white/[0.07] hover:text-white/90'
              }`
            }
          >
            <Icon size={17} className="flex-shrink-0" />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
        {isAdmin && (
          <NavLink
            to="/users"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 ${
                isActive ? 'bg-white/[0.13] text-white font-semibold' : 'text-white/55 hover:bg-white/[0.07] hover:text-white/90'
              }`
            }
          >
            <Users size={17} className="flex-shrink-0" />
            {!collapsed && <span>User Management</span>}
          </NavLink>
        )}
      </nav>

      <div className="border-t border-white/10 p-3">
        {!collapsed && (
          <div className="text-blue-300 text-[9px] uppercase tracking-wider px-1 mb-3">
            Municipal Engineering Office<br />Bongabong, Oriental Mindoro
          </div>
        )}
        <div className="flex items-center gap-2 px-1">
          <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {initials(`${user?.first_name} ${user?.last_name}`)}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <div className="text-white text-xs font-medium truncate">{user?.first_name} {user?.last_name}</div>
              <div className="text-blue-300 text-[10px] truncate">{user?.role_name}</div>
              <div className="text-blue-400 text-[9px]">Authorized account</div>
            </div>
          )}
          <button onClick={handleLogout} className="text-white/50 hover:text-white ml-auto" title="Logout">
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  )
}

function PageHeader() {
  const { user, logout, isAdmin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef(null)

  const [readIds, setReadIds] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('gp_notif_read') || '[]')) } catch { return new Set() }
  })
  const unreadCount = mockNotifications.filter(n => !readIds.has(n.id)).length

  useEffect(() => {
    function handleClick(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const breadcrumb = () => {
    const parts = location.pathname.split('/').filter(Boolean)
    if (!parts.length) return 'Overview'
    return parts.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' / ')
  }

  const pageTitle = () => {
    const map = {
      '/': 'Overview',
      '/buildings': 'Building Inventory',
      '/permits': 'Permit Monitoring',
      '/map': 'Hazard Risk Map',
      '/reports': 'Reports',
      '/users': 'User Management',
      '/profile': 'My Profile',
    }
    return map[location.pathname] || breadcrumb()
  }

  const pageDesc = () => {
    const map = {
      '/': 'Summary of public buildings, permit records, and hazard exposure across Bongabong.',
      '/buildings': 'Public buildings owned or managed by the government, grouped by barangay.',
      '/permits': 'Building permit records on file. GeoPermit monitors records only; it does not issue permits.',
      '/map': 'Geospatial view of public buildings and natural hazard areas in Bongabong.',
      '/reports': 'Generate and download inventory, compliance, and hazard exposure reports.',
      '/users': 'Manage system user accounts and roles.',
      '/profile': 'Your account details and password.',
    }
    return map[location.pathname] || ''
  }

  return (
    <header className="bg-white border-b border-gray-100 px-6 py-3.5 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-[11px] text-gray-400 mb-0.5">
          <span>GeoPermit</span>
          <span>/</span>
          <span className="text-gray-500 font-medium">{pageTitle()}</span>
        </div>
        <h1 className="text-lg font-black text-gray-900 tracking-tight leading-tight">{pageTitle()}</h1>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => { setNotifOpen(o => !o); setMenuOpen(false) }}
            className="relative w-9 h-9 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 rounded-full text-white text-[9px] font-black flex items-center justify-center leading-none">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          {notifOpen && <NotificationPanel readIds={readIds} setReadIds={setReadIds} onClose={() => setNotifOpen(false)} />}
        </div>
        <div className="relative">
          <button
            onClick={() => { setMenuOpen(!menuOpen); setNotifOpen(false) }}
            className="flex items-center gap-2 pl-1 pr-2.5 py-1 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <div className="w-8 h-8 rounded-xl bg-[#14254A] flex items-center justify-center text-white text-xs font-bold">
              {initials(`${user?.first_name} ${user?.last_name}`)}
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-xs font-semibold text-gray-800 leading-tight">{user?.first_name} {user?.last_name}</div>
              <div className="text-[10px] text-gray-400 leading-tight">{user?.role_name}</div>
            </div>
            <ChevronDown size={13} className="text-gray-400" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-1.5 w-52 bg-white border border-gray-100 rounded-2xl shadow-xl z-50 py-1.5 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-gray-100 mb-1">
                <div className="text-xs font-semibold text-gray-800">{user?.first_name} {user?.last_name}</div>
                <div className="text-[10px] text-gray-400">{user?.role_name}</div>
              </div>
              <button
                onClick={() => { navigate('/profile'); setMenuOpen(false) }}
                className="flex items-center gap-2.5 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <User size={14} className="text-gray-400" /> Profile
              </button>
              <div className="border-t border-gray-100 my-1" />
              <button
                onClick={async () => { await logout(); navigate('/login') }}
                className="flex items-center gap-2.5 w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut size={14} /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-shrink-0">
        <Sidebar />
      </div>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-56 flex">
            <Sidebar onClose={() => setSidebarOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Mobile header bar */}
        <div className="flex items-center px-4 py-3 bg-white border-b border-gray-200 lg:hidden">
          <button onClick={() => setSidebarOpen(true)} className="p-2 text-gray-500 hover:text-gray-700">
            <Menu size={20} />
          </button>
          <span className="ml-2 font-bold text-[#14254A] text-sm">GeoPermit</span>
        </div>

        <PageHeader />

        <main className="flex-1 overflow-y-auto p-6 bg-[#F3F6FA]">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
