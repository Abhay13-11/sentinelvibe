import dns from 'node:dns/promises';
import { generateToken, hashToken, timingSafeEqualHex } from '../lib/crypto.js';
import { Errors } from '../lib/errors.js';
import { safeFetch } from '../scanner/httpClient.js';

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const DNS_RECORD_PREFIX = '_sentinelvibe.';
const WELL_KNOWN_PATH = '/.well-known/sentinelvibe-verify.txt';

export function createVerificationService({
  store,
  config = {},
  audit,
  dnsResolveTxt = (hostname) => dns.resolveTxt(hostname),
  httpFetch = safeFetch,
}) {
  return {
    async startVerification(userId, projectId, { method = 'DNS_TXT' } = {}) {
      const project = await store.projects.findByIdForUser(projectId, userId);
      if (!project) throw Errors.notFound('Project not found.', 'PROJECT_NOT_FOUND');

      const rawToken = `sv-verify-${generateToken(20)}`;
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);

      const record = await store.verifications.create({
        projectId: project.id,
        verificationMethod: method,
        tokenHash,
        verifiedHostname: project.primaryDomain,
        expiresAt,
      });

      await audit?.({
        userId,
        action: 'DOMAIN_VERIFICATION_INITIATED',
        resourceType: 'project',
        resourceId: project.id,
        metadata: { method, hostname: project.primaryDomain },
      });

      const bareHost = project.primaryDomain.split(':')[0];
      const instructions =
        method === 'DNS_TXT'
          ? {
              type: 'TXT',
              host: `${DNS_RECORD_PREFIX}${bareHost}`,
              value: rawToken,
              summary: `Add a DNS TXT record at ${DNS_RECORD_PREFIX}${bareHost} containing the exact verification token.`,
            }
          : {
              url: `https://${project.primaryDomain}${WELL_KNOWN_PATH}`,
              httpFallbackUrl: `http://${project.primaryDomain}${WELL_KNOWN_PATH}`,
              content: rawToken,
              summary: `Host the exact token at ${WELL_KNOWN_PATH} on ${project.primaryDomain}.`,
            };

      return {
        verificationId: record.id,
        method,
        hostname: project.primaryDomain,
        token: rawToken,
        expiresAt,
        instructions,
      };
    },

    async getStatus(userId, projectId) {
      const project = await store.projects.findByIdForUser(projectId, userId);
      if (!project) throw Errors.notFound('Project not found.', 'PROJECT_NOT_FOUND');

      const active = await store.verifications.findActiveVerified(project.id, project.primaryDomain);
      if (active) {
        return {
          isVerified: true,
          status: 'VERIFIED',
          method: active.verificationMethod,
          hostname: active.verifiedHostname,
          verifiedAt: active.verifiedAt,
        };
      }
      const latest = await store.verifications.findLatestForProject(project.id);
      if (!latest) return { isVerified: false, status: 'UNVERIFIED', hostname: project.primaryDomain };
      if (latest.revokedAt) return { isVerified: false, status: 'REVOKED', hostname: latest.verifiedHostname, revokedAt: latest.revokedAt };
      if (latest.expiresAt <= new Date()) return { isVerified: false, status: 'EXPIRED', hostname: latest.verifiedHostname };
      return {
        isVerified: false,
        status: 'PENDING',
        method: latest.verificationMethod,
        hostname: latest.verifiedHostname,
        expiresAt: latest.expiresAt,
      };
    },

    async completeVerification(userId, projectId, { token } = {}) {
      const project = await store.projects.findByIdForUser(projectId, userId);
      if (!project) throw Errors.notFound('Project not found.', 'PROJECT_NOT_FOUND');

      const latest = await store.verifications.findLatestForProject(project.id);
      if (!latest) throw Errors.badRequest('No verification challenge exists for this project.', 'VERIFICATION_NOT_STARTED');
      if (latest.revokedAt) throw Errors.badRequest('Verification challenge has been revoked. Start a new one.', 'VERIFICATION_REVOKED');
      if (latest.verifiedAt) {
        return { verified: true, hostname: latest.verifiedHostname, verifiedAt: latest.verifiedAt };
      }
      if (latest.expiresAt <= new Date()) {
        throw Errors.badRequest('Verification token has expired. Start a new challenge.', 'VERIFICATION_EXPIRED');
      }

      let observedValues = [];
      if (latest.verificationMethod === 'DNS_TXT') {
        const bareHost = latest.verifiedHostname.split(':')[0];
        try {
          const records = await dnsResolveTxt(`${DNS_RECORD_PREFIX}${bareHost}`);
          observedValues = records.map((chunks) => (Array.isArray(chunks) ? chunks.join('') : String(chunks)).trim());
        } catch {
          throw Errors.badRequest('Could not find DNS TXT verification record.', 'VERIFICATION_DNS_NOT_FOUND');
        }
      } else {
        const ssrfOptions = {
          expectedScope: latest.verifiedHostname,
          allowLocalTestTargets: config.ALLOW_LOCAL_TEST_TARGETS,
          nodeEnv: config.NODE_ENV,
        };
        const scheme = config.ALLOW_LOCAL_TEST_TARGETS && config.NODE_ENV !== 'production' ? 'http' : 'https';
        try {
          const res = await httpFetch(`${scheme}://${latest.verifiedHostname}${WELL_KNOWN_PATH}`, {
            method: 'GET',
            timeoutMs: 8000,
            followRedirects: false,
            ssrfOptions,
          });
          if (res.statusCode !== 200) {
            throw Errors.badRequest(`Well-known verification URL returned HTTP ${res.statusCode}.`, 'VERIFICATION_HTTP_FAILED');
          }
          observedValues = [String(res.body || '').trim()];
        } catch (err) {
          if (err.isOperational) throw err;
          throw Errors.badRequest('Unable to retrieve HTTP verification token.', 'VERIFICATION_HTTP_FAILED');
        }
      }

      // Check hashed match against the stored tokenHash (never assumes plaintext token stored)
      const matched = observedValues.some((val) => {
        if (!val) return false;
        const candidateHash = hashToken(val);
        if (token && !timingSafeEqualHex(hashToken(token), latest.tokenHash)) return false;
        return timingSafeEqualHex(candidateHash, latest.tokenHash);
      });

      if (!matched) {
        throw Errors.badRequest('Observed verification token does not match the active challenge.', 'VERIFICATION_TOKEN_MISMATCH');
      }

      const verifiedAt = new Date();
      await store.verifications.update(latest.id, { verifiedAt });
      await audit?.({
        userId,
        action: 'DOMAIN_VERIFICATION_COMPLETED',
        resourceType: 'project',
        resourceId: project.id,
        metadata: { hostname: latest.verifiedHostname, method: latest.verificationMethod },
      });
      return { verified: true, hostname: latest.verifiedHostname, verifiedAt };
    },

    async revokeVerification(userId, projectId) {
      const project = await store.projects.findByIdForUser(projectId, userId);
      if (!project) throw Errors.notFound('Project not found.', 'PROJECT_NOT_FOUND');

      await store.verifications.revokeAllForProject(project.id);
      await audit?.({
        userId,
        action: 'DOMAIN_VERIFICATION_REVOKED',
        resourceType: 'project',
        resourceId: project.id,
        metadata: { hostname: project.primaryDomain },
      });
      return { revoked: true, hostname: project.primaryDomain };
    },

    async assertAuthorizedForScan(projectId, targetHostname) {
      const active = await store.verifications.findActiveVerified(projectId, targetHostname);
      if (!active) {
        throw Errors.forbidden(
          `Domain "${targetHostname}" does not have active ownership verification.`,
          'DOMAIN_NOT_VERIFIED'
        );
      }
      return active;
    },
  };
}
