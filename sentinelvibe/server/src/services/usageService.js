import { Errors } from '../lib/errors.js';

const QUOTA_CONFIG_KEY = 'usage_quota_settings';

export function createUsageService({ store, config, audit }) {
  async function getQuotaSettings() {
    const stored = await store.config.get(QUOTA_CONFIG_KEY);
    return {
      freeScanQuota: stored?.freeScanQuota ?? config.FREE_SCAN_QUOTA ?? 2,
      maxScanConcurrency: stored?.maxScanConcurrency ?? config.MAX_SCAN_CONCURRENCY ?? 1,
    };
  }

  return {
    getQuotaSettings,

    async updateQuotaSettings(adminUserId, settings) {
      const updated = {
        freeScanQuota: Number(settings.freeScanQuota),
        maxScanConcurrency: Number(settings.maxScanConcurrency),
      };
      await store.config.set(QUOTA_CONFIG_KEY, updated);
      await audit?.({
        userId: adminUserId,
        action: 'ADMIN_QUOTA_UPDATED',
        resourceType: 'system_config',
        resourceId: QUOTA_CONFIG_KEY,
        metadata: updated,
      });
      return updated;
    },

    async checkCanStartScan(userId) {
      const settings = await getQuotaSettings();
      const [usedScans, activeScans] = await Promise.all([
        store.usage.sumByTypeForUser(userId, 'SCAN_QUOTA_CONSUMED'),
        store.scans.countActiveForUser(userId),
      ]);

      if (activeScans >= settings.maxScanConcurrency) {
        throw Errors.tooManyRequests(
          `You already have ${activeScans} active scan(s). Wait for it to finish before starting another.`,
          'CONCURRENCY_LIMIT_REACHED'
        );
      }
      if (usedScans >= settings.freeScanQuota) {
        throw Errors.tooManyRequests(
          `Free scan quota reached (${usedScans}/${settings.freeScanQuota}).`,
          'SCAN_QUOTA_EXCEEDED'
        );
      }
      return { usedScans, activeScans, settings };
    },

    async getUsageSummary(userId) {
      const settings = await getQuotaSettings();
      const [quotaConsumed, attempts, completed, failed, activeScans] = await Promise.all([
        store.usage.sumByTypeForUser(userId, 'SCAN_QUOTA_CONSUMED'),
        store.usage.sumByTypeForUser(userId, 'SCAN_ATTEMPT'),
        store.usage.sumByTypeForUser(userId, 'SCAN_COMPLETED'),
        store.usage.sumByTypeForUser(userId, 'SCAN_FAILED'),
        store.scans.countActiveForUser(userId),
      ]);
      return {
        freeScanQuota: settings.freeScanQuota,
        maxScanConcurrency: settings.maxScanConcurrency,
        quotaConsumed,
        quotaRemaining: Math.max(0, settings.freeScanQuota - quotaConsumed),
        activeScans,
        attempts,
        completed,
        failed,
      };
    },

    async getUsageHistory(userId, limit = 100) {
      return store.usage.listForUser(userId, limit);
    },

    async refundQuotaForInfraFailure(scanId) {
      await store.usage.deleteByScanAndType(scanId, 'SCAN_QUOTA_CONSUMED');
    },
  };
}
