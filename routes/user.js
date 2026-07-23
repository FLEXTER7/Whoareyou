'use strict';
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { db, searchesToday } = require('../db');

const router = express.Router();
const FREE_DAILY_LIMIT = 5;

// GET /api/user/me
router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const used = searchesToday(user.id);
  const limit = user.plan === 'free' ? FREE_DAILY_LIMIT : null; // null = unlimited
  const remaining = limit === null ? null : Math.max(0, limit - used);

  return res.json({
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      plan: user.plan,
      created_at: user.created_at,
    },
    quota: { used, limit, remaining },
  });
});

module.exports = router;
