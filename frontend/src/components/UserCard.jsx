import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { UserPlus, UserCheck, Loader2 } from 'lucide-react'
import api from '../api'
import Avatar from './Avatar'

export default function UserCard({ user: initialUser }) {
  const [user, setUser] = useState(initialUser)
  const [loading, setLoading] = useState(false)

  const handleFollow = async () => {
    if (loading) return
    setLoading(true)
    try {
      const res = await api.post(`/users/${user.id}/follow`)
      setUser(prev => ({
        ...prev,
        is_following: res.data.following,
        follower_count: res.data.follower_count
      }))
    } catch (err) {
      console.error('Follow error:', err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-gray-900 rounded-2xl border border-gray-800/50 p-4 flex items-center gap-3">
      <Link to={`/profile/${user.username}`} className="flex-shrink-0">
        <Avatar user={user} size="md" />
      </Link>
      <div className="flex-1 min-w-0">
        <Link to={`/profile/${user.username}`} className="hover:opacity-80">
          <p className="text-sm font-semibold text-white truncate">{user.name}</p>
          <p className="text-xs text-gray-500 truncate">@{user.username}</p>
        </Link>
        <p className="text-xs text-gray-600 mt-0.5">
          {user.follower_count} {user.follower_count === 1 ? 'follower' : 'followers'}
        </p>
      </div>
      <button
        onClick={handleFollow}
        disabled={loading}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex-shrink-0 ${
          user.is_following
            ? 'bg-gray-800 text-gray-300 hover:bg-gray-700'
            : 'bg-purple-600 text-white hover:bg-purple-500'
        }`}
      >
        {loading ? (
          <Loader2 size={12} className="animate-spin" />
        ) : user.is_following ? (
          <><UserCheck size={12} /> Following</>
        ) : (
          <><UserPlus size={12} /> Follow</>
        )}
      </button>
    </div>
  )
}
