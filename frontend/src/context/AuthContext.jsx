import { createContext, useCallback, useEffect, useState } from 'react'
import { authService } from '../services/api'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('labledger_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('labledger_token')
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const profile = await authService.me()
      setUser(profile)
      localStorage.setItem('labledger_user', JSON.stringify(profile))
    } catch {
      localStorage.removeItem('labledger_token')
      localStorage.removeItem('labledger_user')
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshProfile()
  }, [refreshProfile])

  const login = async (email, password) => {
    const data = await authService.login({ email, password })
    localStorage.setItem('labledger_token', data.access_token)
    localStorage.setItem('labledger_user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  const register = async (payload) => {
    const data = await authService.register(payload)
    localStorage.setItem('labledger_token', data.access_token)
    localStorage.setItem('labledger_user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  const logout = () => {
    localStorage.removeItem('labledger_token')
    localStorage.removeItem('labledger_user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}
