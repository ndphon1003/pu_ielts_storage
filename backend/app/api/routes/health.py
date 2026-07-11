from fastapi import APIRouter

from app.services.health_service import HealthService

router = APIRouter(tags=["health"])
health_service = HealthService()


@router.get("/health")
def health_check() -> dict[str, str]:
    return health_service.get_health()
