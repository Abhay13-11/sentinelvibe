import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import { createPinnedLookup, validateTargetUrl } from './ssrfGuard.js';
import { Errors } from '../lib/errors.js';

const MAX_BODY_BYTES = 256 * 1024;
const MAX_REDIRECTS = 5;

function singleRequest({ url, pinnedIp, family, method = 'GET', headers = {}, timeoutMs = 10000 }) {
  return new Promise((resolve, reject) => {
    const isHttps = url.protocol === 'https:';
    const transport = isHttps ? https : http;
    let settled = false;

    const finish = (fn, arg) => {
      if (settled) return;
      settled = true;
      fn(arg);
    };

    const req = transport.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method,
        headers: {
          'User-Agent': 'SentinelVibe-PassiveScanner/1.0 (+authorized-assessment)',
          Accept: 'text/html,application/json,text/plain,*/*;q=0.5',
          ...headers,
        },
        lookup: createPinnedLookup(pinnedIp, family),
        timeout: timeoutMs,
        servername: isHttps ? url.hostname : undefined,
        rejectUnauthorized: true,
      },
      (res) => {
        const chunks = [];
        let total = 0;

        res.on('data', (chunk) => {
          total += chunk.length;
          if (total <= MAX_BODY_BYTES) {
            chunks.push(chunk);
          } else {
            res.destroy();
          }
        });

        res.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf8');
          const setCookies = Array.isArray(res.headers['set-cookie'])
            ? res.headers['set-cookie']
            : res.headers['set-cookie']
              ? [res.headers['set-cookie']]
              : [];
          finish(resolve, {
            url: url.toString(),
            statusCode: res.statusCode || 0,
            headers: { ...res.headers },
            setCookies,
            body,
            truncated: total > MAX_BODY_BYTES,
          });
        });

        res.on('close', () => {
          if (!settled) {
            finish(resolve, {
              url: url.toString(),
              statusCode: res.statusCode || 0,
              headers: { ...res.headers },
              setCookies: Array.isArray(res.headers['set-cookie']) ? res.headers['set-cookie'] : [],
              body: Buffer.concat(chunks).toString('utf8'),
              truncated: total > MAX_BODY_BYTES,
            });
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(Errors.badRequest('Target request timed out.', 'SCAN_TIMEOUT'));
    });
    req.on('error', (err) => finish(reject, err));
    req.end();
  });
}

export async function safeFetch(rawUrl, options = {}) {
  const {
    method = 'GET',
    headers = {},
    timeoutMs = 10000,
    maxRedirects = MAX_REDIRECTS,
    followRedirects = true,
    ssrfOptions = {},
  } = options;

  let currentUrl = rawUrl;
  const redirectChain = [];

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const validated = await validateTargetUrl(currentUrl, ssrfOptions);
    const res = await singleRequest({
      url: validated.url,
      pinnedIp: validated.pinnedIp,
      family: validated.family,
      method,
      headers,
      timeoutMs,
    });

    const isRedirect = [301, 302, 303, 307, 308].includes(res.statusCode);
    const location = res.headers.location;
    if (followRedirects && isRedirect && location) {
      if (hop === maxRedirects) {
        throw Errors.badRequest('Target exceeded maximum redirect limit.', 'TOO_MANY_REDIRECTS');
      }
      const nextUrl = new URL(location, validated.url).toString();
      redirectChain.push({ from: validated.url.toString(), to: nextUrl, statusCode: res.statusCode });
      currentUrl = nextUrl;
      continue;
    }

    return { ...res, redirectChain, finalUrl: validated.url.toString(), pinnedIp: validated.pinnedIp };
  }

  throw Errors.badRequest('Target exceeded maximum redirect limit.', 'TOO_MANY_REDIRECTS');
}

export async function inspectTls(rawUrl, options = {}) {
  const { timeoutMs = 8000, ssrfOptions = {} } = options;
  const validated = await validateTargetUrl(rawUrl, ssrfOptions);
  if (validated.url.protocol !== 'https:') {
    return { supported: false, reason: 'Target uses plaintext HTTP.' };
  }

  return new Promise((resolve) => {
    const port = Number(validated.url.port) || 443;
    const socket = tls.connect(
      {
        host: validated.url.hostname,
        port,
        servername: validated.url.hostname,
        lookup: createPinnedLookup(validated.pinnedIp, validated.family),
        rejectUnauthorized: false, // We explicitly inspect authorizationError to report findings
        timeout: timeoutMs,
      },
      () => {
        const cert = socket.getPeerCertificate();
        const protocol = socket.getProtocol();
        const cipher = socket.getCipher();
        const authorized = socket.authorized;
        const authorizationError = socket.authorizationError ? String(socket.authorizationError) : null;
        socket.end();
        resolve({
          supported: true,
          authorized,
          authorizationError,
          protocol,
          cipher: cipher ? { name: cipher.name, version: cipher.version } : null,
          subject: cert?.subject?.CN || null,
          issuer: cert?.issuer?.CN || cert?.issuer?.O || null,
          validFrom: cert?.valid_from || null,
          validTo: cert?.valid_to || null,
          subjectAltName: cert?.subjectaltname || null,
        });
      }
    );
    socket.on('timeout', () => {
      socket.destroy();
      resolve({ supported: false, reason: 'TLS handshake timed out.' });
    });
    socket.on('error', (err) => {
      resolve({ supported: false, reason: err.code || 'TLS_ERROR' });
    });
  });
}
