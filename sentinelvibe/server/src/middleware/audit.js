import { redactValue } from '../lib/redactor.js';

export function createAuditLogger(store, logger) {
  return async function logAudit({ userId = null, action, resourceType, resourceId = null, metadata = null }) {
    try {
      const safeMetadata = metadata ? redactValue(metadata) : null;
      await store.auditLogs.create({
        userId,
        action,
        resourceType,
        resourceId,
        metadata: safeMetadata,
      });
    } catch (err) {
      logger?.warn({ action, resourceType, err: err?.message }, 'Failed to persist audit log');
    }
  };
}
