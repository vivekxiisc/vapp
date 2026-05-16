import React, { createContext, useContext, useState, useEffect } from 'react'
import api from '../api'
import { socket } from '../socket'
import { useAuth } from './AuthContext'

const NotificationContext = createContext(null)

export function NotificationProvider({ children }) {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)

  const fetchNotifications = async () => {
    if (!user) return
    try {
      const res = await api.get('/notifications')
      setNotifications(res.data)
      setUnreadCount(res.data.filter(n => !n.read).length)
    } catch (err) {
      console.error('Failed to fetch notifications:', err)
    }
  }

  const markRead = async () => {
    if (!user || unreadCount === 0) return
    try {
      await api.put('/notifications/read')
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
      setUnreadCount(0)
    } catch (err) {
      console.error('Failed to mark notifications as read:', err)
    }
  }

  useEffect(() => {
    if (user) {
      fetchNotifications()
    } else {
      setNotifications([])
      setUnreadCount(0)
    }
  }, [user])

  useEffect(() => {
    const handleNotification = (notification) => {
      setNotifications(prev => [notification, ...prev])
      setUnreadCount(prev => prev + 1)
    }

    socket.on('notification', handleNotification)
    return () => socket.off('notification', handleNotification)
  }, [])

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, fetchNotifications, markRead }}>
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider')
  return ctx
}
