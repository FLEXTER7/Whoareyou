'use strict';

/**
 * Social platform checks:
 * - GitHub, Reddit, GitLab, Dev.to: real public API calls
 * - Telegram: best-effort HEAD probe of t.me/<username>
 * - Others: HEAD probe — result marked 'unknown' if inconclusive
 */

const PLATFORMS = [
  { name: 'Twitter/X',   icon: '🐦', url: 'https://twitter.com/',                  check: headProbe },
  { name: 'Instagram',   icon: '📸', url: 'https://instagram.com/',                check: headProbe },
  { name: 'TikTok',      icon: '🎵', url: 'https://tiktok.com/@',                  check: headProbe },
  { name: 'YouTube',     icon: '▶️',  url: 'https://youtube.com/@',                 check: headProbe },
  { name: 'GitHub',      icon: '💻', url: 'https://github.com/',                   check: checkGitHub },
  { name: 'LinkedIn',    icon: '💼', url: 'https://linkedin.com/in/',              check: headProbe },
  { name: 'Reddit',      icon: '🤖', url: 'https://reddit.com/user/',              check: checkReddit },
  { name: 'Twitch',      icon: '🎮', url: 'https://twitch.tv/',                    check: headProbe },
  { name: 'Pinterest',   icon: '📌', url: 'https://pinterest.com/',                check: headProbe },
  { name: 'Snapchat',    icon: '👻', url: 'https://snapchat.com/add/',             check: headProbe },
  { name: 'Discord',     icon: '💬', url: 'https://discord.com/',                  check: noop },
  { name: 'Telegram',    icon: '✈️',  url: 'https://t.me/',                         check: checkTelegram },
  { name: 'Tumblr',      icon: '📝', url: 'https://tumblr.com/blog/',              check: headProbe },
  { name: 'Medium',      icon: '✍️',  url: 'https://medium.com/@',                  check: headProbe },
  { name: 'Dev.to',      icon: '👨‍💻', url: 'https://dev.to/',                        check: checkDevTo },
  { name: 'Steam',       icon: '🎲', url: 'https://steamcommunity.com/id/',        check: headProbe },
  { name: 'Roblox',      icon: '🧱', url: 'https://roblox.com/user/',              check: headProbe },
  { name: 'Spotify',     icon: '🎧', url: 'https://open.spotify.com/user/',        check: headProbe },
  { name: 'SoundCloud',  icon: '🎼', url: 'https://soundcloud.com/',               check: headProbe },
  { name: 'Flickr',      icon: '🌅', url: 'https://flickr.com/people/',            check: headProbe },
  { name: 'Behance',     icon: '🎨', url: 'https://behance.net/',                  check: headProbe },
  { name: 'Dribbble',    icon: '🏀', url: 'https://dribbble.com/',                 check: headProbe },
  { name: 'GitLab',      icon: '🦊', url: 'https://gitlab.com/',                   check: checkGitLab },
  { name: 'Mastodon',    icon: '🦣', url: 'https://mastodon.social/@',             check: checkMastodon },
  { name: 'Vimeo',       icon: '📹', url: 'https://vimeo.com/',                    check: headProbe },
];

// --- Checkers ---

async function checkGitHub(username) {
  try {
    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
      headers: { 'User-Agent': 'OSINT-HUB/1.0', Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(7000),
    });
    if (res.status === 200) return 'found';
    if (res.status === 404) return 'not_found';
    return 'unknown';
  } catch { return 'unknown'; }
}

async function checkReddit(username) {
  try {
    const res = await fetch(`https://www.reddit.com/user/${encodeURIComponent(username)}/about.json`, {
      headers: { 'User-Agent': 'OSINT-HUB/1.0' },
      signal: AbortSignal.timeout(7000),
    });
    if (res.status === 200) return 'found';
    if (res.status === 404) return 'not_found';
    return 'unknown';
  } catch { return 'unknown'; }
}

async function checkGitLab(username) {
  try {
    const res = await fetch(`https://gitlab.com/api/v4/users?username=${encodeURIComponent(username)}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return 'unknown';
    const data = await res.json();
    return Array.isArray(data) && data.length > 0 ? 'found' : 'not_found';
  } catch { return 'unknown'; }
}

async function checkDevTo(username) {
  try {
    const res = await fetch(`https://dev.to/api/users/by_username?url=${encodeURIComponent(username)}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (res.status === 200) return 'found';
    if (res.status === 404) return 'not_found';
    return 'unknown';
  } catch { return 'unknown'; }
}

async function checkTelegram(username) {
  try {
    const res = await fetch(`https://t.me/${encodeURIComponent(username)}`, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(7000),
    });
    // Telegram returns 200 for valid profiles, 302/404 otherwise
    if (res.status === 200) return 'found';
    return 'unknown';
  } catch { return 'unknown'; }
}

async function checkMastodon(username) {
  try {
    const res = await fetch(`https://mastodon.social/@${encodeURIComponent(username)}`, {
      method: 'HEAD',
      signal: AbortSignal.timeout(7000),
    });
    if (res.status === 200) return 'found';
    if (res.status === 404) return 'not_found';
    return 'unknown';
  } catch { return 'unknown'; }
}

async function headProbe(username, url) {
  try {
    const res = await fetch(`${url}${encodeURIComponent(username)}`, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
    });
    // 200 = found; 404 = not found; anything else = unknown
    if (res.status === 200) return 'found';
    if (res.status === 404) return 'not_found';
    return 'unknown';
  } catch { return 'unknown'; }
}

function noop() { return Promise.resolve('unknown'); }

/**
 * Check all platforms concurrently (with per-platform timeout already set).
 * Returns an array of { name, icon, url, status } where
 * status is 'found' | 'not_found' | 'unknown'.
 */
async function huntUsername(username) {
  const results = await Promise.all(
    PLATFORMS.map(async (p) => {
      const status = await p.check(username, p.url);
      return { name: p.name, icon: p.icon, url: p.url + encodeURIComponent(username), status };
    })
  );
  return results;
}

module.exports = { huntUsername };
