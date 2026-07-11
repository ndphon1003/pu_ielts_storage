from app.repositories.health_repository import HealthRepository


class HealthService:
    def __init__(self, health_repository: HealthRepository | None = None) -> None:
        self.health_repository = health_repository or HealthRepository()

    def get_health(self) -> dict[str, str]:
        return self.health_repository.get_status()
