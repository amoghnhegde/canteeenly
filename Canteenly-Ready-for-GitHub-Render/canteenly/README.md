# Canteenly

A campus-canteen platform with a student-facing menu and an admin dashboard. There is no online ordering.

## Included features

### Student website
- Browse available dishes by category and search
- View dish descriptions, images and prices
- Submit 1–5 star dish ratings
- Submit feedback
- Read active announcements

### Admin dashboard
- Signed-cookie admin login and logout
- Overview counts for dishes, ratings, unread feedback and legacy waste logs
- Add, edit, delete and toggle dish availability
- Review feedback and mark it as read
- Publish and delete announcements
- Record legacy waste entries
- Food Waste Analysis: record date, dish, prepared/sold/discarded portions, grams per portion, cost per portion, reason and notes
- Food-waste analytics: totals, waste percentage, waste weight, estimated cost loss, daily trend and top-wasted dishes
- Export food-waste records as CSV

Food-waste calculations are based on values entered by an administrator. Cost loss is an estimate (`discarded portions × cost per portion`), not an audited accounting figure. The application cannot measure physical waste or sales automatically.

## Stack
- Frontend: React, TypeScript and Vite
- Backend: FastAPI and SQLAlchemy
- Local database: SQLite
- Production database: PostgreSQL through `DATABASE_URL`
- Authentication: signed session cookie

## Run locally (Windows PowerShell)

Use two VS Code terminals.

### 1. Backend

```powershell
cd backend
py -3.15 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` and set a unique `SESSION_SECRET`, `BOOTSTRAP_ADMIN_USER` and `BOOTSTRAP_ADMIN_PASSWORD`. Then run:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --env-file .env --port 8000
```

API health: http://localhost:8000/api/health  
API docs: http://localhost:8000/docs

### 2. Frontend

In the second terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open http://localhost:5173.

Keep both terminals running. Use `localhost` consistently for both the frontend and API; do not mix `localhost` and `127.0.0.1` during local cookie testing.

## Deploy to Render

1. Push the complete `canteenly` folder contents to a GitHub repository.
2. Create or update a managed PostgreSQL database (Neon is supported).
3. In the database provider, copy the PostgreSQL connection URL. Keep it private.
4. In Render, choose **New → Blueprint** and select the GitHub repository containing `render.yaml`.
5. When prompted, provide:
   - `DATABASE_URL`: your PostgreSQL connection URL
   - `BOOTSTRAP_ADMIN_PASSWORD`: a new, unique admin password
6. The blueprint creates:
   - `canteenly-api` backend at `https://canteenly-api.onrender.com`
   - `canteenly-web` frontend at `https://canteenly-web.onrender.com`
7. If Render assigns different service URLs, update the backend `FRONTEND_ORIGIN` to the exact frontend origin and the frontend `VITE_API_URL` to the backend URL, then redeploy both.
8. Open the frontend and sign in with the bootstrap admin username/password you configured.

Render settings:
- Backend root directory: `backend`
- Backend build command: `pip install -r requirements.txt`
- Backend start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Frontend root directory: `frontend`
- Frontend build command: `npm install && npm run build`
- Frontend publish directory: `dist`

## Environment variables

Backend `.env`:

```env
APP_ENV=development
DATABASE_URL=sqlite:///./canteenly.db
SESSION_SECRET=replace-with-a-long-random-secret
FRONTEND_ORIGIN=http://localhost:5173
COOKIE_SECURE=false
BOOTSTRAP_ADMIN_USER=imadmin
BOOTSTRAP_ADMIN_PASSWORD=replace-with-a-unique-password
```

Frontend `.env`:

```env
VITE_API_URL=http://localhost:8000
```

Never commit `.env` files, database URLs, session secrets, passwords or browser cookies.

## Database note

The backend calls SQLAlchemy `create_all` at startup. On an existing database, this creates the new `food_waste_records` table while retaining existing tables. For a larger production schema lifecycle, use Alembic migrations and maintain backups before structural changes.

## Repository structure

```text
canteenly/
  backend/
    app/
      database.py
      main.py
      models.py
      schemas.py
      security.py
    requirements.txt
    .env.example
    .python-version
  frontend/
    src/
      App.tsx
      main.tsx
      styles.css
    .env.example
  render.yaml
  README.md
```
