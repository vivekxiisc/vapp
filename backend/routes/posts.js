const express = require('express');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  }
});

// Helper to get post with metadata
function getPostWithMeta(postId, currentUserId) {
  const post = db.prepare(`
    SELECT p.*, u.username, u.name, u.avatar,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
    FROM posts p
    JOIN users u ON p.user_id = u.id
    WHERE p.id = ?
  `).get(currentUserId, postId);
  if (post) post.is_liked = post.is_liked > 0;
  return post;
}

// GET /api/posts - feed (followed users + self)
router.get('/', authMiddleware, (req, res) => {
  try {
    const posts = db.prepare(`
      SELECT p.*, u.username, u.name, u.avatar,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
        (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
      FROM posts p
      JOIN users u ON p.user_id = u.id
      WHERE p.user_id = ?
        OR p.user_id IN (
          SELECT following_id FROM follows WHERE follower_id = ?
        )
      ORDER BY p.created_at DESC
      LIMIT 50
    `).all(req.userId, req.userId, req.userId);

    posts.forEach(p => { p.is_liked = p.is_liked > 0; });
    res.json(posts);
  } catch (err) {
    console.error('Feed error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/posts/explore - all recent posts
router.get('/explore', authMiddleware, (req, res) => {
  try {
    const posts = db.prepare(`
      SELECT p.*, u.username, u.name, u.avatar,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
        (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
        (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
      FROM posts p
      JOIN users u ON p.user_id = u.id
      ORDER BY p.created_at DESC
      LIMIT 100
    `).all(req.userId);

    posts.forEach(p => { p.is_liked = p.is_liked > 0; });
    res.json(posts);
  } catch (err) {
    console.error('Explore error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/posts - create post
router.post('/', authMiddleware, upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Image is required' });
    }

    const { caption } = req.body;
    const postId = uuidv4();
    const imageUrl = `/uploads/${req.file.filename}`;

    db.prepare(
      'INSERT INTO posts (id, user_id, image_url, caption) VALUES (?, ?, ?, ?)'
    ).run(postId, req.userId, imageUrl, caption || '');

    const post = getPostWithMeta(postId, req.userId);
    res.status(201).json(post);
  } catch (err) {
    console.error('Create post error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/posts/:id
router.delete('/:id', authMiddleware, (req, res) => {
  try {
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.user_id !== req.userId) return res.status(403).json({ error: 'Forbidden' });

    db.prepare('DELETE FROM posts WHERE id = ?').run(req.params.id);
    res.json({ message: 'Post deleted' });
  } catch (err) {
    console.error('Delete post error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/posts/:id/like - toggle like
router.post('/:id/like', authMiddleware, (req, res) => {
  try {
    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const existing = db.prepare(
      'SELECT id FROM likes WHERE user_id = ? AND post_id = ?'
    ).get(req.userId, req.params.id);

    if (existing) {
      // Unlike
      db.prepare('DELETE FROM likes WHERE user_id = ? AND post_id = ?').run(req.userId, req.params.id);
      // Remove notification
      db.prepare(
        "DELETE FROM notifications WHERE from_user_id = ? AND post_id = ? AND type = 'like'"
      ).run(req.userId, req.params.id);
    } else {
      // Like
      db.prepare(
        'INSERT INTO likes (id, user_id, post_id) VALUES (?, ?, ?)'
      ).run(uuidv4(), req.userId, req.params.id);

      // Create notification (don't notify self)
      if (post.user_id !== req.userId) {
        const notifId = uuidv4();
        db.prepare(
          "INSERT INTO notifications (id, user_id, from_user_id, type, post_id) VALUES (?, ?, ?, 'like', ?)"
        ).run(notifId, post.user_id, req.userId, post.id);

        // Emit socket notification
        const io = req.app.get('io');
        const userSockets = req.app.get('userSockets');
        const targetSocketId = userSockets.get(post.user_id);
        if (targetSocketId) {
          const fromUser = db.prepare('SELECT id, username, name, avatar FROM users WHERE id = ?').get(req.userId);
          io.to(targetSocketId).emit('notification', {
            id: notifId,
            type: 'like',
            from_user: fromUser,
            post_id: post.id,
            read: 0,
            created_at: new Date().toISOString()
          });
        }
      }
    }

    const likeCount = db.prepare('SELECT COUNT(*) as count FROM likes WHERE post_id = ?').get(req.params.id).count;
    res.json({ liked: !existing, like_count: likeCount });
  } catch (err) {
    console.error('Like error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/posts/:id/comments
router.get('/:id/comments', authMiddleware, (req, res) => {
  try {
    const comments = db.prepare(`
      SELECT c.*, u.username, u.name, u.avatar
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.post_id = ?
      ORDER BY c.created_at ASC
    `).all(req.params.id);
    res.json(comments);
  } catch (err) {
    console.error('Get comments error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/posts/:id/comments
router.post('/:id/comments', authMiddleware, (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Comment content is required' });
    }

    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const commentId = uuidv4();
    db.prepare(
      'INSERT INTO comments (id, user_id, post_id, content) VALUES (?, ?, ?, ?)'
    ).run(commentId, req.userId, req.params.id, content.trim());

    const comment = db.prepare(`
      SELECT c.*, u.username, u.name, u.avatar
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.id = ?
    `).get(commentId);

    // Create notification (don't notify self)
    if (post.user_id !== req.userId) {
      const notifId = uuidv4();
      db.prepare(
        "INSERT INTO notifications (id, user_id, from_user_id, type, post_id) VALUES (?, ?, ?, 'comment', ?)"
      ).run(notifId, post.user_id, req.userId, post.id);

      const io = req.app.get('io');
      const userSockets = req.app.get('userSockets');
      const targetSocketId = userSockets.get(post.user_id);
      if (targetSocketId) {
        const fromUser = db.prepare('SELECT id, username, name, avatar FROM users WHERE id = ?').get(req.userId);
        io.to(targetSocketId).emit('notification', {
          id: notifId,
          type: 'comment',
          from_user: fromUser,
          post_id: post.id,
          read: 0,
          created_at: new Date().toISOString()
        });
      }
    }

    res.status(201).json(comment);
  } catch (err) {
    console.error('Comment error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
