const express = require('express');
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');
const path = require('path');
const db = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Multer for avatar uploads
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../uploads')),
  filename: (req, file, cb) => cb(null, `avatar_${req.userId}_${Date.now()}${path.extname(file.originalname)}`)
});
const upload = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Images only'));
  }
});

// GET /api/users/me
router.get('/me', authMiddleware, (req, res) => {
  try {
    const user = db.prepare(
      'SELECT id, username, name, email, avatar, bio, created_at, last_seen, is_online FROM users WHERE id = ?'
    ).get(req.userId);

    if (!user) return res.status(404).json({ error: 'User not found' });

    const followerCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE following_id = ?').get(req.userId).count;
    const followingCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE follower_id = ?').get(req.userId).count;
    const postCount = db.prepare('SELECT COUNT(*) as count FROM posts WHERE user_id = ?').get(req.userId).count;

    res.json({ ...user, follower_count: followerCount, following_count: followingCount, post_count: postCount });
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/users/me
router.put('/me', authMiddleware, (req, res) => {
  try {
    const { name, bio } = req.body;
    if (name !== undefined) {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.userId);
    }
    if (bio !== undefined) {
      db.prepare('UPDATE users SET bio = ? WHERE id = ?').run(bio, req.userId);
    }

    const user = db.prepare(
      'SELECT id, username, name, email, avatar, bio, created_at, last_seen, is_online FROM users WHERE id = ?'
    ).get(req.userId);

    res.json(user);
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/users - get all users (for explore)
router.get('/', authMiddleware, (req, res) => {
  try {
    const users = db.prepare(`
      SELECT u.id, u.username, u.name, u.avatar, u.bio,
        (SELECT COUNT(*) FROM follows WHERE following_id = u.id) as follower_count,
        (SELECT COUNT(*) FROM follows WHERE follower_id = u.id) as following_count,
        (SELECT COUNT(*) FROM posts WHERE user_id = u.id) as post_count,
        (SELECT COUNT(*) FROM follows WHERE follower_id = ? AND following_id = u.id) as is_following
      FROM users u
      WHERE u.id != ?
      ORDER BY u.created_at DESC
    `).all(req.userId, req.userId);

    users.forEach(u => { u.is_following = u.is_following > 0; });
    res.json(users);
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/users/avatar - upload profile picture
router.post('/avatar', authMiddleware, upload.single('avatar'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const avatarUrl = `/uploads/${req.file.filename}`;
    db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(avatarUrl, req.userId);
    res.json({ avatar: avatarUrl });
  } catch (err) {
    console.error('Avatar upload error:', err);
    res.status(500).json({ error: 'Failed to upload avatar' });
  }
});

// GET /api/users/:username - get user profile
router.get('/:username', authMiddleware, (req, res) => {
  try {
    const user = db.prepare(
      'SELECT id, username, name, email, avatar, bio, created_at, last_seen, is_online FROM users WHERE username = ?'
    ).get(req.params.username.toLowerCase());

    if (!user) return res.status(404).json({ error: 'User not found' });

    const followerCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE following_id = ?').get(user.id).count;
    const followingCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE follower_id = ?').get(user.id).count;
    const postCount = db.prepare('SELECT COUNT(*) as count FROM posts WHERE user_id = ?').get(user.id).count;
    const isFollowing = db.prepare(
      'SELECT COUNT(*) as count FROM follows WHERE follower_id = ? AND following_id = ?'
    ).get(req.userId, user.id).count > 0;

    const posts = db.prepare(`
      SELECT p.*, u.username, u.name, u.avatar,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
        (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
      FROM posts p
      JOIN users u ON p.user_id = u.id
      WHERE p.user_id = ?
      ORDER BY p.created_at DESC
    `).all(req.userId, user.id);

    posts.forEach(p => { p.is_liked = p.is_liked > 0; });

    res.json({
      ...user,
      follower_count: followerCount,
      following_count: followingCount,
      post_count: postCount,
      is_following: isFollowing,
      posts
    });
  } catch (err) {
    console.error('Get user error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/users/:id/follow - toggle follow
router.post('/:id/follow', authMiddleware, (req, res) => {
  try {
    const targetUser = db.prepare('SELECT id, username, name FROM users WHERE id = ?').get(req.params.id);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });
    if (targetUser.id === req.userId) return res.status(400).json({ error: 'Cannot follow yourself' });

    const existing = db.prepare(
      'SELECT id FROM follows WHERE follower_id = ? AND following_id = ?'
    ).get(req.userId, req.params.id);

    if (existing) {
      // Unfollow
      db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(req.userId, req.params.id);
      // Remove notification
      db.prepare(
        "DELETE FROM notifications WHERE from_user_id = ? AND user_id = ? AND type = 'follow'"
      ).run(req.userId, req.params.id);
    } else {
      // Follow
      db.prepare(
        'INSERT INTO follows (id, follower_id, following_id) VALUES (?, ?, ?)'
      ).run(uuidv4(), req.userId, req.params.id);

      // Create notification
      const notifId = uuidv4();
      db.prepare(
        "INSERT INTO notifications (id, user_id, from_user_id, type) VALUES (?, ?, ?, 'follow')"
      ).run(notifId, req.params.id, req.userId);

      // Emit socket notification
      const io = req.app.get('io');
      const userSockets = req.app.get('userSockets');
      const targetSocketId = userSockets.get(req.params.id);
      if (targetSocketId) {
        const fromUser = db.prepare('SELECT id, username, name, avatar FROM users WHERE id = ?').get(req.userId);
        io.to(targetSocketId).emit('notification', {
          id: notifId,
          type: 'follow',
          from_user: fromUser,
          post_id: null,
          read: 0,
          created_at: new Date().toISOString()
        });
      }
    }

    const followerCount = db.prepare('SELECT COUNT(*) as count FROM follows WHERE following_id = ?').get(req.params.id).count;
    res.json({ following: !existing, follower_count: followerCount });
  } catch (err) {
    console.error('Follow error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
