import React, { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { UserPlus, UserCheck, Video, Loader2, Grid, Edit2, Check, X, MessageCircle, Camera } from 'lucide-react'
import api from '../api'
import { useAuth } from '../contexts/AuthContext'
import { useCall } from '../contexts/CallContext'
import Navbar from '../components/Navbar'
import PostCard from '../components/PostCard'
import Avatar from '../components/Avatar'

function timeAgo(dateStr) {
  if (!dateStr) return ''
  const normalized = dateStr.endsWith('Z') ? dateStr : dateStr + 'Z'
  const diff = Date.now() - new Date(normalized).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

export default function Profile() {
  const { username } = useParams()
  const { user: currentUser, updateUser } = useAuth()
  const { startCall } = useCall()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [followLoading, setFollowLoading] = useState(false)
  const [viewMode, setViewMode] = useState('grid') // grid | list
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({ name: '', bio: '' })
  const [editLoading, setEditLoading] = useState(false)

  const isOwnProfile = currentUser?.username === username

  const fetchProfile = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(`/users/${username}`)
      setProfile(res.data)
      setEditForm({ name: res.data.name, bio: res.data.bio || '' })
    } catch (err) {
      setError(err.response?.status === 404 ? 'User not found' : 'Failed to load profile')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProfile()
  }, [username])

  const handleFollow = async () => {
    if (followLoading || !profile) return
    setFollowLoading(true)
    try {
      const res = await api.post(`/users/${profile.id}/follow`)
      setProfile(prev => ({
        ...prev,
        is_following: res.data.following,
        follower_count: res.data.follower_count
      }))
    } catch (err) {
      console.error('Follow error:', err)
    } finally {
      setFollowLoading(false)
    }
  }

  const handleCall = () => {
    if (profile) {
      startCall(profile.id, profile.name)
    }
  }

  const handleEditSave = async () => {
    setEditLoading(true)
    try {
      const res = await api.put('/users/me', editForm)
      setProfile(prev => ({ ...prev, ...res.data }))
      updateUser({ ...currentUser, ...res.data })
      setEditing(false)
    } catch (err) {
      console.error('Update error:', err)
    } finally {
      setEditLoading(false)
    }
  }

  const handlePostDeleted = (postId) => {
    setProfile(prev => ({
      ...prev,
      posts: prev.posts.filter(p => p.id !== postId),
      post_count: prev.post_count - 1
    }))
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950">
        <Navbar />
        <div className="flex justify-center pt-32">
          <Loader2 size={28} className="animate-spin text-purple-500" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-950">
        <Navbar />
        <div className="text-center pt-32">
          <p className="text-gray-400">{error}</p>
          <Link to="/feed" className="text-purple-400 text-sm mt-3 inline-block hover:underline">
            Back to feed
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <Navbar />
      <div className="max-w-2xl mx-auto px-4 pt-20 pb-12">
        {/* Profile header */}
        <div className="bg-gray-900 rounded-2xl border border-gray-800/50 p-6 mb-6">
          <div className="flex items-start gap-5">
            {isOwnProfile ? (
              <div className="relative group cursor-pointer flex-shrink-0" onClick={() => document.getElementById('avatar-input').click()}>
                <Avatar user={profile} size="2xl" />
                <div className="absolute inset-0 bg-black/50 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <Camera size={24} className="text-white" />
                </div>
                <input
                  id="avatar-input"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files[0]
                    if (!file) return
                    const formData = new FormData()
                    formData.append('avatar', file)
                    try {
                      const res = await api.post('/users/avatar', formData, {
                        headers: { 'Content-Type': 'multipart/form-data' }
                      })
                      setProfile(prev => ({ ...prev, avatar: res.data.avatar }))
                      updateUser({ ...currentUser, avatar: res.data.avatar })
                    } catch (err) {
                      console.error('Avatar upload failed:', err)
                    }
                  }}
                />
              </div>
            ) : (
              <Avatar user={profile} size="2xl" online={!!profile.is_online} />
            )}

            <div className="flex-1 min-w-0">
              {editing ? (
                <div className="space-y-2 mb-3">
                  <input
                    type="text"
                    value={editForm.name}
                    onChange={e => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:border-purple-500"
                    placeholder="Your name"
                  />
                  <textarea
                    value={editForm.bio}
                    onChange={e => setEditForm(prev => ({ ...prev, bio: e.target.value }))}
                    className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2 text-sm outline-none focus:border-purple-500 resize-none"
                    placeholder="Write a bio..."
                    rows={2}
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleEditSave}
                      disabled={editLoading}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium rounded-lg"
                    >
                      {editLoading ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                      Save
                    </button>
                    <button
                      onClick={() => setEditing(false)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-medium rounded-lg"
                    >
                      <X size={12} />
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 mb-0.5">
                    <h1 className="text-xl font-bold text-white">{profile.name}</h1>
                    {isOwnProfile && (
                      <button
                        onClick={() => setEditing(true)}
                        className="p-1 text-gray-500 hover:text-gray-300 hover:bg-gray-800 rounded-lg"
                      >
                        <Edit2 size={14} />
                      </button>
                    )}
                  </div>
                  <p className="text-gray-500 text-sm mb-2">@{profile.username}</p>
                  {!isOwnProfile && (
                    <p className="text-xs mt-0.5 mb-2">
                      {profile.is_online
                        ? <span className="text-green-400">● Online</span>
                        : profile.last_seen
                          ? <span className="text-gray-500">Last seen {timeAgo(profile.last_seen)}</span>
                          : null
                      }
                    </p>
                  )}
                  {profile.bio && (
                    <p className="text-gray-300 text-sm mb-3 leading-relaxed">{profile.bio}</p>
                  )}
                </>
              )}

              {/* Stats */}
              <div className="flex items-center gap-5 text-sm">
                <div className="text-center">
                  <p className="font-bold text-white">{profile.post_count}</p>
                  <p className="text-gray-500 text-xs">posts</p>
                </div>
                <div className="text-center">
                  <p className="font-bold text-white">{profile.follower_count}</p>
                  <p className="text-gray-500 text-xs">followers</p>
                </div>
                <div className="text-center">
                  <p className="font-bold text-white">{profile.following_count}</p>
                  <p className="text-gray-500 text-xs">following</p>
                </div>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          {!isOwnProfile && (
            <div className="flex items-center gap-3 mt-5 pt-5 border-t border-gray-800">
              <button
                onClick={handleFollow}
                disabled={followLoading}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  profile.is_following
                    ? 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    : 'bg-purple-600 text-white hover:bg-purple-500'
                }`}
              >
                {followLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : profile.is_following ? (
                  <><UserCheck size={16} /> Following</>
                ) : (
                  <><UserPlus size={16} /> Follow</>
                )}
              </button>
              <button
                onClick={() => navigate(`/messages/${profile.id}`)}
                className="flex items-center gap-2 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl text-sm font-medium transition-colors"
              >
                <MessageCircle size={16} />
                Message
              </button>
              <button
                onClick={handleCall}
                className="flex items-center gap-2 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl text-sm font-medium transition-colors"
              >
                <Video size={16} />
                Call
              </button>
            </div>
          )}
        </div>

        {/* Posts */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-white">
              {isOwnProfile ? 'Your posts' : 'Posts'}
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg ${viewMode === 'grid' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-300'}`}
              >
                <Grid size={16} />
              </button>
            </div>
          </div>

          {profile.posts?.length === 0 ? (
            <div className="text-center py-16 bg-gray-900 rounded-2xl border border-gray-800/50">
              <p className="text-gray-500 text-sm">No posts yet</p>
            </div>
          ) : (
            <div className="space-y-6">
              {profile.posts?.map(post => (
                <PostCard
                  key={post.id}
                  post={post}
                  onDelete={isOwnProfile ? handlePostDeleted : undefined}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
