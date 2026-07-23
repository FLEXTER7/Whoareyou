'use strict';
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data.db');

const db = new Database(DB_PATH);

// Performance settings
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Schema migrations
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    username    TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    password    TEXT    NOT NULL,
    plan        TEXT    NOT NULL DEFAULT 'free',
    created_at  INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS searches (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
    query       TEXT    NOT NULL,
    type        TEXT    NOT NULL,
    searched_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE INDEX IF NOT EXISTS idx_searches_user_day
    ON searches (user_id, searched_at);
`);

/**
 * Return number of searches a user has made today (UTC day boundary).
 */
function searchesToday(userId) {
  const dayStart = Math.floor(Date.now() / 1000) - (Math.floor(Date.now() / 1000) % 86400);
  const row = db
    .prepare('SELECT COUNT(*) AS cnt FROM searches WHERE user_id = ? AND searched_at >= ?')
    .get(userId, dayStart);
  return row ? row.cnt : 0;
}

/**
 * Record a search for a user (or anonymous when userId is null).
 */
function recordSearch(userId, query, type) {
  db.prepare('INSERT INTO searches (user_id, query, type) VALUES (?, ?, ?)').run(userId, query, type);
}

module.exports = { db, searchesToday, recordSearch };
