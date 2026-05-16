import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react'
import { socket } from '../socket'
import { useAuth } from './AuthContext'

const CallContext = createContext(null)

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
}

export function CallProvider({ children }) {
  const { user } = useAuth()
  const [incomingCall, setIncomingCall] = useState(null) // { callerId, callerName, offer }
  const [activeCall, setActiveCall] = useState(null)     // { peerId, peerName }
  const [localStream, setLocalStream] = useState(null)
  const [remoteStream, setRemoteStream] = useState(null)
  const [callStatus, setCallStatus] = useState('idle')   // idle | calling | connected | incoming
  const [isMuted, setIsMuted] = useState(false)
  const [isCameraOff, setIsCameraOff] = useState(false)

  const peerConnectionRef = useRef(null)
  const localStreamRef = useRef(null)

  const createPeerConnection = useCallback((peerId) => {
    const pc = new RTCPeerConnection(ICE_SERVERS)

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('call-ice-candidate', {
          targetUserId: peerId,
          candidate: event.candidate
        })
      }
    }

    pc.ontrack = (event) => {
      setRemoteStream(event.streams[0])
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setCallStatus('connected')
      } else if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        cleanupCall()
      }
    }

    return pc
  }, [])

  const getLocalStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      localStreamRef.current = stream
      setLocalStream(stream)
      return stream
    } catch (err) {
      console.error('Failed to get local stream:', err)
      // Try audio only
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true })
        localStreamRef.current = stream
        setLocalStream(stream)
        return stream
      } catch (audioErr) {
        console.error('Failed to get audio stream:', audioErr)
        return null
      }
    }
  }

  const cleanupCall = useCallback(() => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close()
      peerConnectionRef.current = null
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop())
      localStreamRef.current = null
    }
    setLocalStream(null)
    setRemoteStream(null)
    setActiveCall(null)
    setIncomingCall(null)
    setCallStatus('idle')
    setIsMuted(false)
    setIsCameraOff(false)
  }, [])

  // Start a call to another user (videoCall = true for video, false for audio only)
  const startCall = useCallback(async (userId, userName, videoCall = true) => {
    if (!user) return
    setCallStatus('calling')
    setActiveCall({ peerId: userId, peerName: userName, isVideo: videoCall })

    let stream = null
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: videoCall, audio: true })
    } catch (err) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true })
      } catch (e) {
        console.error('No media access:', e)
      }
    }
    if (stream) { localStreamRef.current = stream; setLocalStream(stream) }

    const pc = createPeerConnection(userId)
    peerConnectionRef.current = pc
    if (stream) stream.getTracks().forEach(track => pc.addTrack(track, stream))

    try {
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      socket.emit('call-offer', { targetUserId: userId, offer, callerId: user.id, callerName: user.name, isVideo: videoCall })
    } catch (err) {
      console.error('Failed to create offer:', err)
      cleanupCall()
    }
  }, [user, createPeerConnection, cleanupCall])

  // Accept incoming call
  const acceptCall = useCallback(async () => {
    if (!incomingCall) return
    const { callerId, callerName, offer } = incomingCall

    setCallStatus('connected')
    setActiveCall({ peerId: callerId, peerName: callerName })
    setIncomingCall(null)

    const stream = await getLocalStream()
    const pc = createPeerConnection(callerId)
    peerConnectionRef.current = pc

    if (stream) {
      stream.getTracks().forEach(track => pc.addTrack(track, stream))
    }

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offer))
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)

      socket.emit('call-answer', {
        targetUserId: callerId,
        answer
      })
    } catch (err) {
      console.error('Failed to accept call:', err)
      cleanupCall()
    }
  }, [incomingCall, createPeerConnection, cleanupCall])

  // Reject incoming call
  const rejectCall = useCallback(() => {
    if (!incomingCall) return
    socket.emit('call-reject', { targetUserId: incomingCall.callerId })
    setIncomingCall(null)
    setCallStatus('idle')
  }, [incomingCall])

  // End active call
  const endCall = useCallback(() => {
    if (activeCall) {
      socket.emit('call-end', { targetUserId: activeCall.peerId })
    }
    cleanupCall()
  }, [activeCall, cleanupCall])

  // Toggle mute
  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks()
      audioTracks.forEach(track => {
        track.enabled = !track.enabled
      })
      setIsMuted(prev => !prev)
    }
  }, [])

  // Toggle camera
  const toggleCamera = useCallback(() => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks()
      videoTracks.forEach(track => {
        track.enabled = !track.enabled
      })
      setIsCameraOff(prev => !prev)
    }
  }, [])

  // Socket event listeners
  useEffect(() => {
    const handleIncomingCall = ({ offer, callerId, callerName }) => {
      setIncomingCall({ offer, callerId, callerName })
      setCallStatus('incoming')
    }

    const handleCallAnswered = async ({ answer }) => {
      if (peerConnectionRef.current) {
        try {
          await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(answer))
          setCallStatus('connected')
        } catch (err) {
          console.error('Failed to set remote description:', err)
        }
      }
    }

    const handleIceCandidate = async ({ candidate }) => {
      if (peerConnectionRef.current && candidate) {
        try {
          await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate))
        } catch (err) {
          console.error('Failed to add ICE candidate:', err)
        }
      }
    }

    const handleCallEnded = () => {
      cleanupCall()
    }

    const handleCallRejected = () => {
      cleanupCall()
    }

    socket.on('incoming-call', handleIncomingCall)
    socket.on('call-answered', handleCallAnswered)
    socket.on('call-ice-candidate', handleIceCandidate)
    socket.on('call-ended', handleCallEnded)
    socket.on('call-rejected', handleCallRejected)

    return () => {
      socket.off('incoming-call', handleIncomingCall)
      socket.off('call-answered', handleCallAnswered)
      socket.off('call-ice-candidate', handleIceCandidate)
      socket.off('call-ended', handleCallEnded)
      socket.off('call-rejected', handleCallRejected)
    }
  }, [cleanupCall])

  return (
    <CallContext.Provider value={{
      incomingCall,
      activeCall,
      localStream,
      remoteStream,
      callStatus,
      isMuted,
      isCameraOff,
      startCall,
      acceptCall,
      rejectCall,
      endCall,
      toggleMute,
      toggleCamera
    }}>
      {children}
    </CallContext.Provider>
  )
}

export function useCall() {
  const ctx = useContext(CallContext)
  if (!ctx) throw new Error('useCall must be used within CallProvider')
  return ctx
}
