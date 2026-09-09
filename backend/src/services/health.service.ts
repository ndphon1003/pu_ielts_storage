import { HealthRepository, type HealthStatus } from '../repositories/health.repository.js';

export class HealthService {
  constructor(private readonly healthRepository = new HealthRepository()) {}

  getHealth(): HealthStatus {
    return this.healthRepository.getStatus();
  }
}
