import { env } from '../config/env.js';
import { createLogger } from '../config/logger.js';
import { disconnectPrisma } from '../config/db.js';
import { createPrismaStore } from '../repositories/prismaStore.js';
import { createScannerEngine } from '../scanner/engine.js';
import { createZapAdapter } from '../scanner/zapAdapter.js';
import { createVerificationService } from '../services/verificationService.js';
import { createUsageService } from '../services/usageService.js';
import { createGeminiProvider } from '../ai/geminiProvider.js';
import { createAnalysisService } from '../ai/analysisService.js';
import { createJobProcessor } from './jobQueue.js';

const logger = createLogger(env.LOG_LEVEL);
const store = createPrismaStore();

const zapAdapter = env.ZAP_ENABLED ? createZapAdapter({ config: env, logger }) : null;
const scannerEngine = createScannerEngine({ config: env, zapAdapter });
const verificationService = createVerificationService({ store, config: env });
const usageService = createUsageService({ store, config: env });
const aiProvider = createGeminiProvider({ config: env, logger });
const analysisService = createAnalysisService({ store, provider: aiProvider, config: env, logger });

const processor = createJobProcessor({
  store,
  config: env,
  scannerEngine,
  verificationService,
  analysisService,
  usageService,
  logger,
});

let running = true;

async function loop() {
  logger.info(
    { workerId: env.SCAN_WORKER_ID, zapEnabled: env.ZAP_ENABLED, geminiConfigured: Boolean(env.GEMINI_API_KEY) },
    'SentinelVibe scan worker started'
  );
  let ticks = 0;
  while (running) {
    try {
      if (ticks % 15 === 0) {
        const rec = await processor.recoverStaleJobs();
        if (rec.recovered > 0 || rec.failed > 0) {
          logger.info(rec, 'Recovered stale scan jobs');
        }
      }
      const processed = await processor.processOneJob({ workerId: env.SCAN_WORKER_ID });
      ticks += 1;
      if (!processed) {
        await new Promise((r) => setTimeout(r, env.SCAN_POLL_INTERVAL_MS));
      }
    } catch (err) {
      logger.error({ err: err?.message }, 'Worker loop error');
      await new Promise((r) => setTimeout(r, env.SCAN_POLL_INTERVAL_MS));
    }
  }
  await disconnectPrisma();
  process.exit(0);
}

process.on('SIGINT', () => {
  running = false;
});
process.on('SIGTERM', () => {
  running = false;
});

loop();
