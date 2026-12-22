import dns from 'node:dns/promises';
import net from 'node:net';
import { Errors } from '../lib/errors.js';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata.goog',
  'metadata',
]);

const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa'];

function ipv4ToInt(ip) {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inIpv4Cidr(ipInt, baseStr, prefix) {
  const baseInt = ipv4ToInt(baseStr);
  if (baseInt === null) return false;
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

const BLOCKED_IPV4_CIDRS = [
  ['0.0.0.0', 8],         // Current network / unspecified
  ['10.0.0.0', 8],        // RFC1918 private
  ['100.64.0.0', 10],     // CGNAT (includes Alibaba metadata 100.100.100.200)
  ['127.0.0.0', 8],       // Loopback
  ['169.254.0.0', 16],    // Link-local & cloud metadata (169.254.169.254)
  ['172.16.0.0', 12],     // RFC1918 private
  ['192.0.0.0', 24],      // IETF protocol assignments
  ['192.0.2.0', 24],      // TEST-NET-1
  ['192.88.99.0', 24],    // Deprecated 6to4 relay
  ['192.168.0.0', 16],    // RFC1918 private
  ['198.18.0.0', 15],     // Benchmarking
  ['198.51.100.0', 24],   // TEST-NET-2
  ['203.0.113.0', 24],    // TEST-NET-3
  ['224.0.0.0', 4],       // Multicast
  ['240.0.0.0', 4],       // Reserved
  ['255.255.255.255', 32], // Broadcast
];

// Normalize alternative IPv4 literals (decimal integer, octal, hex, short forms)
function detectObscuredIpv4(hostname) {
  const clean = hostname.replace(/\.$/, '');
  if (/^\d+$/.test(clean)) {
    const num = Number(clean);
    if (num >= 0 && num <= 0xffffffff) {
      return `${(num >>> 24) & 255}.${(num >>> 16) & 255}.${(num >>> 8) & 255}.${num & 255}`;
    }
  }
  if (/^0x[0-9a-f]+$/i.test(clean)) {
    const num = Number.parseInt(clean, 16);
    if (num >= 0 && num <= 0xffffffff) {
      return `${(num >>> 24) & 255}.${(num >>> 16) & 255}.${(num >>> 8) & 255}.${num & 255}`;
    }
  }
  // Check dotted octal/hex/short IPv4 forms like 127.1 or 0177.0.0.1 or 0x7f.0.0.1
  if (/^(?:0x[0-9a-f]+|\d+)(?:\.(?:0x[0-9a-f]+|\d+)){1,3}$/i.test(clean)) {
    const rawParts = clean.split('.');
    const nums = rawParts.map((part) => {
      if (/^0x/i.test(part)) return Number.parseInt(part, 16);
      if (/^0\d+$/.test(part)) return Number.parseInt(part, 8);
      return Number.parseInt(part, 10);
    });
    if (nums.some((n) => !Number.isInteger(n) || n < 0)) return null;
    if (nums.length === 4 && nums.every((n) => n <= 255)) return nums.join('.');
    if (nums.length === 2 && nums[0] <= 255 && nums[1] <= 0xffffff) {
      return `${nums[0]}.${(nums[1] >>> 16) & 255}.${(nums[1] >>> 8) & 255}.${nums[1] & 255}`;
    }
    if (nums.length === 3 && nums[0] <= 255 && nums[1] <= 255 && nums[2] <= 0xffff) {
      return `${nums[0]}.${nums[1]}.${(nums[2] >>> 8) & 255}.${nums[2] & 255}`;
    }
  }
  return null;
}

function expandIpv6(rawIp) {
  const ip = rawIp.toLowerCase().split('%')[0];
  // Handle embedded IPv4 suffix (e.g. ::ffff:127.0.0.1)
  const lastColon = ip.lastIndexOf(':');
  if (lastColon !== -1 && ip.includes('.')) {
    const v4Part = ip.slice(lastColon + 1);
    const v4Int = ipv4ToInt(v4Part);
    if (v4Int === null) return null;
    const hi = ((v4Int >>> 16) & 0xffff).toString(16);
    const lo = (v4Int & 0xffff).toString(16);
    return expandIpv6(`${ip.slice(0, lastColon)}:${hi}:${lo}`);
  }
  const halves = ip.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && left.length !== 8) return null;
  if (halves.length === 2 && missing < 0) return null;
  const groups = halves.length === 2 ? [...left, ...Array(missing).fill('0'), ...right] : left;
  if (groups.length !== 8) return null;
  const parsed = groups.map((g) => Number.parseInt(g, 16));
  if (parsed.some((n) => Number.isNaN(n) || n < 0 || n > 0xffff)) return null;
  return parsed;
}

export function isBlockedIp(rawIp, { allowLoopback = false } = {}) {
  const ip = String(rawIp || '').trim().replace(/^\[|\]$/g, '');
  const family = net.isIP(ip);

  if (family === 4) {
    const ipInt = ipv4ToInt(ip);
    if (ipInt === null) return { blocked: true, reason: 'Invalid IPv4 address.' };
    if (allowLoopback && inIpv4Cidr(ipInt, '127.0.0.0', 8)) {
      return { blocked: false, ip, family: 4 };
    }
    for (const [base, prefix] of BLOCKED_IPV4_CIDRS) {
      if (inIpv4Cidr(ipInt, base, prefix)) {
        return { blocked: true, reason: `Blocked non-public IPv4 range (${base}/${prefix}).` };
      }
    }
    return { blocked: false, ip, family: 4 };
  }

  if (family === 6) {
    const groups = expandIpv6(ip);
    if (!groups) return { blocked: true, reason: 'Invalid IPv6 address.' };
    const isUnspecified = groups.every((g) => g === 0);
    const isLoopback = groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1;
    if (isUnspecified) return { blocked: true, reason: 'Blocked unspecified IPv6 address (::).' };
    if (isLoopback) {
      if (allowLoopback) return { blocked: false, ip, family: 6 };
      return { blocked: true, reason: 'Blocked loopback IPv6 address (::1).' };
    }
    // IPv4-mapped IPv6 (::ffff:0:0/96)
    const isV4Mapped =
      groups[0] === 0 &&
      groups[1] === 0 &&
      groups[2] === 0 &&
      groups[3] === 0 &&
      groups[4] === 0 &&
      groups[5] === 0xffff;
    if (isV4Mapped) {
      const a = (groups[6] >>> 8) & 0xff;
      const b = groups[6] & 0xff;
      const c = (groups[7] >>> 8) & 0xff;
      const d = groups[7] & 0xff;
      return isBlockedIp(`${a}.${b}.${c}.${d}`, { allowLoopback });
    }
    // Unique local addresses (fc00::/7)
    if ((groups[0] & 0xfe00) === 0xfc00) {
      return { blocked: true, reason: 'Blocked unique-local IPv6 address (fc00::/7).' };
    }
    // Link-local (fe80::/10)
    if ((groups[0] & 0xffc0) === 0xfe80) {
      return { blocked: true, reason: 'Blocked link-local IPv6 address (fe80::/10).' };
    }
    // Multicast (ff00::/8)
    if ((groups[0] & 0xff00) === 0xff00) {
      return { blocked: true, reason: 'Blocked multicast IPv6 address (ff00::/8).' };
    }
    // Documentation (2001:db8::/32)
    if (groups[0] === 0x2001 && groups[1] === 0x0db8) {
      return { blocked: true, reason: 'Blocked documentation IPv6 range (2001:db8::/32).' };
    }
    // NAT64 well-known prefix (64:ff9b::/96) - check embedded IPv4
    if (
      groups[0] === 0x0064 &&
      groups[1] === 0xff9b &&
      groups[2] === 0 &&
      groups[3] === 0 &&
      groups[4] === 0 &&
      groups[5] === 0
    ) {
      const a = (groups[6] >>> 8) & 0xff;
      const b = groups[6] & 0xff;
      const c = (groups[7] >>> 8) & 0xff;
      const d = groups[7] & 0xff;
      return isBlockedIp(`${a}.${b}.${c}.${d}`, { allowLoopback });
    }
    return { blocked: false, ip, family: 6 };
  }

  return { blocked: true, reason: 'Unrecognized IP address format.' };
}

export function normalizeHostnamePort(urlObj) {
  const host = urlObj.hostname.toLowerCase().replace(/\.$/, '');
  const isDefaultPort =
    !urlObj.port ||
    (urlObj.protocol === 'http:' && urlObj.port === '80') ||
    (urlObj.protocol === 'https:' && urlObj.port === '443');
  return isDefaultPort ? host : `${host}:${urlObj.port}`;
}

export function parseAndValidateUrlSyntax(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw Errors.badRequest('Invalid target URL format.', 'SSRF_INVALID_URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw Errors.badRequest('Only HTTP and HTTPS protocols are permitted.', 'SSRF_BLOCKED_PROTOCOL');
  }
  if (url.username || url.password) {
    throw Errors.badRequest('URLs containing embedded credentials are not permitted.', 'SSRF_BLOCKED_CREDENTIALS');
  }
  if (!url.hostname) {
    throw Errors.badRequest('Target URL must specify a hostname.', 'SSRF_INVALID_URL');
  }
  return url;
}

export async function validateTargetUrl(rawUrl, options = {}) {
  const {
    expectedScope = null,
    allowLocalTestTargets = false,
    nodeEnv = process.env.NODE_ENV || 'development',
    resolver = (hostname) => dns.lookup(hostname, { all: true, verbatim: true }),
  } = options;

  // Hard safety guard: never allow local test bypass in production
  const permitLoopback = Boolean(allowLocalTestTargets && nodeEnv !== 'production');
  const url = parseAndValidateUrlSyntax(rawUrl);
  const hostname = url.hostname.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');

  // Scope authorization check (exact hostname or hostname:port; no wildcards)
  if (expectedScope) {
    const scopeLower = expectedScope.toLowerCase().replace(/\.$/, '');
    const actualWithPort = normalizeHostnamePort(url);
    const actualBare = hostname;
    const scopeMatches = scopeLower.includes(':')
      ? actualWithPort === scopeLower
      : actualBare === scopeLower;
    if (!scopeMatches) {
      throw Errors.forbidden(
        `Target host "${actualWithPort}" is outside the authorized project scope "${expectedScope}".`,
        'OUT_OF_SCOPE'
      );
    }
  }

  // Block known localhost/metadata hostnames unless explicit local test target mode
  if (!permitLoopback) {
    if (BLOCKED_HOSTNAMES.has(hostname) || BLOCKED_SUFFIXES.some((s) => hostname.endsWith(s))) {
      throw Errors.forbidden(`Target hostname "${hostname}" is blocked by SSRF policy.`, 'SSRF_BLOCKED_HOST');
    }
  }

  // Check literal IP or obfuscated IPv4 encodings
  const obscuredV4 = detectObscuredIpv4(hostname);
  const literalCandidate = obscuredV4 || hostname;
  if (net.isIP(literalCandidate)) {
    const check = isBlockedIp(literalCandidate, { allowLoopback: permitLoopback });
    if (check.blocked) {
      throw Errors.forbidden(check.reason, 'SSRF_BLOCKED_IP');
    }
    return {
      url,
      hostname,
      pinnedIp: literalCandidate,
      family: net.isIP(literalCandidate),
      resolvedAddresses: [{ address: literalCandidate, family: net.isIP(literalCandidate) }],
    };
  }

  // Resolve DNS pre-flight and verify ALL returned records
  let records;
  try {
    records = await resolver(hostname);
  } catch {
    throw Errors.badRequest(`Unable to resolve hostname "${hostname}".`, 'DNS_RESOLUTION_FAILED');
  }
  if (!Array.isArray(records) || records.length === 0) {
    throw Errors.badRequest(`Hostname "${hostname}" returned no DNS records.`, 'DNS_NO_RECORDS');
  }

  for (const rec of records) {
    const check = isBlockedIp(rec.address, { allowLoopback: permitLoopback });
    if (check.blocked) {
      throw Errors.forbidden(
        `Resolved address for "${hostname}" is blocked: ${check.reason}`,
        'SSRF_BLOCKED_IP'
      );
    }
  }

  return {
    url,
    hostname,
    pinnedIp: records[0].address,
    family: records[0].family || net.isIP(records[0].address) || 4,
    resolvedAddresses: records,
  };
}

// Create a custom dns.lookup function pinned to the validated IP (defeats DNS rebinding)
export function createPinnedLookup(pinnedIp, family) {
  return (_hostname, opts, callback) => {
    const cb = typeof opts === 'function' ? opts : callback;
    if (opts && typeof opts === 'object' && opts.all) {
      return process.nextTick(() => cb(null, [{ address: pinnedIp, family }]));
    }
    return process.nextTick(() => cb(null, pinnedIp, family));
  };
}
