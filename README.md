# OSINT HUB

A full-stack OSINT intelligence platform with real backend APIs, user authentication, and freemium quota enforcement.

## Tech Stack

- **Frontend**: Vanilla HTML/CSS/JS (single page, `public/index.html`)
- **Backend**: Node.js + Express 5
- **Database**: SQLite via `better-sqlite3` (WAL mode, persistent on Render disk)
- **Auth**: JWT tokens (30-day expiry) + bcrypt password hashing
- **Rate limiting**: `express-rate-limit` (100 req/15 min general; 10 req/15 min on auth routes)

## Real APIs Used (all free, no key required)

| Feature | API |
|---|---|
| IP geolocation + flags | [ip-api.com](https://ip-api.com) |
| Domain WHOIS | [rdap.org](https://rdap.org) |
| DNS records (A, MX, NS, TXT) | Node.js `dns` module |
| Email MX validation | Node.js `dns` module |
| Disposable email detection | Built-in blocklist |
| Social: GitHub | `api.github.com/users/<username>` |
| Social: Reddit | `reddit.com/user/<username>/about.json` |
| Social: GitLab | `gitlab.com/api/v4/users?username=<username>` |
| Social: Dev.to | `dev.to/api/users/by_username?url=<username>` |
| Social: Telegram | HEAD probe of `t.me/<username>` |
| Social: others | HEAD probe (result shown as `? Unknown` when inconclusive) |

## Development

```bash
# 1. Install dependencies
npm install

# 2. Copy and edit env file
cp .env.example .env
# Edit JWT_SECRET to a random 32+ char string

# 3. Start server
npm start
# or with auto-reload:
npm run dev
```

The app will be available at **http://localhost:3000**.

## Deploy to Render.com (free tier)

1. Push this repo to GitHub
2. Go to [render.com](https://render.com) → **New** → **Web Service**
3. Connect your GitHub repository
4. Render will auto-detect `render.yaml` — click **Apply**
5. Set the `JWT_SECRET` environment variable to a long random string (Render can auto-generate one)
6. Click **Deploy**

The `render.yaml` configures:
- Node 18 runtime
- Persistent 1 GB disk mounted at `/data` for SQLite
- Auto-generated `JWT_SECRET`

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `JWT_SECRET` | ✅ | Secret key for JWT signing (min 32 chars) |
| `PORT` | No | HTTP port (default `3000`; Render sets `10000`) |
| `NODE_ENV` | No | `production` or `development` |
| `DB_PATH` | No | SQLite file path (default `./data.db`; Render sets `/data/data.db`) |
| `HIBP_API_KEY` | No | [HaveIBeenPwned](https://haveibeenpwned.com/API/Key) key for real breach data |

## Freemium Model

| Plan | Daily searches | Features |
|---|---|---|
| Free (no account) | 5 (client-side counter) | Basic results |
| Free (registered) | 5 (server-enforced) | Basic results |
| Pro ($19/mo) | Unlimited | Full reports, dark web, crypto |
| Enterprise ($49/mo) | Unlimited + API | All Pro + team seats + API |

> **Note**: Stripe payment integration is not included — wire up Stripe Checkout on the pricing page buttons when ready.
