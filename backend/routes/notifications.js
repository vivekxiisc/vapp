const express = require('express');
const db = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// GET /api/notifications
router.get('/', authMiddleware, (req, res) => {
  try {
    const notifications = db.prepare(`
      SELECT n.*,
        u.id as from_user_id,
        u.username as from_username,
        u.name as from_name,
        u.avatar as from_avatar
      FROM notifications n
      JOIN users u ON n.from_user_id = u.id
      WHERE n.user_id = ?
      ORDER BY n.created_at DESC
      LIMIT 50
    `).all(req.userId);

    const formatted = notifications.map(n => ({
      id: n.id,
      type: n.type,
      post_id: n.post_id,
      read: n.read === 1,
      created_at: n.created_at,
      from_user: {
        id: n.from_user_id,
        username: n.from_username,
        name: n.from_name,
        avatar: n.from_avatar
      }
    }));

    res.json(formatted);
  } catch (err) {
    console.error('Get notifications error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/notifications/read - mark all as read
router.put('/read', authMiddleware, (req, res) => {
  try {
    db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.userId);
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    console.error('Mark read error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
