# Klenger Tech App

A point-of-sale and dashboard web app for Ayam Klenger, a small chicken rice stall near a university campus in Indonesia.

**Demo:** https://mhaidar.tech (login required)

## Overview

The stall is run by a couple who took orders without names or receipts, so orders were easy to mix up and daily profit was hard to see. This app gives them an order queue for the cashier and a dashboard for income, capital, and profit. It also shows a 7-day income forecast from a separate AI service built by our teammates.

The user interface is in Indonesian because it was made for the stall owners.

## Features

- **Login:** one owner account, 30-day sessions, and a limit on login attempts
- **Order queue:** orders move from cooking to ready to completed, and stay in sync across devices
- **New orders:** choose from 14 menu items, set quantities, and add notes
- **Payment and cancellation:** cash or QRIS (recorded, not processed online), and a required reason for every cancelled order
- **Dashboard:** today's income, capital, and profit, plus a date-range report with a daily profit chart and top menu items
- **Income forecast:** predicted income for the next 7 days; needs at least 28 selling days of data
- **Backup:** download a copy of the database from the browser

## Tech Stack

- **Frontend:** React, TypeScript, Vite
- **Backend:** Node.js, Express 5, TypeScript, Knex.js
- **Database:** SQLite
- **AI service:** Python, FastAPI, scikit-learn
- **Testing:** Vitest
- **Deployment:** Docker Compose, nginx, Cloudflare Tunnel

## Getting Started

You need Node.js 24 and npm.

```bash
git clone --recurse-submodules https://github.com/cutiep4nda/klenger-tech-app.git
cd klenger-tech-app
npm install
cp server/.env.example server/.env
npm run seed          # categories and menu items
npm run create-user   # owner account, asks for a username and password
npm run seed:dummy    # optional: sample orders for the dashboard and forecast
npm run build
npm start             # http://localhost:3000
```

For development, run `npm run dev` (server) and `npm run dev:web` (frontend) in two terminals. Run all tests with `npm test`.

### Forecast service (optional)

The app works without this service, but the forecast is not available. It needs Python 3.12:

```bash
cd ayam-klenger-ai-service
python -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m uvicorn umkm_ai.api:app --host 127.0.0.1 --port 8001
```

Then set `AI_SERVICE_URL` in `server/.env` to `http://127.0.0.1:8001` and restart the server.

### Environment variables

Set these in `server/.env`:

| Variable | Purpose |
|---|---|
| `PORT` | Server port |
| `DB_FILE` | SQLite database file |
| `BACKUP_DIR` | Folder for temporary backup files |
| `APP_NAME` | Stall name shown in the app |
| `SUPPORT_CONTACT` | Contact shown on the login page |
| `AI_SERVICE_URL` | Forecast service address; leave empty to turn it off |
| `AI_SERVICE_API_KEY` | Must match `API_TOKEN` in the forecast service |

## Project Structure

```text
web/                       React frontend
server/                    Express API, migrations, seeds, and scripts
ayam-klenger-ai-service/   Forecast service (Git submodule)
ayamklenger/               Data science work (Git submodule)
deploy/                    Docker Compose setup
docs/, markdown/           Progress notes, decisions, and specifications (in Indonesian)
```

## Team

Built by team Klenger Tech (A26-CS274) as the capstone project for the Asah led by Dicoding 2026 program.

| Name | Role |
|---|---|
| Suryani Prayudia Handayani | Data Science |
| Raihanah Azka Zhafira | Data Science |
| Muhammad Daffa Fadhilah Athif | AI Engineer |
| Rayhan Halim Abdussalam | AI Engineer |
| Alvian Tri Amalia Hendriawan | AI-Fullstack Developer |
| Muhammad Haidar | AI-Fullstack Developer |

**My role (Muhammad Haidar):** I built the website, including the cashier and dashboard pages and the Express API behind them. Alvian connected the app to the forecast service, which was built by the AI engineers.
