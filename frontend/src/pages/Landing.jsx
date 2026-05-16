import React from 'react'
import { Link } from 'react-router-dom'
import { Camera, Heart, Users, Zap, ArrowRight } from 'lucide-react'

export default function Landing() {
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-40 bg-gray-950/80 backdrop-blur-md border-b border-gray-800/50">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-gradient-to-br from-purple-500 to-purple-700 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-xs">V</span>
            </div>
            <span className="font-bold text-white text-lg tracking-tight">V APP</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/sign-in"
              className="px-4 py-2 text-sm text-gray-300 hover:text-white transition-colors"
            >
              Log In
            </Link>
            <Link
              to="/sign-up"
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-xl transition-colors"
            >
              Sign Up
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-24 px-6 text-center relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-purple-500/10 border border-purple-500/20 rounded-full px-4 py-1.5 text-sm text-purple-300 mb-6">
            <Zap size={14} />
            Visual storytelling, reimagined
          </div>

          <h1 className="text-5xl sm:text-6xl font-bold text-white leading-tight mb-6">
            Visual storytelling
            <br />
            <span className="bg-gradient-to-r from-purple-400 to-purple-600 bg-clip-text text-transparent">
              for creatives.
            </span>
          </h1>

          <p className="text-lg text-gray-400 mb-10 max-w-xl mx-auto leading-relaxed">
            Share your world through stunning visuals. Connect with artists, photographers, and creators who inspire you.
          </p>

          <div className="flex items-center justify-center gap-4">
            <Link
              to="/sign-up"
              className="flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-xl transition-colors text-sm"
            >
              Join V APP
              <ArrowRight size={16} />
            </Link>
            <Link
              to="/sign-in"
              className="px-6 py-3 bg-gray-800 hover:bg-gray-700 text-white font-medium rounded-xl transition-colors text-sm"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>

      {/* Mock feed preview */}
      <section className="pb-24 px-6">
        <div className="max-w-sm mx-auto">
          <div className="bg-gray-900 rounded-3xl border border-gray-800 overflow-hidden shadow-2xl">
            {/* Mock post 1 */}
            <div className="p-4 flex items-center gap-3 border-b border-gray-800">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500" />
              <div>
                <p className="text-sm font-semibold text-white">Alex Rivera</p>
                <p className="text-xs text-gray-500">@alexrivera</p>
              </div>
            </div>
            <div className="h-56 bg-gradient-to-br from-purple-900/40 via-gray-900 to-blue-900/40 flex items-center justify-center">
              <Camera size={40} className="text-gray-700" />
            </div>
            <div className="p-4">
              <div className="flex items-center gap-4 mb-2">
                <div className="flex items-center gap-1.5 text-red-400 text-sm">
                  <Heart size={16} className="fill-red-400" />
                  <span>248</span>
                </div>
              </div>
              <p className="text-sm text-gray-300">
                <span className="font-semibold text-white">alexrivera</span> Golden hour never disappoints ✨
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="pb-24 px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-white mb-12">
            Everything you need to share your story
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              {
                icon: Camera,
                title: 'Share Visuals',
                desc: 'Upload stunning photos with captions. Your feed, your story.'
              },
              {
                icon: Users,
                title: 'Build Community',
                desc: 'Follow creators you love. Get notified when they post.'
              },
              {
                icon: Zap,
                title: 'Real-time Calls',
                desc: 'Video call your connections directly from their profile.'
              }
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
                <div className="w-10 h-10 bg-purple-500/10 rounded-xl flex items-center justify-center mb-4">
                  <Icon size={20} className="text-purple-400" />
                </div>
                <h3 className="font-semibold text-white mb-2">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="pb-24 px-6 text-center">
        <div className="max-w-xl mx-auto bg-gradient-to-br from-purple-900/30 to-gray-900 border border-purple-500/20 rounded-3xl p-10">
          <h2 className="text-3xl font-bold text-white mb-3">Ready to create?</h2>
          <p className="text-gray-400 mb-6">Join thousands of creatives sharing their world on V APP.</p>
          <Link
            to="/sign-up"
            className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-xl transition-colors"
          >
            Get started for free
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-800 py-6 px-6 text-center">
        <p className="text-sm text-gray-600">© 2024 V APP. Visual storytelling for creatives.</p>
      </footer>
    </div>
  )
}
