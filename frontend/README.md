# Frontend

Angular application for the PU IELTS Storage project.

## Structure

```text
frontend/
├── public/                       # Static public assets
├── src/
│   ├── app/
│   │   ├── core/config/          # Shared frontend config access
│   │   ├── app.config.ts         # Angular application providers
│   │   ├── app.routes.ts         # Client routes
│   │   └── app.*                 # Root component files
│   ├── environments/
│   │   ├── environment.ts        # Development build constants
│   │   └── environment.prod.ts   # Production build constants
│   └── styles.scss               # Global styles
├── .env                          # Local convention file, ignored by Git
├── .env.example                  # Safe template for local values
├── angular.json                  # Angular workspace config
└── package.json
```

## Configuration

The local `.env` file documents values used by this app, but Angular browser code uses `src/environments/*` at build time.

Current frontend values:

| Value | Development | Production |
| --- | --- | --- |
| App name | `PU IELTS Storage` | `PU IELTS Storage` |
| API base URL | `http://localhost:8000/api/v1` | `/api/v1` |

Use `src/app/core/config/app-config.ts` when application code needs the configured app name or API base URL.

## Run Locally

```powershell
cd frontend
npm install
npm start
```

Open `http://localhost:4200`.

## Build

```powershell
npm run build
```

Production builds replace `environment.ts` with `environment.prod.ts` through `angular.json`.
