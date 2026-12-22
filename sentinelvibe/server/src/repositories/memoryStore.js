import crypto from 'node:crypto';

function id() {
  return crypto.randomUUID();
}

const SEVERITY_ORDER = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
  INFORMATIONAL: 4,
};

const ACTIVE_SCAN_STATUSES = new Set(['QUEUED', 'VALIDATING', 'RUNNING', 'ANALYZING']);

function clone(val) {
  return val === undefined ? undefined : structuredClone(val);
}

export function createMemoryStore() {
  const users = new Map();
  const sessions = new Map();
  const passwordResets = new Map();
  const projects = new Map();
  const verifications = new Map();
  const scans = new Map();
  const jobs = new Map();
  const scanEvents = [];
  const findings = new Map();
  const evidence = [];
  const aiAnalyses = new Map();
  const usageRecords = [];
  const auditLogs = [];
  const configs = new Map();

  function attachFindingRelations(f) {
    return {
      ...clone(f),
      evidence: evidence.filter((e) => e.findingId === f.id).map(clone),
      aiAnalysis: aiAnalyses.get(f.id) ? clone(aiAnalyses.get(f.id)) : null,
    };
  }

  return {
    type: 'memory',

    users: {
      async findByEmail(email) {
        for (const u of users.values()) {
          if (u.email === email) return clone(u);
        }
        return null;
      },
      async findById(userId) {
        const u = users.get(userId);
        return u ? clone(u) : null;
      },
      async create(data) {
        for (const u of users.values()) {
          if (u.email === data.email) {
            const err = new Error('Unique constraint failed');
            err.code = 'P2002';
            throw err;
          }
        }
        const now = new Date();
        const user = {
          id: id(),
          role: 'USER',
          emailVerified: false,
          aiConsentGranted: false,
          aiConsentAt: null,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        users.set(user.id, user);
        return clone(user);
      },
      async update(userId, data) {
        const existing = users.get(userId);
        if (!existing) throw new Error('User not found');
        const updated = { ...existing, ...data, updatedAt: new Date() };
        users.set(userId, updated);
        return clone(updated);
      },
      async delete(userId) {
        users.delete(userId);
        for (const [k, s] of sessions.entries()) {
          if (s.userId === userId) sessions.delete(k);
        }
        for (const [k, p] of projects.entries()) {
          if (p.userId === userId) {
            for (const [vk, v] of verifications.entries()) {
              if (v.projectId === k) verifications.delete(vk);
            }
            projects.delete(k);
          }
        }
        for (const [k, sc] of scans.entries()) {
          if (sc.userId === userId) {
            for (const [jk, j] of jobs.entries()) {
              if (j.scanId === k) jobs.delete(jk);
            }
            for (const [fk, f] of findings.entries()) {
              if (f.scanId === k) {
                aiAnalyses.delete(fk);
                findings.delete(fk);
              }
            }
            scans.delete(k);
          }
        }
        for (let i = usageRecords.length - 1; i >= 0; i -= 1) {
          if (usageRecords[i].userId === userId) usageRecords.splice(i, 1);
        }
      },
    },

    sessions: {
      async create(data) {
        const sess = { id: id(), revokedAt: null, userAgent: null, ...data, createdAt: new Date() };
        sessions.set(sess.id, sess);
        return clone(sess);
      },
      async findValidByTokenHash(tokenHash) {
        const now = new Date();
        for (const s of sessions.values()) {
          if (s.tokenHash === tokenHash && !s.revokedAt && s.expiresAt > now) {
            const user = users.get(s.userId);
            if (!user) return null;
            return { ...clone(s), user: clone(user) };
          }
        }
        return null;
      },
      async revoke(sessionId) {
        const s = sessions.get(sessionId);
        if (!s) return null;
        s.revokedAt = new Date();
        return clone(s);
      },
      async revokeAllForUser(userId) {
        let count = 0;
        for (const s of sessions.values()) {
          if (s.userId === userId && !s.revokedAt) {
            s.revokedAt = new Date();
            count += 1;
          }
        }
        return { count };
      },
    },

    passwordResets: {
      async create(data) {
        const rec = { id: id(), usedAt: null, ...data, createdAt: new Date() };
        passwordResets.set(rec.id, rec);
        return clone(rec);
      },
      async findValidByTokenHash(tokenHash) {
        const now = new Date();
        for (const r of passwordResets.values()) {
          if (r.tokenHash === tokenHash && !r.usedAt && r.expiresAt > now) {
            const user = users.get(r.userId);
            if (!user) return null;
            return { ...clone(r), user: clone(user) };
          }
        }
        return null;
      },
      async markUsed(recId) {
        const r = passwordResets.get(recId);
        if (!r) return null;
        r.usedAt = new Date();
        return clone(r);
      },
    },

    projects: {
      async create(data) {
        for (const p of projects.values()) {
          if (p.userId === data.userId && p.primaryDomain === data.primaryDomain) {
            const err = new Error('Unique constraint failed');
            err.code = 'P2002';
            throw err;
          }
        }
        const now = new Date();
        const proj = { id: id(), status: 'ACTIVE', ...data, createdAt: now, updatedAt: now };
        projects.set(proj.id, proj);
        return clone(proj);
      },
      async findManyByUser(userId) {
        return [...projects.values()]
          .filter((p) => p.userId === userId)
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((p) => ({
            ...clone(p),
            verifications: [...verifications.values()]
              .filter((v) => v.projectId === p.id)
              .sort((a, b) => b.createdAt - a.createdAt)
              .map(clone),
            scans: [...scans.values()]
              .filter((s) => s.projectId === p.id)
              .sort((a, b) => b.createdAt - a.createdAt)
              .slice(0, 1)
              .map(clone),
          }));
      },
      async findByIdForUser(projectId, userId) {
        const p = projects.get(projectId);
        if (!p || p.userId !== userId) return null;
        return {
          ...clone(p),
          verifications: [...verifications.values()]
            .filter((v) => v.projectId === p.id)
            .sort((a, b) => b.createdAt - a.createdAt)
            .map(clone),
          scans: [...scans.values()]
            .filter((s) => s.projectId === p.id)
            .sort((a, b) => b.createdAt - a.createdAt)
            .slice(0, 20)
            .map(clone),
        };
      },
      async findById(projectId) {
        const p = projects.get(projectId);
        if (!p) return null;
        return {
          ...clone(p),
          verifications: [...verifications.values()]
            .filter((v) => v.projectId === p.id)
            .sort((a, b) => b.createdAt - a.createdAt)
            .map(clone),
        };
      },
      async deleteForUser(projectId, userId) {
        const p = projects.get(projectId);
        if (!p || p.userId !== userId) return false;
        projects.delete(projectId);
        for (const [vk, v] of verifications.entries()) {
          if (v.projectId === projectId) verifications.delete(vk);
        }
        for (const [sk, sc] of scans.entries()) {
          if (sc.projectId === projectId) {
            for (const [jk, j] of jobs.entries()) {
              if (j.scanId === sk) jobs.delete(jk);
            }
            for (const [fk, f] of findings.entries()) {
              if (f.scanId === sk) {
                aiAnalyses.delete(fk);
                findings.delete(fk);
              }
            }
            scans.delete(sk);
          }
        }
        return true;
      },
    },

    verifications: {
      async create(data) {
        const v = {
          id: id(),
          verifiedAt: null,
          revokedAt: null,
          ...data,
          createdAt: new Date(),
        };
        verifications.set(v.id, v);
        return clone(v);
      },
      async findLatestForProject(projectId) {
        const list = [...verifications.values()]
          .filter((v) => v.projectId === projectId)
          .sort((a, b) => b.createdAt - a.createdAt);
        return list[0] ? clone(list[0]) : null;
      },
      async findActiveVerified(projectId, hostname) {
        const list = [...verifications.values()]
          .filter(
            (v) =>
              v.projectId === projectId &&
              v.verifiedHostname === hostname &&
              v.verifiedAt !== null &&
              v.revokedAt === null
          )
          .sort((a, b) => b.verifiedAt - a.verifiedAt);
        return list[0] ? clone(list[0]) : null;
      },
      async findById(vId) {
        const v = verifications.get(vId);
        return v ? clone(v) : null;
      },
      async update(vId, data) {
        const v = verifications.get(vId);
        if (!v) throw new Error('Verification not found');
        const updated = { ...v, ...data };
        verifications.set(vId, updated);
        return clone(updated);
      },
      async revokeAllForProject(projectId) {
        let count = 0;
        for (const v of verifications.values()) {
          if (v.projectId === projectId && !v.revokedAt) {
            v.revokedAt = new Date();
            count += 1;
          }
        }
        return { count };
      },
    },

    scans: {
      async createWithJobAndUsage({ scanData, jobData, usageData, eventData }) {
        const now = new Date();
        const scan = {
          id: id(),
          status: 'QUEUED',
          scanProfile: 'passive_safe',
          aiEnabled: false,
          startedAt: null,
          completedAt: null,
          failureStage: null,
          failureReason: null,
          cancelRequested: false,
          metadata: null,
          ...scanData,
          createdAt: now,
          updatedAt: now,
        };
        scans.set(scan.id, scan);
        const job = {
          id: id(),
          scanId: scan.id,
          status: 'PENDING',
          attempts: 0,
          maxAttempts: 2,
          lockedAt: null,
          lockedBy: null,
          leaseUntil: null,
          availableAt: now,
          lastError: null,
          ...jobData,
          createdAt: now,
          updatedAt: now,
        };
        jobs.set(job.id, job);
        if (usageData) {
          usageRecords.push({
            id: id(),
            quantity: 1,
            metadata: null,
            ...usageData,
            scanId: scan.id,
            createdAt: now,
          });
        }
        if (eventData) {
          scanEvents.push({
            id: id(),
            scanId: scan.id,
            data: null,
            ...eventData,
            createdAt: now,
          });
        }
        return { scan: clone(scan), job: clone(job) };
      },
      async findManyByUser(userId, { projectId, status, limit = 50 } = {}) {
        return [...scans.values()]
          .filter((s) => s.userId === userId)
          .filter((s) => (!projectId || s.projectId === projectId))
          .filter((s) => (!status || s.status === status))
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, limit)
          .map((s) => {
            const p = projects.get(s.projectId);
            const j = [...jobs.values()].find((job) => job.scanId === s.id) || null;
            const fList = [...findings.values()]
              .filter((f) => f.scanId === s.id)
              .map((f) => ({ id: f.id, severity: f.severity, status: f.status }));
            return {
              ...clone(s),
              project: p ? { id: p.id, name: p.name, primaryDomain: p.primaryDomain } : null,
              job: j ? clone(j) : null,
              findings: fList,
            };
          });
      },
      async findByIdForUser(scanId, userId) {
        const s = scans.get(scanId);
        if (!s || s.userId !== userId) return null;
        const p = projects.get(s.projectId);
        const j = [...jobs.values()].find((job) => job.scanId === s.id) || null;
        const fList = [...findings.values()]
          .filter((f) => f.scanId === s.id)
          .sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9))
          .map(attachFindingRelations);
        return {
          ...clone(s),
          project: p ? { id: p.id, name: p.name, primaryDomain: p.primaryDomain } : null,
          job: j ? clone(j) : null,
          events: scanEvents.filter((e) => e.scanId === s.id).map(clone),
          findings: fList,
        };
      },
      async findById(scanId) {
        const s = scans.get(scanId);
        if (!s) return null;
        const p = projects.get(s.projectId);
        const u = users.get(s.userId);
        const j = [...jobs.values()].find((job) => job.scanId === s.id) || null;
        return {
          ...clone(s),
          project: p ? clone(p) : null,
          user: u ? clone(u) : null,
          job: j ? clone(j) : null,
        };
      },
      async countActiveForUser(userId) {
        let count = 0;
        for (const s of scans.values()) {
          if (s.userId === userId && ACTIVE_SCAN_STATUSES.has(s.status)) count += 1;
        }
        return count;
      },
      async update(scanId, data) {
        const s = scans.get(scanId);
        if (!s) throw new Error('Scan not found');
        const updated = { ...s, ...data, updatedAt: new Date() };
        scans.set(scanId, updated);
        return clone(updated);
      },
      async addEvent(scanId, stage, message, data = null) {
        const ev = { id: id(), scanId, stage, message, data: clone(data), createdAt: new Date() };
        scanEvents.push(ev);
        return clone(ev);
      },
      async getEvents(scanId) {
        return scanEvents.filter((e) => e.scanId === scanId).map(clone);
      },
    },

    jobs: {
      async claimNextJob({ workerId, leaseMs }) {
        const now = new Date();
        const eligible = [...jobs.values()]
          .filter(
            (j) =>
              (j.status === 'PENDING' && j.availableAt <= now) ||
              ((j.status === 'CLAIMED' || j.status === 'PROCESSING') && j.leaseUntil && j.leaseUntil < now)
          )
          .sort((a, b) => a.availableAt - b.availableAt || a.createdAt - b.createdAt);
        if (eligible.length === 0) return null;
        const job = eligible[0];
        job.status = 'CLAIMED';
        job.lockedAt = now;
        job.lockedBy = workerId;
        job.leaseUntil = new Date(now.getTime() + leaseMs);
        job.attempts += 1;
        job.updatedAt = now;
        const s = scans.get(job.scanId);
        const p = s ? projects.get(s.projectId) : null;
        const u = s ? users.get(s.userId) : null;
        return {
          ...clone(job),
          scan: s ? { ...clone(s), project: p ? clone(p) : null, user: u ? clone(u) : null } : null,
        };
      },
      async findByScanId(scanId) {
        const j = [...jobs.values()].find((job) => job.scanId === scanId);
        return j ? clone(j) : null;
      },
      async update(jobId, data) {
        const j = jobs.get(jobId);
        if (!j) throw new Error('Job not found');
        const updated = { ...j, ...data, updatedAt: new Date() };
        jobs.set(jobId, updated);
        return clone(updated);
      },
      async recoverStaleJobs(now = new Date()) {
        let recovered = 0;
        let failed = 0;
        for (const job of jobs.values()) {
          if ((job.status === 'CLAIMED' || job.status === 'PROCESSING') && job.leaseUntil && job.leaseUntil < now) {
            if (job.attempts >= job.maxAttempts) {
              job.status = 'FAILED';
              job.lastError = 'Job exceeded retry limit after stale lease.';
              job.lockedAt = null;
              job.lockedBy = null;
              job.leaseUntil = null;
              job.updatedAt = now;
              const s = scans.get(job.scanId);
              if (s) {
                s.status = 'FAILED';
                s.failureStage = 'WORKER_RECOVERY';
                s.failureReason = 'Scan timed out unexpectedly.';
                s.completedAt = now;
                s.updatedAt = now;
              }
              failed += 1;
            } else {
              job.status = 'PENDING';
              job.lockedAt = null;
              job.lockedBy = null;
              job.leaseUntil = null;
              job.availableAt = now;
              job.updatedAt = now;
              recovered += 1;
            }
          }
        }
        return { recovered, failed };
      },
    },

    findings: {
      async upsertWithEvidence(findingData, evidenceList) {
        for (const f of findings.values()) {
          if (f.scanId === findingData.scanId && f.fingerprint === findingData.fingerprint) {
            return attachFindingRelations(f);
          }
        }
        const now = new Date();
        const created = {
          id: id(),
          status: 'OPEN',
          references: null,
          detectedAt: now,
          ...findingData,
          createdAt: now,
        };
        findings.set(created.id, created);
        for (const ev of evidenceList) {
          evidence.push({
            id: id(),
            findingId: created.id,
            collectedAt: now,
            ...clone(ev),
          });
        }
        return attachFindingRelations(created);
      },
      async findManyByScanForUser(scanId, userId, { severity, status } = {}) {
        const s = scans.get(scanId);
        if (!s || s.userId !== userId) return [];
        return [...findings.values()]
          .filter((f) => f.scanId === scanId)
          .filter((f) => (!severity || f.severity === severity))
          .filter((f) => (!status || f.status === status))
          .sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9))
          .map(attachFindingRelations);
      },
      async findByIdForUser(findingId, userId) {
        const f = findings.get(findingId);
        if (!f) return null;
        const s = scans.get(f.scanId);
        if (!s || s.userId !== userId) return null;
        return { ...attachFindingRelations(f), scan: clone(s) };
      },
      async updateStatusForUser(findingId, userId, status) {
        const f = findings.get(findingId);
        if (!f) return null;
        const s = scans.get(f.scanId);
        if (!s || s.userId !== userId) return null;
        f.status = status;
        return attachFindingRelations(f);
      },
      async upsertAiAnalysis(findingId, data) {
        const existing = aiAnalyses.get(findingId);
        const record = {
          id: existing ? existing.id : id(),
          findingId,
          summary: null,
          explanation: null,
          impact: null,
          remediation: null,
          fixPrompt: null,
          errorCode: null,
          createdAt: existing ? existing.createdAt : new Date(),
          ...clone(data),
        };
        aiAnalyses.set(findingId, record);
        return clone(record);
      },
    },

    usage: {
      async create(data) {
        const rec = { id: id(), scanId: null, quantity: 1, metadata: null, ...data, createdAt: new Date() };
        usageRecords.push(rec);
        return clone(rec);
      },
      async sumByTypeForUser(userId, usageType) {
        return usageRecords
          .filter((r) => r.userId === userId && r.usageType === usageType)
          .reduce((acc, r) => acc + r.quantity, 0);
      },
      async listForUser(userId, limit = 100) {
        return usageRecords
          .filter((r) => r.userId === userId)
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, limit)
          .map(clone);
      },
      async deleteByScanAndType(scanId, usageType) {
        let count = 0;
        for (let i = usageRecords.length - 1; i >= 0; i -= 1) {
          if (usageRecords[i].scanId === scanId && usageRecords[i].usageType === usageType) {
            usageRecords.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },

    auditLogs: {
      async create(data) {
        const log = { id: id(), userId: null, resourceId: null, metadata: null, ...data, createdAt: new Date() };
        auditLogs.push(log);
        return clone(log);
      },
      async listForUser(userId, limit = 50) {
        return auditLogs
          .filter((l) => l.userId === userId)
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, limit)
          .map(clone);
      },
    },

    config: {
      async get(key) {
        return configs.has(key) ? clone(configs.get(key)) : null;
      },
      async set(key, value) {
        configs.set(key, clone(value));
        return { key, value: clone(value), updatedAt: new Date() };
      },
    },
  };
}
