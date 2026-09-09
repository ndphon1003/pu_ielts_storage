import { app } from './app.js';
import { settings } from './core/config.js';
import { connectDatabase, disconnectDatabase } from './core/database.js';
import './models/index.js';

async function startServer(): Promise<void> {
  await connectDatabase();
  const server = app.listen(settings.port, settings.host, () => {
    console.log(`${settings.appName} listening on http://${settings.host}:${settings.port}`);
  });

  server.on('error', (error) => {
    console.error('Failed to start the API:', error.message);
    process.exitCode = 1;
    void disconnectDatabase().catch(console.error);
  });

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      const shutdownTimeout = setTimeout(() => process.exit(1), 10000).unref();
      server.close((error) => {
        if (error) {
          console.error('Failed to stop the API:', error.message);
          process.exitCode = 1;
        }
        void disconnectDatabase().catch((disconnectError: unknown) => {
          console.error('Failed to disconnect MongoDB:', disconnectError);
          process.exitCode = 1;
        }).finally(() => clearTimeout(shutdownTimeout));
      });
    });
  }
}

startServer().catch(async (error: unknown) => {
  console.error('Failed to start backend:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
  await disconnectDatabase();
});
