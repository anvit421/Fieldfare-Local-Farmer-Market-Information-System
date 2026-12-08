# Fieldfare — Local Farmer Marketplace

A farmer-to-consumer marketplace. Buyers browse crops, order and pay cash on pickup; farmers manage listings and orders; an admin reviews farmers and listings. Supports English, Hindi and Kannada.

**Stack:** HTML/CSS/vanilla JS, Node.js + Express REST API, SQLite (`better-sqlite3`). No MySQL, React or build step.

## Setup

Requires **Node.js 20+** and Git (for cloning).

```sh
git clone https://github.com/anvit421/Fieldfare-Local-Farmer-Market-Information-System.git
cd Fieldfare-Local-Farmer-Market-Information-System/backend
npm install
npm start        # or: npm run dev (watch mode)
```

Open **http://localhost:5000**. Press `Ctrl+C` to stop. The database and placeholder listings are created on first run.

If `npm install` tries to compile `better-sqlite3` and fails, install C/C++ build tools and retry.

## Configuration (optional)

In `backend/`, copy the example env file:

```sh
cp .env.example .env              # macOS/Linux
Copy-Item .env.example .env       # Windows PowerShell
```

```dotenv
PORT=5000
ADMIN_USER=admin
ADMIN_PASSWORD=pass
```

Change the password before sharing the app, and never commit `.env`.

## Public sharing (Cloudflare Quick Tunnel)

Keep `npm start` running, then in a second PowerShell window (with `cloudflared` in Downloads):

```powershell
Set-Location "$env:USERPROFILE\Downloads"
.\cloudflared-windows-amd64.exe --version
.\cloudflared-windows-amd64.exe tunnel --url http://localhost:5000
```

Share the printed `https://….trycloudflare.com` URL. It is temporary, and works only while both processes and your internet connection are up. For testing only: anyone with the link can reach the app, so don't use real personal data.

## Using the app

- **Farmer login:** registered phone number + code `123456`, or FRUITS ID.
- **Admin login:** values from `.env`.
- New crop listings need admin approval. Placeholder listings can't be ordered.
- Order status: Pending → Accepted → Ready for Pickup → Completed (or Cancelled). Rejected/cancelled orders restore stock.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `npm ENOENT` / no `package.json` | Run npm inside `backend/` |
| Port 5000 in use | Change `PORT` in `.env` and in the tunnel URL |
| `cloudflared` not recognized | Use the full filename from Downloads |
| No camera prompt | Use the HTTPS URL and check browser/Android camera permissions |
| Tunnel DNS timeout | Run the checks below, or try another network |

```powershell
nslookup region1.v2.argotunnel.com
Test-NetConnection region1.v2.argotunnel.com -Port 7844
ipconfig /flushdns
```

## API overview

Health check: `GET /api/health`. Admin routes need a bearer token from `POST /api/admin/login`.

Route groups: `/api/users`, `/api/farmers`, `/api/crops`, `/api/orders`, `/api/uploads` (JPG/PNG/WebP, max 5 MB), `/api/admin`, `/api/market-info`, `/api/contacts`. See `backend/routes/` for details.

## Project layout

```text
index.html, css/, js/, assets/img/   Frontend
backend/server.js                    Entry point
backend/routes/, controllers/        API
backend/middleware/, config/         Validation, auth, DB setup
backend/database/                    Schema, placeholder data, fieldfare.db
backend/uploads/                     Crop photos
```

Back up `backend/database/fieldfare.db` and `backend/uploads/` together. Don't publish a database containing personal data.