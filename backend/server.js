const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const { onDbReady } = require('./db');
const db = require('./db');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL
      ? [process.env.FRONTEND_URL, 'http://localhost:5173']
      : '*',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL
    ? [process.env.FRONTEND_URL, 'http://localhost:5173']
    : '*',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploads statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Map of userId -> socketId for real-time features
const userSockets = new Map();

// Make io and userSockets available to routes
app.set('io', io);
app.set('userSockets', userSockets);

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/users', require('./routes/users'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/messages', require('./routes/messages'));

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Socket.io
io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);

  // User registers their socket
  socket.on('join', (userId) => {
    if (userId) {
      userSockets.set(userId, socket.id);
      socket.userId = userId;
      console.log(`User ${userId} joined with socket ${socket.id}`);
      db.prepare('UPDATE users SET is_online = 1, last_seen = datetime("now") WHERE id = ?').run(userId);
    }
  });

  // WebRTC Signaling

  // Caller sends offer to callee
  socket.on('call-offer', ({ targetUserId, offer, callerName, callerId }) => {
    const targetSocketId = userSockets.get(targetUserId);
    if (targetSocketId) {
      io.to(targetSocketId).emit('incoming-call', {
        offer,
        callerId,
        callerName
      });
    }
  });

  // Callee sends answer back to caller
  socket.on('call-answer', ({ targetUserId, answer }) => {
    const targetSocketId = userSockets.get(targetUserId);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call-answered', { answer });
    }
  });

  // ICE candidate exchange
  socket.on('call-ice-candidate', ({ targetUserId, candidate }) => {
    const targetSocketId = userSockets.get(targetUserId);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call-ice-candidate', { candidate });
    }
  });

  // End call
  socket.on('call-end', ({ targetUserId }) => {
    const targetSocketId = userSockets.get(targetUserId);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call-ended');
    }
  });

  // Reject call
  socket.on('call-reject', ({ targetUserId }) => {
    const targetSocketId = userSockets.get(targetUserId);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call-rejected');
    }
  });

  socket.on('disconnect', () => {
    if (socket.userId) {
      userSockets.delete(socket.userId);
      console.log(`User ${socket.userId} disconnected`);
      db.prepare('UPDATE users SET is_online = 0, last_seen = datetime("now") WHERE id = ?').run(socket.userId);
    }
  });
});

const PORT = process.env.PORT || 3001;

// Wait for DB to be ready before starting server
onDbReady(() => {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`V APP backend running on port ${PORT}`);
  });
});
