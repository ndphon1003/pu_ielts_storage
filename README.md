# PU IELTS Storage

Full-stack starter project with an ExpressJS + TypeScript backend and an Angular frontend.

## Architecture

```text
.
|-- backend/              # ExpressJS + TypeScript API service
|   |-- src/
|   |   |-- api/routes/   # HTTP route handlers
|   |   |-- services/     # Business logic
|   |   |-- repositories/ # Data access layer
|   |   |-- core/         # Settings and shared config
|   |   |-- app.ts        # Express application setup
|   |   `-- server.ts     # HTTP server entry point
|   |-- .env.example      # Safe environment template
|   |-- tsconfig.json     # TypeScript build configuration
|   `-- package.json      # Node dependencies and scripts
`-- frontend/             # Angular web application
    |-- src/app/          # Angular components, routes, and app code
    |-- src/environments/ # Angular build-time environment config
    |-- .env.example      # Safe local environment template
    `-- package.json      # Node dependencies and scripts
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

Backend settings are loaded from `backend/.env` by `dotenv`. Process environment variables take precedence.

Angular does not read `.env` directly in browser code. Frontend runtime constants live in `frontend/src/environments/environment.ts` for development and `environment.prod.ts` for production builds.

## Run Backend

```powershell
cd backend
npm ci
Copy-Item .env.example .env
npm run db:init
npm run dev
```

Requires Node.js 22 or newer. Copy `.env.example` only on initial setup.
Start MongoDB locally on port `27017` before running the backend. `npm run db:init`
creates `pu_ielts_storage` with `users`, `common`, `exams`, and `attempts`, plus
shared IELTS formats. Configure the connection and database name in `backend/.env`.
Use `npm run typecheck` to check types, then `npm run build` and `npm start` to run the compiled backend.

Backend URLs:

- API root: `http://localhost:8000`
- Health check: `http://localhost:8000/api/v1/health`

See [backend/README.md](backend/README.md) for configuration and project structure.

## Run Frontend

```powershell
cd frontend
npm install
npm start
```

Frontend URL: `http://localhost:4200`
