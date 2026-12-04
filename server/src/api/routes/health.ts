import { Router } from '../native-router.js';
import { HealthService } from '../../services/health.service.js';

export const healthRouter = Router();
const healthService = new HealthService();

healthRouter.get('/health', (_request, response) => {
  response.json(healthService.getHealth());
});
