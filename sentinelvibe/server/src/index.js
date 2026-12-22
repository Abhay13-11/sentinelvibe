import { env } from './config/env.js';
import { createLogger } from './config/logger.js';
import { disconnectPrisma } from './config/db.js';
import { createPrismaStore } from './repositories/prismaStore.js';
import { createApp } from './app.js';

const logger = createLogger(env.LOG_LEVEL);
const store = createPrismaStore();
const { app } = createApp({ store, config: env, logger });

const server = app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV, model: env.GEMINI_MODEL, store: store.type },
    'SentinelVibe API server listening'
  );
});

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down API server');
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
