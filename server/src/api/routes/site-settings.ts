import { Router } from '../native-router.js';
import { requireAuth, requireTeacher } from '../middleware/auth.js';
import { SiteSettingsModel } from '../../models/common.model.js';
import { DEFAULT_THEME, validTheme } from '../../theme-registry.js';

export const siteSettingsRouter = Router();
const key = { code: 'GLOBAL_APPEARANCE', version: 1 };
siteSettingsRouter.get('/settings/theme', async (_request, response) => {
  const settings = await SiteSettingsModel.findOne(key).lean();
  const storedTheme=settings?.theme;
  response.json({ theme: validTheme(storedTheme) ? storedTheme : DEFAULT_THEME });
});
siteSettingsRouter.put('/settings/theme', requireAuth, requireTeacher, async (request, response) => {
  const body = request.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || !validTheme(body.theme)) {
    response.status(400).json({ error: 'Choose a supported theme' }); return;
  }
  const update = { $set: { theme: body.theme }, $setOnInsert: { name: 'Global appearance' } };
  try {
    await SiteSettingsModel.updateOne(key, update, { upsert: true, runValidators: true });
  } catch (error) {
    // Concurrent first-time writes can collide on the singleton's unique key.
    if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 11000) throw error;
    await SiteSettingsModel.updateOne(key, { $set: { theme: body.theme } }, { runValidators: true });
  }
  response.json({ theme: body.theme });
});
