import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { socket } from '../socket'
import { useAuth } from './AuthContext'
import api from '../api'

const MessageContext = createContext(null)

export function MessageProvider({ children }) {
  const { user } = useAuth()
  const [unreadMsgCount, setUnreadMsgCount] = useState(0)

  const fetchUnreadCount = useCallback(async () => {
    if (!user) return
    try {
      const res = await api.get('/messages/unread/count')
      setUnreadMsgCount(res.data.count || 0)
    } catch (err) {
      // ignore
    }
  }, [user])

  useEffect(() => {
    fetchUnreadCount()
  }, [fetchUnreadCount])

  // Listen for new messages to update badge
  useEffect(() => {
    const handleNewMessage = (msg) => {
      if (msg.receiver_id === user?.id) {
        setUnreadMsgCount(prev => prev + 1)
      }
    }
    socket.on('new-message', handleNewMessage)
    return () => socket.off('new-message', handleNewMessage)
  }, [user])

  const clearUnread = useCallback(() => {
    setUnreadMsgCount(0)
  }, [])

  const decrementUnread = useCallback((count) => {
    setUnreadMsgCount(prev => Math.max(0, prev - count))
  }, [])

  return (
    <MessageContext.Provider value={{ unreadMsgCount, fetchUnreadCount, clearUnread, decrementUnread }}>
      {children}
    </MessageContext.Provider>
  )
}

export function useMessages() {
  const ctx = useContext(MessageContext)
  if (!ctx) throw new Error('useMessages must be used within MessageProvider')
  return ctx
}
