import { createContext, useContext, useState, useEffect } from 'react'
import { authService } from '../services/auth'
import queryClient from '../api/queryClient'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('geopermit_user')
      return saved ? JSON.parse(saved) : null
    } catch { return null }
  })
  const [loading, setLoading] = useState(false)

  const login = async (email, password) => {
    setLoading(true)
    try {
      const data = await authService.login(email, password)
      localStorage.setItem('geopermit_token', data.token)
      localStorage.setItem('geopermit_user', JSON.stringify(data.user))
      setUser(data.user)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try { await authService.logout() } catch { /* ignore */ }
    localStorage.removeItem('geopermit_token')
    localStorage.removeItem('geopermit_user')
    queryClient.clear()
    setUser(null)
  }

  const loginWithData = (data) => {
    localStorage.setItem('geopermit_token', data.token)
    localStorage.setItem('geopermit_user', JSON.stringify(data.user))
    setUser(data.user)
  }

  const refreshUser = (updatedUser) => {
    const merged = { ...user, ...updatedUser }
    localStorage.setItem('geopermit_user', JSON.stringify(merged))
    setUser(merged)
  }

  const roleName = user?.role?.role_name ?? user?.role_name
  const isAdmin = roleName === 'System Administrator'
  const isPersonnel = roleName === 'MEO Personnel'
  const isManagement = roleName === 'MEO Management'
  const canEdit = isAdmin || isManagement
  const canAddBuilding = isAdmin

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithData, logout, refreshUser, isAdmin, isPersonnel, isManagement, canEdit, canAddBuilding }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}
