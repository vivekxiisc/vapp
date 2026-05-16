import React from 'react'
import { Phone, PhoneOff } from 'lucide-react'
import { useCall } from '../contexts/CallContext'
import Avatar from './Avatar'

export default function IncomingCallModal() {
  const { incomingCall, acceptCall, rejectCall } = useCall()

  if (!incomingCall) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-3xl p-8 w-80 text-center shadow-2xl">
        {/* Pulsing ring */}
        <div className="relative w-20 h-20 mx-auto mb-5">
          <div className="absolute inset-0 rounded-full bg-green-500/20 animate-ping" />
          <div className="relative w-20 h-20 rounded-full bg-gray-800 flex items-center justify-center">
            <Avatar
              user={{ name: incomingCall.callerName }}
              size="xl"
            />
          </div>
        </div>

        <p className="text-gray-400 text-sm mb-1">Incoming video call</p>
        <h2 className="text-xl font-bold text-white mb-6">{incomingCall.callerName}</h2>

        <div className="flex items-center justify-center gap-6">
          {/* Decline */}
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={rejectCall}
              className="w-14 h-14 bg-red-500 hover:bg-red-400 rounded-full flex items-center justify-center transition-colors"
            >
              <PhoneOff size={22} className="text-white" />
            </button>
            <span className="text-xs text-gray-500">Decline</span>
          </div>

          {/* Accept */}
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={acceptCall}
              className="w-14 h-14 bg-green-500 hover:bg-green-400 rounded-full flex items-center justify-center transition-colors"
            >
              <Phone size={22} className="text-white" />
            </button>
            <span className="text-xs text-gray-500">Accept</span>
          </div>
        </div>
      </div>
    </div>
  )
}
