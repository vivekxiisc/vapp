import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, MessageCircle, Trash2, Send } from 'lucide-react'
import api from '../api'
import { useAuth } from '../contexts/AuthContext'
import Avatar from './Avatar'

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  return new Date(dateStr).toLocaleDateString()
}

export default function PostCard({ post, onDelete }) {
  const { user } = useAuth()
  const [liked, setLiked] = useState(post.is_liked)
  const [likeCount, setLikeCount] = useState(post.like_count)
  const [showComments, setShowComments] = useState(false)
  const [comments, setComments] = useState([])
  const [commentText, setCommentText] = useState('')
  const [loadingComments, setLoadingComments] = useState(false)
  const [submittingComment, setSubmittingComment] = useState(false)
  const [liking, setLiking] = useState(false)

  const handleLike = async () => {
    if (liking) return
    setLiking(true)
    // Optimistic update
    setLiked(prev => !prev)
    setLikeCount(prev => liked ? prev - 1 : prev + 1)
    try {
      const res = await api.post(`/posts/${post.id}/like`)
      setLiked(res.data.liked)
      setLikeCount(res.data.like_count)
    } catch (err) {
      // Revert
      setLiked(prev => !prev)
      setLikeCount(prev => liked ? prev + 1 : prev - 1)
    } finally {
      setLiking(false)
    }
  }

  const handleToggleComments = async () => {
    if (!showComments && comments.length === 0) {
      setLoadingComments(true)
      try {
        const res = await api.get(`/posts/${post.id}/comments`)
        setComments(res.data)
      } catch (err) {
        console.error('Failed to load comments:', err)
      } finally {
        setLoadingComments(false)
      }
    }
    setShowComments(prev => !prev)
  }

  const handleComment = async (e) => {
    e.preventDefault()
    if (!commentText.trim() || submittingComment) return
    setSubmittingComment(true)
    try {
      const res = await api.post(`/posts/${post.id}/comments`, { content: commentText.trim() })
      setComments(prev => [...prev, res.data])
      setCommentText('')
    } catch (err) {
      console.error('Failed to post comment:', err)
    } finally {
      setSubmittingComment(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Delete this post?')) return
    try {
      await api.delete(`/posts/${post.id}`)
      onDelete?.(post.id)
    } catch (err) {
      console.error('Failed to delete post:', err)
    }
  }

  const isOwner = user?.id === post.user_id

  return (
    <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-800/50">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <Link to={`/profile/${post.username}`} className="flex items-center gap-3 hover:opacity-80">
          <Avatar user={{ name: post.name, username: post.username, avatar: post.avatar }} size="sm" />
          <div>
            <p className="text-sm font-semibold text-white leading-tight">{post.name}</p>
            <p className="text-xs text-gray-500">@{post.username} · {timeAgo(post.created_at)}</p>
          </div>
        </Link>
        {isOwner && (
          <button
            onClick={handleDelete}
            className="p-2 text-gray-600 hover:text-red-400 hover:bg-red-400/10 rounded-lg"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {/* Image */}
      <div className="relative bg-gray-950">
        <img
          src={post.image_url}
          alt={post.caption || 'Post'}
          className="w-full object-cover max-h-[600px]"
          loading="lazy"
        />
      </div>

      {/* Actions */}
      <div className="px-4 py-3">
        <div className="flex items-center gap-4 mb-3">
          <button
            onClick={handleLike}
            className={`flex items-center gap-1.5 text-sm font-medium transition-colors ${
              liked ? 'text-red-400' : 'text-gray-400 hover:text-red-400'
            }`}
          >
            <Heart
              size={20}
              className={liked ? 'fill-red-400' : ''}
            />
            <span>{likeCount}</span>
          </button>
          <button
            onClick={handleToggleComments}
            className="flex items-center gap-1.5 text-sm font-medium text-gray-400 hover:text-blue-400 transition-colors"
          >
            <MessageCircle size={20} />
            <span>{post.comment_count}</span>
          </button>
        </div>

        {/* Caption */}
        {post.caption && (
          <p className="text-sm text-gray-200 mb-2">
            <span className="font-semibold text-white mr-1">{post.username}</span>
            {post.caption}
          </p>
        )}

        {/* Comments section */}
        {showComments && (
          <div className="mt-3 border-t border-gray-800 pt-3">
            {loadingComments ? (
              <div className="flex justify-center py-4">
                <div className="w-5 h-5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <div className="space-y-2 mb-3 max-h-48 overflow-y-auto">
                {comments.length === 0 ? (
                  <p className="text-xs text-gray-600 text-center py-2">No comments yet</p>
                ) : (
                  comments.map(comment => (
                    <div key={comment.id} className="flex items-start gap-2">
                      <Avatar user={{ name: comment.name, username: comment.username, avatar: comment.avatar }} size="xs" />
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-semibold text-white mr-1">{comment.username}</span>
                        <span className="text-xs text-gray-300">{comment.content}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Add comment */}
            <form onSubmit={handleComment} className="flex items-center gap-2">
              <Avatar user={user} size="xs" />
              <input
                type="text"
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 bg-gray-800 text-sm text-white placeholder-gray-600 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-purple-500"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || submittingComment}
                className="p-2 text-purple-400 hover:text-purple-300 disabled:opacity-40"
              >
                <Send size={16} />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
