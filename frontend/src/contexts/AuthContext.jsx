import React, { createContext, useContext, useState, useEffect } from 'react'
import api from '../api'
import { socket } from '../socket'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const storedToken = localStorage.getItem('pixora_token')
    if (storedToken) {
      setToken(storedToken)
      // Restore session
      api.get('/users/me')
        .then(res => {
          setUser(res.data)
          // Connect socket and register user
          socket.connect()
          socket.emit('join', res.data.id)
        })
        .catch(() => {
          localStorage.removeItem('pixora_token')
          localStorage.removeItem('pixora_user')
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const login = (newToken, newUser) => {
    localStorage.setItem('pixora_token', newToken)
    localStorage.setItem('pixora_user', JSON.stringify(newUser))
    setToken(newToken)
    setUser(newUser)
    // Connect socket
    socket.connect()
    socket.emit('join', newUser.id)
  }

  const logout = () => {
    localStorage.removeItem('pixora_token')
    localStorage.removeItem('pixora_user')
    setToken(null)
    setUser(null)
    socket.disconnect()
  }

  const updateUser = (updatedUser) => {
    setUser(updatedUser)
    localStorage.setItem('pixora_user', JSON.stringify(updatedUser))
  }

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
