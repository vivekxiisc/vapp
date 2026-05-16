import React, { useState, useRef } from 'react'
import { ImagePlus, X, Loader2 } from 'lucide-react'
import api from '../api'
import { useAuth } from '../contexts/AuthContext'
import Avatar from './Avatar'

export default function CreatePost({ onPostCreated }) {
  const { user } = useAuth()
  const [caption, setCaption] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const fileInputRef = useRef(null)

  const handleImageChange = (e) => {
    const file = e.target.files[0]
    if (!file) return
    setImageFile(file)
    const reader = new FileReader()
    reader.onload = (ev) => setImagePreview(ev.target.result)
    reader.readAsDataURL(file)
    setError('')
  }

  const handleRemoveImage = () => {
    setImageFile(null)
    setImagePreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!imageFile) {
      setError('Please select an image')
      return
    }
    setLoading(true)
    setError('')

    const formData = new FormData()
    formData.append('image', imageFile)
    formData.append('caption', caption)

    try {
      const res = await api.post('/posts', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setCaption('')
      setImageFile(null)
      setImagePreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      onPostCreated?.(res.data)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create post')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-gray-900 rounded-2xl border border-gray-800/50 p-4">
      <div className="flex items-start gap-3">
        <Avatar user={user} size="sm" />
        <div className="flex-1">
          {imagePreview ? (
            <div className="relative mb-3 rounded-xl overflow-hidden">
              <img src={imagePreview} alt="Preview" className="w-full max-h-64 object-cover" />
              <button
                onClick={handleRemoveImage}
                className="absolute top-2 right-2 w-7 h-7 bg-gray-950/80 text-white rounded-full flex items-center justify-center hover:bg-gray-950"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full mb-3 h-32 border-2 border-dashed border-gray-700 rounded-xl flex flex-col items-center justify-center gap-2 text-gray-500 hover:border-purple-500/50 hover:text-purple-400 transition-colors"
            >
              <ImagePlus size={24} />
              <span className="text-sm">Click to add a photo</span>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            className="hidden"
          />

          <textarea
            value={caption}
            onChange={e => setCaption(e.target.value)}
            placeholder="Write a caption..."
            rows={2}
            className="w-full bg-gray-800 text-sm text-white placeholder-gray-600 rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-purple-500 resize-none mb-3"
          />

          {error && <p className="text-red-400 text-xs mb-2">{error}</p>}

          <div className="flex items-center justify-between">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 text-sm text-gray-400 hover:text-purple-400"
            >
              <ImagePlus size={16} />
              {imageFile ? 'Change photo' : 'Add photo'}
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading || !imageFile}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-xl transition-colors"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {loading ? 'Posting...' : 'Post'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
