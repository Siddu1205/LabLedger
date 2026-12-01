# LabLedger — Laboratory Equipment & Maintenance Tracking Platform

LabLedger is a full-stack laboratory asset management and maintenance workflow platform built for engineering colleges and educational institutions. It enables students, lab staff, and administrators to track equipment health, scan QR asset tags, report faults with photo evidence, manage repair workflows, and analyze reliability metrics.

---

## Architecture & Tech Stack

### Frontend (`frontend/`)
- **React 18 + Vite** (JavaScript / JSX)
- **Tailwind CSS** for a clean, responsive light-mode SaaS interface
- **React Router v6** for role-based navigation and QR asset deep links (`/equipment/:assetId`)
- **Axios** with JWT request interceptors
- **Lucide React** icons & **Recharts** analytics visualizations

### Backend (`backend/`)
- **FastAPI** REST API with automatic Swagger UI (`/docs`)
- **SQLAlchemy 2.x** ORM with PostgreSQL (production) and SQLite (local development)
- **Pydantic v2** request/response validation & environment settings
- **PyJWT** for stateless JWT authentication
- **pwdlib + Argon2** for password hashing
- **qrcode + Pillow** for dynamic PNG QR code generation

---

## Project Structure

```text
LabLedger/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (auth, users, laboratories, equipment, maintenance, analytics)
│   │   ├── core/           # Config, SQLAlchemy engine/session, JWT & Argon2 security
│   │   ├── dependencies/   # Auth & role-based access control dependencies
│   │   ├── models/         # SQLAlchemy ORM models & enums
│   │   ├── schemas/        # Pydantic v2 request/response schemas
│   │   └── services/       # QR generation, image upload validation, demo seed data
│   ├── tests/              # Pytest API & permission tests
│   ├── uploads/            # Uploaded fault photographs
│   ├── main.py             # FastAPI application entrypoint
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/     # Reusable UI components (modals, badges, stat cards, route guards)
│   │   ├── context/        # AuthContext
│   │   ├── hooks/          # useAuth hook
│   │   ├── layouts/        # Responsive sidebar & mobile navigation layout
│   │   ├── pages/          # Role-specific dashboards, explorer, QR detail, maintenance, analytics
│   │   ├── services/       # Axios API client
│   │   └── utils/          # Formatters and error helpers
│   ├── index.html
│   ├── package.json
│   ├── vercel.json
│   └── .env.example
├── render.yaml
├── .gitignore
└── README.md
```

---

## Local Development Setup

### 1. Backend Setup

```bash
cd backend
python -m venv .venv

# Windows (PowerShell)
.venv\Scripts\Activate.ps1
# macOS / Linux
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # or cp .env.example .env on macOS/Linux
uvicorn main:app --reload --port 8000
```

- On startup, FastAPI automatically creates the SQLite database (`labledger.db`) and seeds realistic demo data (3 labs, 22 equipment items, 8 maintenance reports, and demo accounts).
- Interactive API documentation is available at `http://localhost:8000/docs`.

### 2. Frontend Setup

```bash
cd frontend
npm install
copy .env.example .env   # or cp .env.example .env on macOS/Linux
npm run dev
```

- Frontend runs on `http://localhost:5173` and proxies `/api` and `/uploads` to `http://localhost:8000`.

### 3. Running Backend Tests

```bash
cd backend
.venv\Scripts\pytest.exe tests -v
```

---

## Demo Login Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Student** | `student@labledger.edu.in` | `Student@123` |
| **Lab Staff** | `staff@labledger.edu.in` | `Staff@123` |
| **Administrator** | `admin@labledger.edu.in` | `Admin@123` |

*(You can also click the 1-click Demo buttons on the Sign In page.)*

---

## Deployment Guide

### Backend on Render (with PostgreSQL)
1. Push this repository to GitHub.
2. Create a new **Blueprint** or **Web Service** on Render pointing to `backend/` (or use the included `render.yaml`).
3. Provision a Render PostgreSQL database and set `DATABASE_URL` to the database's connection string.
4. Set environment variables:
   - `SECRET_KEY`: strong random 32+ character secret
   - `CORS_ORIGINS`: your deployed Vercel frontend URL (e.g., `https://labledger.vercel.app`)
   - `FRONTEND_BASE_URL`: your deployed Vercel frontend URL (used in generated QR codes)
5. Build command: `pip install -r requirements.txt`
6. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`

### Frontend on Vercel
1. Import the repository in Vercel and set **Root Directory** to `frontend`.
2. Add environment variable `VITE_API_BASE_URL` pointing to your Render backend URL (e.g., `https://labledger-api.onrender.com`).
3. `frontend/vercel.json` is included to handle SPA client-side routing for deep links like `/equipment/ASSET-1001`.
