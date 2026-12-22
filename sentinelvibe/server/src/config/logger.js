import pino from 'pino';

const REDACTED_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'res.headers["set-cookie"]',
  'password',
  'passwordHash',
  'newPassword',
  'token',
  'tokenHash',
  'resetToken',
  'apiKey',
  'GEMINI_API_KEY',
  'SESSION_SECRET',
  'ZAP_API_KEY',
  'DATABASE_URL',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.apiKey',
  '*.cookie',
  '*.authorization',
  '*.GEMINI_API_KEY',
  '*.SESSION_SECRET',
];

export function createLogger(level = process.env.LOG_LEVEL || 'info') {
  return pino({
    level,
    redact: {
      paths: REDACTED_PATHS,
      censor: '[REDACTED]',
    },
    formatters: {
      level(label) {
        return { level: label };
      },
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

export const logger = createLogger();
