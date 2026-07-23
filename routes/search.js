'use strict';
const express = require('express');
const { optionalAuth } = require('../middleware/auth');
const { searchesToday, recordSearch } = require('../db');
const { lookupIP } = require('../services/ipService');
const { lookupDomain } = require('../services/domainService');
const { analyzeEmail } = require('../services/emailService');
const { huntUsername } = require('../services/socialService');

const router = express.Router();

const FREE_DAILY_LIMIT = 5;

const VALID_TYPES = new Set(['email', 'phone', 'ip', 'domain', 'username', 'all']);

function detectType(input) {
  // Guard length before running regexes to prevent ReDoS
  if (input.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input)) return 'email';
  if (/^\+?[\d\s\-()]{10,}$/.test(input)) return 'phone';
  if (/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/.test(input)) return 'ip';
  if (/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z]{2,})+$/i.test(input)) return 'domain';
  return 'username';
}

// POST /api/search
router.post('/', optionalAuth, async (req, res) => {
  const { query, type: forcedType } = req.body || {};
  if (!query || typeof query !== 'string') {
    return res.status(400).json({ error: 'query is required' });
  }
  const input = query.trim();
  if (!input || input.length > 500) return res.status(400).json({ error: 'query must not be empty (max 500 chars)' });

  // Restrict forcedType to a known whitelist to prevent tainted values reaching logs
  const safeForced = VALID_TYPES.has(forcedType) ? forcedType : null;
  const type = safeForced && safeForced !== 'all' ? safeForced : detectType(input);

  // Quota enforcement for authenticated users
  if (req.user) {
    const used = searchesToday(req.user.id);
    if (req.user.plan === 'free' && used >= FREE_DAILY_LIMIT) {
      return res.status(429).json({
        error: 'Daily search quota exceeded',
        quota: { used, limit: FREE_DAILY_LIMIT, remaining: 0 },
      });
    }
    recordSearch(req.user.id, input, type);
  }

  try {
    let data;
    switch (type) {
      case 'ip':     data = await lookupIP(input); break;
      case 'domain': data = await lookupDomain(input); break;
      case 'email':  data = await analyzeEmail(input); break;
      case 'phone':  data = analyzePhone(input); break;
      default:       data = { username: input, note: 'Use the Social Hunt tab for username searches.' }; break;
    }

    const quota = req.user
      ? buildQuota(req.user, searchesToday(req.user.id))
      : { used: null, limit: FREE_DAILY_LIMIT, remaining: null };

    return res.json({ type, query: input, data, quota });
  } catch (err) {
    // `type` is restricted to VALID_TYPES above — safe to log
    console.error(`[search] ${type} lookup failed:`, err.message);
    return res.status(502).json({ error: 'Upstream lookup failed — please try again' });
  }
});

// POST /api/search/social
router.post('/social', optionalAuth, async (req, res) => {
  const { username } = req.body || {};
  if (!username || typeof username !== 'string' || !username.trim()) {
    return res.status(400).json({ error: 'username is required' });
  }
  const user = username.trim().replace(/^@/, '');

  if (req.user) {
    const used = searchesToday(req.user.id);
    if (req.user.plan === 'free' && used >= FREE_DAILY_LIMIT) {
      return res.status(429).json({
        error: 'Daily search quota exceeded',
        quota: { used, limit: FREE_DAILY_LIMIT, remaining: 0 },
      });
    }
    recordSearch(req.user.id, user, 'social');
  }

  try {
    const results = await huntUsername(user);
    const found = results.filter(r => r.status === 'found').length;

    const quota = req.user
      ? buildQuota(req.user, searchesToday(req.user.id))
      : { used: null, limit: FREE_DAILY_LIMIT, remaining: null };

    return res.json({ username: user, results, summary: { found, total: results.length }, quota });
  } catch (err) {
    console.error('[search/social] failed:', err.message);
    return res.status(502).json({ error: 'Social hunt failed — please try again' });
  }
});

// Basic phone analysis (no paid API needed for format + country)
function analyzePhone(phone) {
  const digits = phone.replace(/\D/g, '');
  let country = 'Unknown', country_code = null;

  if (phone.startsWith('+1') || (digits.length === 10)) { country = 'United States / Canada'; country_code = '+1'; }
  else if (phone.startsWith('+44')) { country = 'United Kingdom'; country_code = '+44'; }
  else if (phone.startsWith('+49')) { country = 'Germany'; country_code = '+49'; }
  else if (phone.startsWith('+33')) { country = 'France'; country_code = '+33'; }
  else if (phone.startsWith('+61')) { country = 'Australia'; country_code = '+61'; }
  else if (phone.startsWith('+91')) { country = 'India'; country_code = '+91'; }
  else if (phone.startsWith('+86')) { country = 'China'; country_code = '+86'; }
  else if (phone.startsWith('+7'))  { country = 'Russia / Kazakhstan'; country_code = '+7'; }
  else if (phone.startsWith('+55')) { country = 'Brazil'; country_code = '+55'; }
  else if (phone.startsWith('+52')) { country = 'Mexico'; country_code = '+52'; }

  return {
    phone,
    digits,
    valid: digits.length >= 7 && digits.length <= 15,
    country,
    country_code,
    note: 'Carrier and owner lookup require a paid API key (Twilio / Numverify).',
  };
}

function buildQuota(user, used) {
  const limit = user.plan === 'free' ? FREE_DAILY_LIMIT : null;
  return { used, limit, remaining: limit === null ? null : Math.max(0, limit - used) };
}

module.exports = router;
