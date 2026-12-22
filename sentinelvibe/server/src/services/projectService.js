import { Errors } from '../lib/errors.js';

function summarizeVerification(verifications = []) {
  const active = verifications.find((v) => v.verifiedAt && !v.revokedAt);
  if (active) {
    return {
      isVerified: true,
      status: 'VERIFIED',
      method: active.verificationMethod,
      verifiedHostname: active.verifiedHostname,
      verifiedAt: active.verifiedAt,
    };
  }
  const latest = verifications[0];
  if (latest && latest.revokedAt) {
    return { isVerified: false, status: 'REVOKED', method: latest.verificationMethod, verifiedHostname: latest.verifiedHostname, revokedAt: latest.revokedAt };
  }
  if (latest && !latest.verifiedAt && latest.expiresAt > new Date()) {
    return { isVerified: false, status: 'PENDING', method: latest.verificationMethod, verifiedHostname: latest.verifiedHostname, expiresAt: latest.expiresAt };
  }
  if (latest && !latest.verifiedAt && latest.expiresAt <= new Date()) {
    return { isVerified: false, status: 'EXPIRED', method: latest.verificationMethod, verifiedHostname: latest.verifiedHostname };
  }
  return { isVerified: false, status: 'UNVERIFIED', method: null, verifiedHostname: null };
}

function formatProject(project) {
  const verification = summarizeVerification(project.verifications);
  const lastScan = project.scans?.[0] || null;
  return {
    id: project.id,
    name: project.name,
    primaryDomain: project.primaryDomain,
    status: project.status,
    verification,
    lastScanDate: lastScan?.createdAt || null,
    lastScanStatus: lastScan?.status || null,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    ...(project.scans ? { recentScans: project.scans } : {}),
  };
}

export function createProjectService({ store, audit }) {
  return {
    async createProject(userId, { name, primaryDomain }) {
      const project = await store.projects.create({
        userId,
        name,
        primaryDomain,
        status: 'ACTIVE',
      });
      await audit?.({
        userId,
        action: 'PROJECT_CREATED',
        resourceType: 'project',
        resourceId: project.id,
        metadata: { primaryDomain },
      });
      return formatProject({ ...project, verifications: [], scans: [] });
    },

    async listProjects(userId) {
      const projects = await store.projects.findManyByUser(userId);
      return projects.map(formatProject);
    },

    async getProject(userId, projectId) {
      const project = await store.projects.findByIdForUser(projectId, userId);
      if (!project) {
        throw Errors.notFound('Project not found.', 'PROJECT_NOT_FOUND');
      }
      return formatProject(project);
    },

    async deleteProject(userId, projectId) {
      const deleted = await store.projects.deleteForUser(projectId, userId);
      if (!deleted) {
        throw Errors.notFound('Project not found.', 'PROJECT_NOT_FOUND');
      }
      await audit?.({
        userId,
        action: 'PROJECT_DELETED',
        resourceType: 'project',
        resourceId: projectId,
      });
      return { deleted: true };
    },
  };
}

export { summarizeVerification };
