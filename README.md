# Canteenly

A fresh campus-canteen platform: student menu, dish ratings, feedback, announcements, and a protected admin dashboard. No online ordering.

## Stack
- Frontend: React + TypeScript + Vite
- Backend: FastAPI + SQLAlchemy
- Database: SQLite locally; PostgreSQL via `DATABASE_URL` in production
- Admin authentication: signed session cookie

## Requirements
- Python 3.15.x only (the backend setup below explicitly uses the Python 3.15 interpreter)
- Node.js 20+

## 1. Start the backend (Windows PowerShell)

```powershell
cd backend
py -3.15 --version
py -3.15 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

Backend API: http://127.0.0.1:8000  
API docs: http://127.0.0.1:8000/docs

If `py -3.15 --version` fails, install Python 3.15 and enable the Python Launcher before continuing. Do not create this environment with another Python version.

The local SQLite database is created automatically. A default admin is created only when `BOOTSTRAP_ADMIN_USER` and `BOOTSTRAP_ADMIN_PASSWORD` are set in `.env`.

## 2. Start the frontend

Open a second PowerShell terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL printed in the terminal (normally http://localhost:5173).

## 3. Configure the first admin

Edit `backend/.env` and set:
- `SESSION_SECRET` to a long random secret
- `BOOTSTRAP_ADMIN_USER`
- `BOOTSTRAP_ADMIN_PASSWORD` to a unique strong password

Restart the backend. The bootstrap account is created only if no admin exists. Do not use demo credentials in production.

## 4. PostgreSQL

Set `DATABASE_URL` to your managed PostgreSQL connection string. Example:

```env
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/DBNAME
```

Use the provider's pooled/direct URL as appropriate. Keep credentials in the hosting provider's secret environment settings, never commit them.

## 5. Production notes

- Set `APP_ENV=production`.
- Set a strong `SESSION_SECRET`.
- Set `FRONTEND_ORIGIN` to the deployed frontend origin.
- Set `COOKIE_SECURE=true` when serving over HTTPS.
- Configure persistent PostgreSQL backups with your database provider.
- Run migrations before public launch. This starter uses `create_all` for the initial MVP; replace with Alembic migrations before making schema changes in production.
- Add a real menu and verify prices, allergen information, and opening hours with canteen staff.
- The sample menu is deliberately not seeded. The database starts empty.

## Features in this MVP

### Students
- Browse menu by category
- Search dishes
- See availability and price
- Submit a 1–5 star rating
- Submit feedback
- Read canteen announcements

### Admin
- Admin login/logout
- Add, edit, delete dishes
- Toggle dish availability
- Review feedback
- Create announcements
- Record food-waste entries
- See live summary counts and waste totals

## Project structure

```text
canteenly/
  backend/
    app/
      main.py
      database.py
      models.py
      schemas.py
      security.py
    requirements.txt
    .env.example
  frontend/
    src/
      App.tsx
      main.tsx
      styles.css
    index.html
    package.json
    tsconfig.json
    vite.config.ts
    .env.example
```
