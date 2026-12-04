export interface HealthStatus {
  status: 'ok';
}

export class HealthRepository {
  getStatus(): HealthStatus {
    return { status: 'ok' };
  }
}
