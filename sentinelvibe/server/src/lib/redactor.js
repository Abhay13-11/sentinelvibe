// Comprehensive secret, token, cookie, and PII redaction (PRD 16.6 & 16.8)

const SECRET_PATTERNS = [
  { name: 'gemini_key', regex: /\bAIza[0-9A-Za-z\-_]{20,}\b/g },
  { name: 'openai_key', regex: /\bsk-[0-9A-Za-z\-_]{20,}\b/g },
  { name: 'github_token', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{20,}\b/g },
  { name: 'aws_access_key', regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { name: 'jwt', regex: /\beyJ[0-9A-Za-z\-_]{10,}\.eyJ[0-9A-Za-z\-_]{10,}\.[0-9A-Za-z\-_]{10,}\b/g },
  { name: 'bearer_token', regex: /(Bearer\s+)[0-9A-Za-z\-._~+/]+=*/gi, replace: '$1[REDACTED]' },
  { name: 'private_key', regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g },
  {
    name: 'generic_kv_secret',
    regex: /((?:[A-Za-z0-9_]*(?:api[_-]?key|secret|password|passwd|access[_-]?token|auth[_-]?token|refresh[_-]?token|session[_-]?id|client[_-]?secret|private[_-]?key|database[_-]?url|db[_-]?pass)[A-Za-z0-9_]*)\s*[:=]\s*["']?)([^\r\n"'&;,}]+)/gi,
    replace: '$1[REDACTED]',
  },
  {
    name: 'email',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replace: '[REDACTED_EMAIL]',
  },
  {
    name: 'url_creds',
    regex: /([a-z][a-z0-9+.-]*:\/\/)([^:/\s]+):([^@/\s]+)@/gi,
    replace: '$1[REDACTED]:[REDACTED]@',
  },
];

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'token',
  'tokenhash',
  'token_hash',
  'secret',
  'session_secret',
  'apikey',
  'api_key',
  'gemini_api_key',
  'zap_api_key',
  'authorization',
  'cookie',
  'set-cookie',
  'x-csrf-token',
  'database_url',
]);

export function redactString(input) {
  if (typeof input !== 'string') return input;
  let output = input;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern.regex, pattern.replace || '[REDACTED]');
  }
  return output;
}

export function redactCookieHeader(cookieStr) {
  if (typeof cookieStr !== 'string') return cookieStr;
  return cookieStr
    .split(';')
    .map((part, idx) => {
      const eq = part.indexOf('=');
      if (eq === -1) return part.trim();
      const name = part.slice(0, eq).trim();
      // For Set-Cookie preserve attribute flags (Path, HttpOnly, Secure, SameSite, etc.)
      if (idx > 0 && /^(path|domain|expires|max-age|samesite|secure|httponly|partitioned)$/i.test(name)) {
        return part.trim();
      }
      if (idx === 0) {
        return `${name}=[REDACTED]`;
      }
      return `${name}=[REDACTED]`;
    })
    .join('; ');
}

export function redactValue(value, depth = 0) {
  if (depth > 8) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactString(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      const lower = key.toLowerCase();
      if (lower === 'set-cookie' || lower === 'cookie' || lower === 'rawcookie') {
        out[key] = Array.isArray(val) ? val.map(redactCookieHeader) : redactCookieHeader(String(val));
      } else if (SENSITIVE_KEYS.has(lower)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactValue(val, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}
