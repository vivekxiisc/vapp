import React, { useEffect, useRef } from 'react'
import { PhoneOff, Mic, MicOff, Video, VideoOff, Loader2 } from 'lucide-react'
import { useCall } from '../contexts/CallContext'
import Avatar from './Avatar'

export default function CallModal() {
  const {
    activeCall, localStream, remoteStream,
    callStatus, isMuted, isCameraOff,
    endCall, toggleMute, toggleCamera
  } = useCall()

  const localVideoRef = useRef(null)
  const remoteVideoRef = useRef(null)

  useEffect(() => {
    if (localVideoRef.current && localStream) localVideoRef.current.srcObject = localStream
  }, [localStream])

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) remoteVideoRef.current.srcObject = remoteStream
  }, [remoteStream])

  if (!activeCall) return null

  const isAudioOnly = !localStream?.getVideoTracks().length || isCameraOff

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="bg-gray-900 rounded-3xl shadow-2xl border border-gray-800 w-full max-w-sm mx-4 overflow-hidden">

        {/* Remote / Waiting area */}
        <div className="relative bg-gray-950 h-64 flex items-center justify-center">
          {remoteStream && !isCameraOff ? (
            <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-3">
              <Avatar user={{ name: activeCall.peerName }} size="xl" />
              <div className="text-center">
                <p className="text-white font-semibold">{activeCall.peerName}</p>
                <div className="flex items-center justify-center gap-1.5 text-gray-400 text-sm mt-1">
                  {callStatus === 'calling' ? (
                    <><Loader2 size={13} className="animate-spin" /><span>Calling...</span></>
                  ) : callStatus === 'connected' ? (
                    <span className="text-green-400">● Connected</span>
                  ) : (
                    <><Loader2 size={13} className="animate-spin" /><span>Connecting...</span></>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Local video — small pip */}
          {localStream && (
            <div className="absolute bottom-3 right-3 w-20 h-28 rounded-xl overflow-hidden bg-gray-800 border border-gray-700 shadow-lg">
              {!isCameraOff ? (
                <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <VideoOff size={16} className="text-gray-500" />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="px-6 py-5 flex items-center justify-center gap-5">
          {/* Mute */}
          <div className="flex flex-col items-center gap-1">
            <button onClick={toggleMute}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${isMuted ? 'bg-red-500/20 text-red-400' : 'bg-gray-800 text-white hover:bg-gray-700'}`}>
              {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            <span className="text-xs text-gray-500">{isMuted ? 'Unmute' : 'Mute'}</span>
          </div>

          {/* End call */}
          <div className="flex flex-col items-center gap-1">
            <button onClick={endCall}
              className="w-14 h-14 bg-red-500 hover:bg-red-400 rounded-full flex items-center justify-center transition-colors">
              <PhoneOff size={22} className="text-white" />
            </button>
            <span className="text-xs text-gray-500">End</span>
          </div>

          {/* Camera */}
          <div className="flex flex-col items-center gap-1">
            <button onClick={toggleCamera}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${isCameraOff ? 'bg-red-500/20 text-red-400' : 'bg-gray-800 text-white hover:bg-gray-700'}`}>
              {isCameraOff ? <VideoOff size={18} /> : <Video size={18} />}
            </button>
            <span className="text-xs text-gray-500">{isCameraOff ? 'Cam on' : 'Cam off'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
