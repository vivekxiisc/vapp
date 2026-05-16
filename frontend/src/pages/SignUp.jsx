import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2, Eye, EyeOff } from 'lucide-react'
import api from '../api'
import { useAuth } from '../contexts/AuthContext'

export default function SignUp() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name || !form.username || !form.email || !form.password) {
      setError('Please fill in all fields')
      return
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    if (!/^[a-zA-Z0-9_]+$/.test(form.username)) {
      setError('Username can only contain letters, numbers, and underscores')
      return
    }
    setLoading(true)
    try {
      const res = await api.post('/auth/register', form)
      login(res.data.token, res.data.user)
      navigate('/feed')
    } catch (err) {
      setError(err.response?.data?.error || 'Sign up failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4 py-12 overflow-hidden relative">
      {/* Animated background orbs */}
      <div
        style={{ animation: 'float 6s ease-in-out infinite' }}
        className="absolute top-20 left-20 w-64 h-64 bg-purple-600/10 rounded-full blur-3xl pointer-events-none"
      />
      <div
        style={{ animation: 'float 8s ease-in-out infinite reverse' }}
        className="absolute bottom-20 right-20 w-96 h-96 bg-purple-800/10 rounded-full blur-3xl pointer-events-none"
      />
      <div
        style={{ animation: 'float 7s ease-in-out infinite' }}
        className="absolute top-1/2 left-10 w-32 h-32 bg-violet-500/10 rounded-full blur-2xl pointer-events-none"
      />
      <div
        style={{ animation: 'float 5s ease-in-out infinite reverse' }}
        className="absolute top-1/4 right-16 w-48 h-48 bg-purple-500/8 rounded-full blur-2xl pointer-events-none"
      />

      {/* Card with animation */}
      <div style={{ animation: 'fadeSlideUp 0.6s ease-out' }} className="w-full max-w-sm relative z-10">
        {/* Glowing border effect */}
        <div
          style={{ animation: 'pulse-glow 3s ease-in-out infinite' }}
          className="absolute inset-0 rounded-2xl bg-gradient-to-r from-purple-600/20 to-violet-600/20 blur-sm"
        />
        <div className="relative bg-gray-900/90 backdrop-blur-xl border border-purple-500/20 rounded-2xl p-8">
          {/* Logo */}
          <div className="text-center mb-8">
            <Link to="/" className="inline-flex items-center gap-2 mb-6">
              <div
                style={{ animation: 'logoBounce 2s ease-in-out infinite' }}
                className="w-9 h-9 bg-gradient-to-br from-purple-500 to-purple-700 rounded-xl flex items-center justify-center"
              >
                <span className="text-white font-bold text-sm">V</span>
              </div>
              <span className="font-bold text-white text-2xl tracking-tight">V APP</span>
            </Link>
            <h1 className="text-2xl font-bold text-white">Create your account</h1>
            <p className="text-gray-500 text-sm mt-1">Join the creative community</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Full name</label>
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Alex Rivera"
                autoComplete="name"
                className="w-full bg-gray-800/80 border border-gray-700 text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all duration-200 focus:bg-gray-800"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Username</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-600 text-sm">@</span>
                <input
                  type="text"
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  placeholder="alexrivera"
                  autoComplete="username"
                  className="w-full bg-gray-800/80 border border-gray-700 text-white placeholder-gray-600 rounded-xl pl-8 pr-4 py-3 text-sm outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all duration-200 focus:bg-gray-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Email</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full bg-gray-800/80 border border-gray-700 text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all duration-200 focus:bg-gray-800"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Min. 6 characters"
                  autoComplete="new-password"
                  className="w-full bg-gray-800/80 border border-gray-700 text-white placeholder-gray-600 rounded-xl px-4 py-3 pr-11 text-sm outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all duration-200 focus:bg-gray-800"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-sm shimmer-btn transition-all duration-200 hover:shadow-lg hover:shadow-purple-500/25"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            Already have an account?{' '}
            <Link to="/sign-in" className="text-purple-400 hover:text-purple-300 font-medium">
              Sign in
            </Link>
          </p>

          {/* Creator credit */}
          <p className="text-center text-xs text-gray-700 mt-8">
            Created by <span className="text-gray-500 font-medium">Vivek Kumar</span>
          </p>
        </div>
      </div>
    </div>
  )
}
