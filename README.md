# PU IELTS Storage

Full-stack starter project with a FastAPI backend and an Angular frontend.

## Architecture

```text
.
|-- backend/              # FastAPI API service
|   |-- app/
|   |   |-- api/routes/   # HTTP route handlers
|   |   |-- services/     # Business logic
|   |   |-- repositories/ # Data access layer
|   |   |-- core/         # Settings and shared config
|   |   `-- main.py       # FastAPI application entry point
|   |-- .env.example      # Safe environment template
|   `-- requirements.txt  # Python dependencies
|-- frontend/             # Angular web application
|   |-- src/app/          # Angular components, routes, and app code
|   |-- src/environments/ # Angular build-time environment config
|   |-- .env.example      # Safe local environment template
|   `-- package.json      # Node dependencies and scripts
`-- setup-fullstack.ps1   # Project scaffold helper
```

The frontend runs in the browser at `http://localhost:4200` and calls the backend API at `http://localhost:8000/api/v1`.

## Backend Flow

The backend uses a simple layered architecture:

```text
HTTP request
-> route
-> service
-> repository
-> data source
```

- `routes`: receive HTTP requests, validate request/response shape, and call services.
- `services`: hold business rules and coordinate work.
- `repositories`: read/write data from a database, files, or external APIs.
- `core`: holds shared settings such as environment variables and CORS config.

This is intentionally small now, but it gives you clear places to add database models, authentication, and feature modules later.

## Environment Files

Each app has two environment files:

- `.env.example`: committed template that documents required variables.
- `.env`: local machine values; ignored by Git and should not be pushed.

Backend settings are loaded from `backend/.env` by `pydantic-settings`.

Angular does not read `.env` directly in browser code. Frontend runtime constants live in `frontend/src/environments/environment.ts` for development and `environment.prod.ts` for production builds.

## Run Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Backend URLs:

- API root: `http://localhost:8000`
- Health check: `http://localhost:8000/api/v1/health`
- Swagger docs: `http://localhost:8000/docs`

## Run Frontend

```powershell
cd frontend
npm install
npm start
```

Frontend URL: `http://localhost:4200`
