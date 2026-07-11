# Backend

FastAPI service for the PU IELTS Storage project.

## Structure

```text
backend/
|-- app/
|   |-- api/routes/
|   |   `-- health.py              # HTTP route handler
|   |-- services/
|   |   `-- health_service.py      # Business logic layer
|   |-- repositories/
|   |   `-- health_repository.py   # Data access layer
|   |-- core/
|   |   `-- config.py              # Environment-driven settings
|   `-- main.py                    # FastAPI app setup, CORS, routers
|-- .env                           # Local secrets and machine-specific config
|-- .env.example                   # Safe template for required config
`-- requirements.txt
```

## Layer Responsibilities

The backend uses this flow:

```text
client request -> route -> service -> repository -> data source
```

- `api/routes`: FastAPI endpoints. Keep these thin. They should parse HTTP input and return HTTP output.
- `services`: business logic. Put rules, validations, calculations, and workflow coordination here.
- `repositories`: data access. Put database queries, file access, and external API calls here.
- `core`: shared app configuration, environment variables, and infrastructure setup.

FastAPI does not require a `controller` folder because route modules already play the controller role. In this project, `api/routes/*.py` is the controller layer.

## Configuration

Current environment variables:

| Variable | Purpose | Example |
| --- | --- | --- |
| `APP_NAME` | API display name | `PU IELTS Storage API` |
| `APP_ENV` | Current environment | `development` |
| `DEBUG` | Enable debug mode | `true` |
| `API_V1_PREFIX` | Prefix for versioned API routes | `/api/v1` |
| `BACKEND_CORS_ORIGINS` | Allowed frontend origins | `http://localhost:4200` |

For a new machine, copy `.env.example` to `.env` and adjust values locally.

## Run Locally

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Endpoints

- `GET /`: API status message.
- `GET /api/v1/health`: health-check endpoint.
- `GET /docs`: Swagger documentation.
