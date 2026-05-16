import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Send, ArrowLeft, MessageCircle, Loader2, Search, Video, Phone, Paperclip, X, FileText } from 'lucide-react'
import api from '../api'
import { socket } from '../socket'
import { useAuth } from '../contexts/AuthContext'
import { useCall } from '../contexts/CallContext'
import Navbar from '../components/Navbar'
import Avatar from '../components/Avatar'

export default function Messages() {
  const { userId } = useParams()
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const { startCall } = useCall()

  const [conversations, setConversations] = useState([])
  const [messages, setMessages] = useState([])
  const [otherUser, setOtherUser] = useState(null)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingConvs, setLoadingConvs] = useState(true)
  const [loadingMsgs, setLoadingMsgs] = useState(false)
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null) // { file, preview, type }
  const [uploadingFile, setUploadingFile] = useState(false)

  const bottomRef = useRef(null)
  const inputRef = useRef(null)
  const fileInputRef = useRef(null)
  const currentUserIdRef = useRef(userId)

  useEffect(() => { currentUserIdRef.current = userId }, [userId])

  const fetchConversations = useCallback(async () => {
    try {
      const res = await api.get('/messages/conversations')
      setConversations(res.data)
    } catch (err) {
      console.error('Failed to load conversations:', err)
    } finally {
      setLoadingConvs(false)
    }
  }, [])

  useEffect(() => { fetchConversations() }, [fetchConversations])

  // Fetch messages when userId changes
  useEffect(() => {
    if (!userId) { setOtherUser(null); setMessages([]); return }
    setOtherUser(null)
    setMessages([])
    setLoadingMsgs(true)
    api.get(`/messages/${userId}`)
      .then(res => {
        setMessages(res.data.messages || [])
        setOtherUser(res.data.otherUser || null)
        setConversations(prev => prev.map(c => c.partner_id === userId ? { ...c, unread_count: 0 } : c))
      })
      .catch(err => console.error('Failed to load messages:', err))
      .finally(() => setLoadingMsgs(false))
  }, [userId])

  // Scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Real-time — only add messages from OTHER user (own messages added via API response)
  useEffect(() => {
    const handleNewMessage = (msg) => {
      const convId = currentUserIdRef.current
      // Only add if message is FROM the other person (not self)
      const isFromOther = msg.sender_id !== currentUser?.id &&
        (msg.sender_id === convId || msg.receiver_id === convId)

      if (isFromOther) {
        setMessages(prev => {
          if (prev.find(m => m.id === msg.id)) return prev
          return [...prev, msg]
        })
      }
      fetchConversations()
    }
    socket.on('new-message', handleNewMessage)
    return () => socket.off('new-message', handleNewMessage)
  }, [currentUser, fetchConversations])

  // Search users
  useEffect(() => {
    if (!search.trim()) { setSearchResults([]); return }
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await api.get('/users')
        const filtered = res.data.filter(u =>
          u.id !== currentUser?.id &&
          (u.name.toLowerCase().includes(search.toLowerCase()) ||
           u.username.toLowerCase().includes(search.toLowerCase()))
        )
        setSearchResults(filtered.slice(0, 6))
      } catch (err) { console.error(err) }
      finally { setSearching(false) }
    }, 300)
    return () => clearTimeout(timer)
  }, [search, currentUser])

  // File select
  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const isImage = file.type.startsWith('image/')
    const preview = isImage ? URL.createObjectURL(file) : null
    setSelectedFile({ file, preview, type: isImage ? 'image' : 'file', name: file.name })
    e.target.value = ''
  }

  const removeFile = () => {
    if (selectedFile?.preview) URL.revokeObjectURL(selectedFile.preview)
    setSelectedFile(null)
  }

  const sendMessage = async (e) => {
    e.preventDefault()
    if ((!input.trim() && !selectedFile) || !userId || sending) return
    setSending(true)

    const content = input.trim()
    setInput('')

    try {
      let fileData = {}
      if (selectedFile) {
        setUploadingFile(true)
        const formData = new FormData()
        formData.append('file', selectedFile.file)
        const uploadRes = await api.post('/messages/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })
        fileData = uploadRes.data
        setUploadingFile(false)
        removeFile()
      }

      const res = await api.post(`/messages/${userId}`, {
        content,
        ...fileData
      })
      // Add message directly from API response (don't wait for socket)
      setMessages(prev => {
        if (prev.find(m => m.id === res.data.id)) return prev
        return [...prev, res.data]
      })
      fetchConversations()
    } catch (err) {
      console.error('Send failed:', err.response?.data || err.message)
      setInput(content) // restore on error
    } finally {
      setSending(false)
      setUploadingFile(false)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }

  const handleCall = (videoCall = true) => {
    if (otherUser) startCall(otherUser.id, otherUser.name, videoCall)
  }

  const formatTime = (dateStr) => {
    if (!dateStr) return ''
    const normalized = dateStr.endsWith('Z') ? dateStr : dateStr + 'Z'
    const date = new Date(normalized)
    const diff = Date.now() - date.getTime()
    if (diff < 60000) return 'just now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
    if (diff < 86400000) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
  }

  const totalUnread = conversations.reduce((sum, c) => sum + (Number(c.unread_count) || 0), 0)

  return (
    <div className="min-h-screen bg-gray-950">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 pt-16 h-screen flex flex-col">
        <div className="flex flex-1 gap-0 overflow-hidden rounded-2xl border border-gray-800/50 mt-4 mb-4"
          style={{ maxHeight: 'calc(100vh - 5rem)' }}>

          {/* Sidebar */}
          <div className={`w-80 flex-shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col ${userId ? 'hidden md:flex' : 'flex w-full md:w-80'}`}>
            <div className="p-4 border-b border-gray-800">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-white text-lg">Messages</h2>
                {totalUnread > 0 && (
                  <span className="bg-purple-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">{totalUnread}</span>
                )}
              </div>
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search people..."
                  className="w-full bg-gray-800 border border-gray-700 text-white text-sm rounded-xl pl-9 pr-3 py-2 outline-none focus:border-purple-500 placeholder-gray-500"
                />
                {(searchResults.length > 0 || searching) && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-gray-800 border border-gray-700 rounded-xl shadow-2xl z-50 overflow-hidden">
                    {searching
                      ? <div className="flex justify-center py-3"><Loader2 size={16} className="animate-spin text-purple-400" /></div>
                      : searchResults.map(u => (
                        <button key={u.id}
                          onClick={() => { setSearch(''); setSearchResults([]); navigate(`/messages/${u.id}`) }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-gray-700 text-left">
                          <Avatar user={u} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">{u.name}</p>
                            <p className="text-xs text-gray-500 truncate">@{u.username}</p>
                          </div>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loadingConvs
                ? <div className="flex justify-center pt-8"><Loader2 size={20} className="animate-spin text-purple-400" /></div>
                : conversations.length === 0
                  ? <div className="text-center px-4 pt-12">
                      <MessageCircle size={36} className="text-gray-700 mx-auto mb-3" />
                      <p className="text-gray-500 text-sm">No conversations yet</p>
                      <p className="text-gray-600 text-xs mt-1">Search for someone to start chatting</p>
                    </div>
                  : conversations.map(conv => (
                    <button key={conv.partner_id}
                      onClick={() => navigate(`/messages/${conv.partner_id}`)}
                      className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-800 transition-colors text-left ${userId === conv.partner_id ? 'bg-gray-800' : ''}`}>
                      <div className="relative flex-shrink-0">
                        <Avatar user={{ name: conv.partner_name, avatar: conv.partner_avatar }} size="md" online={!!conv.is_online} />
                        {Number(conv.unread_count) > 0 && (
                          <span className="absolute -top-1 -right-1 w-4 h-4 bg-purple-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                            {conv.unread_count}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className={`text-sm font-medium truncate ${Number(conv.unread_count) > 0 ? 'text-white' : 'text-gray-300'}`}>
                            {conv.partner_name}
                          </p>
                          <span className="text-xs text-gray-600 flex-shrink-0 ml-2">{formatTime(conv.created_at)}</span>
                        </div>
                        <p className={`text-xs truncate mt-0.5 ${Number(conv.unread_count) > 0 ? 'text-gray-300 font-medium' : 'text-gray-500'}`}>
                          {conv.sender_id === currentUser?.id ? 'You: ' : ''}
                          {conv.file_url ? '📎 File' : conv.content}
                        </p>
                      </div>
                    </button>
                  ))
              }
            </div>
          </div>

          {/* Chat area */}
          <div className={`flex-1 flex flex-col bg-gray-950 ${!userId ? 'hidden md:flex' : 'flex'}`}>
            {!userId ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-8">
                <div className="w-16 h-16 bg-gray-900 rounded-2xl flex items-center justify-center mb-4">
                  <MessageCircle size={28} className="text-purple-500" />
                </div>
                <h3 className="text-white font-semibold text-lg mb-2">Your Messages</h3>
                <p className="text-gray-500 text-sm">Select a conversation or search for someone to start chatting</p>
              </div>
            ) : (
              <>
                {/* Header */}
                <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-800 bg-gray-900">
                  <button onClick={() => navigate('/messages')} className="md:hidden p-1.5 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg">
                    <ArrowLeft size={18} />
                  </button>
                  {otherUser ? (
                    <>
                      <Link to={`/profile/${otherUser.username}`}>
                        <Avatar user={otherUser} size="md" />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link to={`/profile/${otherUser.username}`} className="text-white font-semibold text-sm hover:underline block truncate">
                          {otherUser.name}
                        </Link>
                        <p className="text-gray-500 text-xs">@{otherUser.username}</p>
                      </div>
                      <div className="flex items-center gap-1 ml-auto flex-shrink-0">
                        <button onClick={() => handleCall(false)} title="Audio call"
                          className="p-2 text-gray-400 hover:text-green-400 hover:bg-gray-800 rounded-lg transition-colors">
                          <Phone size={18} />
                        </button>
                        <button onClick={() => handleCall(true)} title="Video call"
                          className="p-2 text-gray-400 hover:text-purple-400 hover:bg-gray-800 rounded-lg transition-colors">
                          <Video size={18} />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center gap-3 flex-1">
                      <div className="w-9 h-9 bg-gray-800 rounded-full animate-pulse flex-shrink-0" />
                      <div className="space-y-1">
                        <div className="w-24 h-3 bg-gray-800 rounded animate-pulse" />
                        <div className="w-16 h-2 bg-gray-800 rounded animate-pulse" />
                      </div>
                    </div>
                  )}
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
                  {loadingMsgs
                    ? <div className="flex justify-center pt-8"><Loader2 size={20} className="animate-spin text-purple-400" /></div>
                    : messages.length === 0
                      ? <div className="flex flex-col items-center justify-center h-full text-center">
                          <p className="text-gray-600 text-sm">No messages yet</p>
                          <p className="text-gray-700 text-xs mt-1">Say hello 👋</p>
                        </div>
                      : messages.map((msg, i) => {
                          const isOwn = msg.sender_id === currentUser?.id
                          const prevMsg = messages[i - 1]
                          const showTime = i === 0 || (new Date((msg.created_at || '') + 'Z') - new Date((prevMsg.created_at || '') + 'Z')) > 300000
                          return (
                            <div key={msg.id}>
                              {showTime && (
                                <div className="text-center my-3">
                                  <span className="text-xs text-gray-600 bg-gray-900 px-3 py-1 rounded-full">
                                    {formatTime(msg.created_at)}
                                  </span>
                                </div>
                              )}
                              <div className={`flex items-end gap-2 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                                {!isOwn && <Avatar user={{ name: msg.sender_name, avatar: msg.sender_avatar }} size="xs" />}
                                <div className={`max-w-xs lg:max-w-md rounded-2xl text-sm leading-relaxed break-words overflow-hidden ${
                                  isOwn ? 'bg-purple-600 text-white rounded-br-sm' : 'bg-gray-800 text-gray-100 rounded-bl-sm'
                                }`}>
                                  {/* File/Image content */}
                                  {msg.file_url && msg.file_type === 'image' && (
                                    <a href={msg.file_url} target="_blank" rel="noreferrer">
                                      <img src={msg.file_url} alt="shared" className="max-w-full rounded-xl" style={{ maxHeight: 200 }} />
                                    </a>
                                  )}
                                  {msg.file_url && msg.file_type === 'file' && (
                                    <a href={msg.file_url} target="_blank" rel="noreferrer"
                                      className={`flex items-center gap-2 px-4 py-3 ${isOwn ? 'text-white' : 'text-gray-200'}`}>
                                      <FileText size={18} className="flex-shrink-0" />
                                      <span className="text-xs truncate max-w-[160px]">{msg.file_name || 'File'}</span>
                                    </a>
                                  )}
                                  {/* Text content */}
                                  {msg.content && (
                                    <p className="px-4 py-2.5">{msg.content}</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          )
                        })
                  }
                  <div ref={bottomRef} />
                </div>

                {/* File preview */}
                {selectedFile && (
                  <div className="px-4 py-2 border-t border-gray-800 bg-gray-900">
                    <div className="flex items-center gap-3 bg-gray-800 rounded-xl px-3 py-2">
                      {selectedFile.type === 'image'
                        ? <img src={selectedFile.preview} alt="preview" className="w-12 h-12 rounded-lg object-cover" />
                        : <div className="w-12 h-12 bg-gray-700 rounded-lg flex items-center justify-center">
                            <FileText size={20} className="text-gray-400" />
                          </div>
                      }
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-xs font-medium truncate">{selectedFile.name}</p>
                        <p className="text-gray-500 text-xs">{selectedFile.type === 'image' ? 'Image' : 'File'}</p>
                      </div>
                      <button onClick={removeFile} className="p-1 text-gray-400 hover:text-white">
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                )}

                {/* Input */}
                <form onSubmit={sendMessage} className="px-4 py-3 border-t border-gray-800 bg-gray-900">
                  <div className="flex items-center gap-2">
                    {/* File attach button */}
                    <button type="button" onClick={() => fileInputRef.current?.click()}
                      className="p-2 text-gray-400 hover:text-purple-400 hover:bg-gray-800 rounded-lg transition-colors flex-shrink-0">
                      <Paperclip size={18} />
                    </button>
                    <input ref={fileInputRef} type="file" className="hidden"
                      accept="image/*,.pdf,.doc,.docx,.txt,.zip"
                      onChange={handleFileSelect} />

                    <input
                      ref={inputRef} type="text" value={input}
                      onChange={e => setInput(e.target.value)}
                      placeholder={selectedFile ? 'Add a caption...' : 'Type a message...'}
                      className="flex-1 bg-gray-800 border border-gray-700 text-white text-sm rounded-xl px-4 py-2.5 outline-none focus:border-purple-500 placeholder-gray-500"
                    />
                    <button type="submit"
                      disabled={(!input.trim() && !selectedFile) || sending}
                      className="p-2.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl transition-colors flex-shrink-0">
                      {sending || uploadingFile
                        ? <Loader2 size={18} className="animate-spin" />
                        : <Send size={18} />}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
