const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const multer = require('multer');
const auth = require('../middleware/auth');
const db = require('../db');

// Multer for file uploads in messages
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../uploads')),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `msg_${uuidv4()}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB

// POST /api/messages/upload - upload a file for sharing
router.post('/upload', auth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const fileUrl = `/uploads/${req.file.filename}`;
  const fileType = req.file.mimetype.startsWith('image/') ? 'image' : 'file';
  res.json({ file_url: fileUrl, file_type: fileType, file_name: req.file.originalname });
});

// GET /api/messages/unread/count — MUST be before /:userId to avoid conflict
router.get('/unread/count', auth, (req, res) => {
  try {
    const result = db.prepare(`
      SELECT COUNT(*) AS count FROM messages WHERE receiver_id = ? AND read = 0
    `).get(req.user.id);
    res.json({ count: result?.count || 0 });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get unread count' });
  }
});

// GET /api/messages/conversations
router.get('/conversations', auth, (req, res) => {
  try {
    const userId = req.user.id;
    const conversations = db.prepare(`
      SELECT
        m.id,
        m.content,
        m.created_at,
        m.read,
        m.sender_id,
        CASE WHEN m.sender_id = ? THEN m.receiver_id ELSE m.sender_id END AS partner_id,
        u.name AS partner_name,
        u.username AS partner_username,
        u.avatar AS partner_avatar,
        u.is_online,
        (
          SELECT COUNT(*) FROM messages
          WHERE receiver_id = ? AND sender_id = u.id AND read = 0
        ) AS unread_count
      FROM messages m
      JOIN users u ON u.id = CASE WHEN m.sender_id = ? THEN m.receiver_id ELSE m.sender_id END
      WHERE m.id IN (
        SELECT MAX(id) FROM messages
        WHERE sender_id = ? OR receiver_id = ?
        GROUP BY CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END
      )
      ORDER BY m.created_at DESC
    `).all(userId, userId, userId, userId, userId, userId);

    res.json(conversations);
  } catch (err) {
    console.error('Get conversations error:', err);
    res.status(500).json({ error: 'Failed to get conversations' });
  }
});

// GET /api/messages/:userId - get messages between current user and another user
router.get('/:userId', auth, (req, res) => {
  try {
    const currentUserId = req.user.id;
    const otherUserId = req.params.userId;

    // Mark messages as read
    db.prepare(`
      UPDATE messages SET read = 1
      WHERE sender_id = ? AND receiver_id = ? AND read = 0
    `).run(otherUserId, currentUserId);

    const messages = db.prepare(`
      SELECT m.*, u.name AS sender_name, u.username AS sender_username, u.avatar AS sender_avatar
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE (m.sender_id = ? AND m.receiver_id = ?)
         OR (m.sender_id = ? AND m.receiver_id = ?)
      ORDER BY m.created_at ASC
    `).all(currentUserId, otherUserId, otherUserId, currentUserId);

    const otherUser = db.prepare('SELECT id, name, username, avatar FROM users WHERE id = ?').get(otherUserId);

    res.json({ messages, otherUser });
  } catch (err) {
    console.error('Get messages error:', err);
    res.status(500).json({ error: 'Failed to get messages' });
  }
});

// POST /api/messages/:userId - send a message (text or file)
router.post('/:userId', auth, (req, res) => {
  try {
    const senderId = req.user.id;
    const receiverId = req.params.userId;
    const { content, file_url, file_type, file_name } = req.body;

    if (!content?.trim() && !file_url) {
      return res.status(400).json({ error: 'Message content or file is required' });
    }

    const receiver = db.prepare('SELECT id FROM users WHERE id = ?').get(receiverId);
    if (!receiver) return res.status(404).json({ error: 'User not found' });

    const id = uuidv4();
    db.prepare(`
      INSERT INTO messages (id, sender_id, receiver_id, content, file_url, file_type, file_name, read)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0)
    `).run(id, senderId, receiverId, content?.trim() || '', file_url || null, file_type || null, file_name || null);

    const message = db.prepare(`
      SELECT m.*, u.name AS sender_name, u.username AS sender_username, u.avatar AS sender_avatar
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.id = ?
    `).get(id);

    // Emit real-time to BOTH sender and receiver sockets
    const io = req.app.get('io');
    const userSockets = req.app.get('userSockets');
    const receiverSocketId = userSockets.get(receiverId);
    const senderSocketId = userSockets.get(senderId);
    if (receiverSocketId) io.to(receiverSocketId).emit('new-message', message);
    if (senderSocketId) io.to(senderSocketId).emit('new-message', message);

    res.status(201).json(message);
  } catch (err) {
    console.error('Send message error:', err);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

module.exports = router;
