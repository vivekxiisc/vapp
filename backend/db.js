const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'pixora.db');

let db = null;

// Save DB to disk
function saveDb() {
  if (db) {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  }
}

// Initialize DB synchronously via a wrapper
let dbReady = false;
let dbReadyCallbacks = [];

function onDbReady(cb) {
  if (dbReady) return cb(db);
  dbReadyCallbacks.push(cb);
}

initSqlJs().then((SQL) => {
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  // Enable foreign keys
  db.run('PRAGMA foreign_keys = ON;');

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      avatar TEXT,
      bio TEXT DEFAULT '',
      created_at DATETIME DEFAULT (datetime('now'))
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      image_url TEXT NOT NULL,
      caption TEXT DEFAULT '',
      created_at DATETIME DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS likes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      post_id TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now')),
      UNIQUE(user_id, post_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      post_id TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS follows (
      id TEXT PRIMARY KEY,
      follower_id TEXT NOT NULL,
      following_id TEXT NOT NULL,
      created_at DATETIME DEFAULT (datetime('now')),
      UNIQUE(follower_id, following_id),
      FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      from_user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      post_id TEXT,
      read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL,
      receiver_id TEXT NOT NULL,
      content TEXT DEFAULT '',
      file_url TEXT,
      file_type TEXT,
      file_name TEXT,
      read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT (datetime('now')),
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Migrate existing messages table — add file columns if missing
  try { db.run('ALTER TABLE messages ADD COLUMN file_url TEXT'); } catch(e) {}
  try { db.run('ALTER TABLE messages ADD COLUMN file_type TEXT'); } catch(e) {}
  try { db.run('ALTER TABLE messages ADD COLUMN file_name TEXT'); } catch(e) {}

  // Migrate users table — add last_seen and is_online columns if missing
  try { db.run('ALTER TABLE users ADD COLUMN last_seen DATETIME'); } catch(e) {}
  try { db.run('ALTER TABLE users ADD COLUMN is_online INTEGER DEFAULT 0'); } catch(e) {}

  saveDb();
  dbReady = true;
  dbReadyCallbacks.forEach(cb => cb(db));
  dbReadyCallbacks = [];

  // Auto-save every 30 seconds
  setInterval(saveDb, 30000);
}).catch(err => {
  console.error('Failed to initialize SQLite:', err);
  process.exit(1);
});

// Synchronous-style wrapper around sql.js
// sql.js is synchronous in execution but async in init
const dbProxy = {
  prepare(sql) {
    return {
      run(...params) {
        db.run(sql, params);
        saveDb();
        return { changes: 1 };
      },
      get(...params) {
        const stmt = db.prepare(sql);
        stmt.bind(params);
        if (stmt.step()) {
          const row = stmt.getAsObject();
          stmt.free();
          return row;
        }
        stmt.free();
        return undefined;
      },
      all(...params) {
        const results = [];
        const stmt = db.prepare(sql);
        stmt.bind(params);
        while (stmt.step()) {
          results.push(stmt.getAsObject());
        }
        stmt.free();
        return results;
      }
    };
  },
  exec(sql) {
    db.run(sql);
    saveDb();
  },
  pragma(sql) {
    db.run(`PRAGMA ${sql};`);
  }
};

// Wait for DB to be ready before exporting
// Since sql.js init is async, we need to handle this carefully
// We'll export a promise-based getter and a sync proxy
module.exports = dbProxy;
module.exports.onDbReady = onDbReady;
module.exports.saveDb = saveDb;
