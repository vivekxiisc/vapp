import React, { useEffect, useRef } from 'react'
import { Heart, MessageCircle, UserPlus, X } from 'lucide-react'
import { useNotifications } from '../contexts/NotificationContext'
import Avatar from './Avatar'

function timeAgo(dateStr) {
  // SQLite stores UTC without 'Z', so we append it to parse correctly
  const normalized = dateStr && !dateStr.endsWith('Z') ? dateStr + 'Z' : dateStr
  const diff = Date.now() - new Date(normalized).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

const typeConfig = {
  like: { icon: Heart, color: 'text-red-400', bg: 'bg-red-400/10', label: 'liked your post' },
  comment: { icon: MessageCircle, color: 'text-blue-400', bg: 'bg-blue-400/10', label: 'commented on your post' },
  follow: { icon: UserPlus, color: 'text-purple-400', bg: 'bg-purple-400/10', label: 'started following you' },
}

export default function NotificationPanel({ onClose }) {
  const { notifications, markRead } = useNotifications()
  const panelRef = useRef(null)

  useEffect(() => {
    markRead()
  }, [])

  useEffect(() => {
    function handleClickOutside(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [onClose])

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-12 w-80 bg-gray-900 border border-gray-800 rounded-xl shadow-2xl z-50 overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
        <h3 className="font-semibold text-white">Notifications</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-gray-800">
          <X size={16} />
        </button>
      </div>

      <div className="max-h-96 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="py-10 text-center text-gray-500 text-sm">
            No notifications yet
          </div>
        ) : (
          notifications.map(notif => {
            const config = typeConfig[notif.type] || typeConfig.like
            const Icon = config.icon
            return (
              <div
                key={notif.id}
                className={`flex items-start gap-3 px-4 py-3 hover:bg-gray-800/50 ${!notif.read ? 'bg-purple-500/5' : ''}`}
              >
                <div className="relative flex-shrink-0">
                  <Avatar user={notif.from_user} size="sm" />
                  <div className={`absolute -bottom-1 -right-1 w-4 h-4 ${config.bg} rounded-full flex items-center justify-center`}>
                    <Icon size={9} className={config.color} />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-200">
                    <span className="font-semibold text-white">{notif.from_user?.name}</span>
                    {' '}{config.label}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">{timeAgo(notif.created_at)}</p>
                </div>
                {!notif.read && (
                  <div className="w-2 h-2 bg-purple-500 rounded-full flex-shrink-0 mt-1.5" />
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
