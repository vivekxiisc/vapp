import { io } from 'socket.io-client'

// In production use env variable, in dev use localhost
const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export const socket = io(SOCKET_URL, { autoConnect: false })
