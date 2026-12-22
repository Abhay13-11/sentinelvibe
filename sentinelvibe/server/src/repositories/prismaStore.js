import { getPrisma } from '../config/db.js';

export function createPrismaStore(prisma = getPrisma()) {
  const store = {
    type: 'prisma',
    prisma,

    users: {
      findByEmail: (email) => prisma.user.findUnique({ where: { email } }),
      findById: (id) => prisma.user.findUnique({ where: { id } }),
      create: (data) => prisma.user.create({ data }),
      update: (id, data) => prisma.user.update({ where: { id }, data }),
      delete: (id) => prisma.user.delete({ where: { id } }),
    },

    sessions: {
      create: (data) => prisma.session.create({ data }),
      findValidByTokenHash: (tokenHash) =>
        prisma.session.findFirst({
          where: {
            tokenHash,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
          include: { user: true },
        }),
      revoke: (id) =>
        prisma.session.update({
          where: { id },
          data: { revokedAt: new Date() },
        }),
      revokeAllForUser: (userId) =>
        prisma.session.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
    },

    passwordResets: {
      create: (data) => prisma.passwordResetToken.create({ data }),
      findValidByTokenHash: (tokenHash) =>
        prisma.passwordResetToken.findFirst({
          where: {
            tokenHash,
            usedAt: null,
            expiresAt: { gt: new Date() },
          },
          include: { user: true },
        }),
      markUsed: (id) =>
        prisma.passwordResetToken.update({
          where: { id },
          data: { usedAt: new Date() },
        }),
    },

    projects: {
      create: (data) => prisma.project.create({ data }),
      findManyByUser: (userId) =>
        prisma.project.findMany({
          where: { userId },
          include: {
            verifications: { orderBy: { createdAt: 'desc' } },
            scans: { orderBy: { createdAt: 'desc' }, take: 1 },
          },
          orderBy: { createdAt: 'desc' },
        }),
      findByIdForUser: (id, userId) =>
        prisma.project.findFirst({
          where: { id, userId },
          include: {
            verifications: { orderBy: { createdAt: 'desc' } },
            scans: { orderBy: { createdAt: 'desc' }, take: 20 },
          },
        }),
      findById: (id) =>
        prisma.project.findUnique({
          where: { id },
          include: { verifications: { orderBy: { createdAt: 'desc' } } },
        }),
      deleteForUser: async (id, userId) => {
        const res = await prisma.project.deleteMany({ where: { id, userId } });
        return res.count > 0;
      },
    },

    verifications: {
      create: (data) => prisma.domainVerification.create({ data }),
      findLatestForProject: (projectId) =>
        prisma.domainVerification.findFirst({
          where: { projectId },
          orderBy: { createdAt: 'desc' },
        }),
      findActiveVerified: (projectId, hostname) =>
        prisma.domainVerification.findFirst({
          where: {
            projectId,
            verifiedHostname: hostname,
            verifiedAt: { not: null },
            revokedAt: null,
          },
          orderBy: { verifiedAt: 'desc' },
        }),
      findById: (id) => prisma.domainVerification.findUnique({ where: { id } }),
      update: (id, data) => prisma.domainVerification.update({ where: { id }, data }),
      revokeAllForProject: (projectId) =>
        prisma.domainVerification.updateMany({
          where: { projectId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
    },

    scans: {
      createWithJobAndUsage: async ({ scanData, jobData, usageData, eventData }) => {
        return prisma.$transaction(async (tx) => {
          const scan = await tx.scan.create({ data: scanData });
          const job = await tx.scanJob.create({
            data: { ...jobData, scanId: scan.id },
          });
          if (usageData) {
            await tx.usageRecord.create({
              data: { ...usageData, scanId: scan.id },
            });
          }
          if (eventData) {
            await tx.scanEvent.create({
              data: { ...eventData, scanId: scan.id },
            });
          }
          return { scan, job };
        });
      },
      findManyByUser: (userId, { projectId, status, limit = 50 } = {}) =>
        prisma.scan.findMany({
          where: {
            userId,
            ...(projectId ? { projectId } : {}),
            ...(status ? { status } : {}),
          },
          include: {
            project: { select: { id: true, name: true, primaryDomain: true } },
            job: true,
            findings: { select: { id: true, severity: true, status: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
        }),
      findByIdForUser: (id, userId) =>
        prisma.scan.findFirst({
          where: { id, userId },
          include: {
            project: { select: { id: true, name: true, primaryDomain: true } },
            job: true,
            events: { orderBy: { createdAt: 'asc' } },
            findings: {
              include: { evidence: true, aiAnalysis: true },
              orderBy: [{ severity: 'asc' }, { createdAt: 'asc' }],
            },
          },
        }),
      findById: (id) =>
        prisma.scan.findUnique({
          where: { id },
          include: { project: true, job: true, user: true },
        }),
      countActiveForUser: (userId) =>
        prisma.scan.count({
          where: {
            userId,
            status: { in: ['QUEUED', 'VALIDATING', 'RUNNING', 'ANALYZING'] },
          },
        }),
      update: (id, data) => prisma.scan.update({ where: { id }, data }),
      addEvent: (scanId, stage, message, data = null) =>
        prisma.scanEvent.create({ data: { scanId, stage, message, data } }),
      getEvents: (scanId) =>
        prisma.scanEvent.findMany({
          where: { scanId },
          orderBy: { createdAt: 'asc' },
        }),
    },

    jobs: {
      claimNextJob: async ({ workerId, leaseMs }) => {
        const now = new Date();
        const leaseUntil = new Date(now.getTime() + leaseMs);
        // Atomic PostgreSQL claim using FOR UPDATE SKIP LOCKED
        return prisma.$transaction(async (tx) => {
          const rows = await tx.$queryRaw`
            SELECT id FROM scan_jobs
            WHERE (
              status = 'PENDING' AND available_at <= ${now}
            ) OR (
              status IN ('CLAIMED', 'PROCESSING') AND lease_until IS NOT NULL AND lease_until < ${now}
            )
            ORDER BY available_at ASC, created_at ASC
            LIMIT 1
            FOR UPDATE SKIP LOCKED
          `;
          if (!rows || rows.length === 0) return null;
          const jobId = rows[0].id;
          return tx.scanJob.update({
            where: { id: jobId },
            data: {
              status: 'CLAIMED',
              lockedAt: now,
              lockedBy: workerId,
              leaseUntil,
              attempts: { increment: 1 },
            },
            include: { scan: { include: { project: true, user: true } } },
          });
        });
      },
      findByScanId: (scanId) => prisma.scanJob.findUnique({ where: { scanId } }),
      update: (id, data) => prisma.scanJob.update({ where: { id }, data }),
      recoverStaleJobs: async (now = new Date()) => {
        const stale = await prisma.scanJob.findMany({
          where: {
            status: { in: ['CLAIMED', 'PROCESSING'] },
            leaseUntil: { lt: now },
          },
        });
        let recovered = 0;
        let failed = 0;
        for (const job of stale) {
          if (job.attempts >= job.maxAttempts) {
            await prisma.scanJob.update({
              where: { id: job.id },
              data: { status: 'FAILED', lastError: 'Job exceeded retry limit after stale lease.', lockedAt: null, lockedBy: null, leaseUntil: null },
            });
            await prisma.scan.update({
              where: { id: job.scanId },
              data: { status: 'FAILED', failureStage: 'WORKER_RECOVERY', failureReason: 'Scan timed out unexpectedly.', completedAt: now },
            });
            failed += 1;
          } else {
            await prisma.scanJob.update({
              where: { id: job.id },
              data: { status: 'PENDING', lockedAt: null, lockedBy: null, leaseUntil: null, availableAt: now },
            });
            recovered += 1;
          }
        }
        return { recovered, failed };
      },
    },

    findings: {
      upsertWithEvidence: async (findingData, evidenceList) => {
        return prisma.$transaction(async (tx) => {
          const existing = await tx.finding.findUnique({
            where: {
              scanId_fingerprint: {
                scanId: findingData.scanId,
                fingerprint: findingData.fingerprint,
              },
            },
            include: { evidence: true, aiAnalysis: true },
          });
          if (existing) {
            return existing;
          }
          const created = await tx.finding.create({ data: findingData });
          for (const ev of evidenceList) {
            await tx.findingEvidence.create({
              data: { ...ev, findingId: created.id },
            });
          }
          return tx.finding.findUnique({
            where: { id: created.id },
            include: { evidence: true, aiAnalysis: true },
          });
        });
      },
      findManyByScanForUser: (scanId, userId, { severity, status } = {}) =>
        prisma.finding.findMany({
          where: {
            scanId,
            scan: { userId },
            ...(severity ? { severity } : {}),
            ...(status ? { status } : {}),
          },
          include: { evidence: true, aiAnalysis: true },
          orderBy: [{ severity: 'asc' }, { createdAt: 'asc' }],
        }),
      findByIdForUser: (id, userId) =>
        prisma.finding.findFirst({
          where: { id, scan: { userId } },
          include: { evidence: true, aiAnalysis: true, scan: true },
        }),
      updateStatusForUser: async (id, userId, status) => {
        const finding = await prisma.finding.findFirst({
          where: { id, scan: { userId } },
        });
        if (!finding) return null;
        return prisma.finding.update({
          where: { id },
          data: { status },
          include: { evidence: true, aiAnalysis: true },
        });
      },
      upsertAiAnalysis: (findingId, data) =>
        prisma.aiAnalysis.upsert({
          where: { findingId },
          create: { findingId, ...data },
          update: { ...data },
        }),
    },

    usage: {
      create: (data) => prisma.usageRecord.create({ data }),
      sumByTypeForUser: async (userId, usageType) => {
        const agg = await prisma.usageRecord.aggregate({
          where: { userId, usageType },
          _sum: { quantity: true },
        });
        return agg._sum.quantity || 0;
      },
      listForUser: (userId, limit = 100) =>
        prisma.usageRecord.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: limit,
        }),
      deleteByScanAndType: (scanId, usageType) =>
        prisma.usageRecord.deleteMany({ where: { scanId, usageType } }),
    },

    auditLogs: {
      create: (data) => prisma.auditLog.create({ data }),
      listForUser: (userId, limit = 50) =>
        prisma.auditLog.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: limit,
        }),
    },

    config: {
      get: async (key) => {
        const row = await prisma.systemConfig.findUnique({ where: { key } });
        return row ? row.value : null;
      },
      set: (key, value) =>
        prisma.systemConfig.upsert({
          where: { key },
          create: { key, value },
          update: { value },
        }),
    },
  };

  return store;
}
