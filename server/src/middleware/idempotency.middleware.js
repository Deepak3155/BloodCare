const crypto = require('crypto');

const seenKeys = new Map();
const TTL_MS = 5 * 60 * 1000;
const MAX_KEYS = 5000;

function pruneExpired(now) {
  if (seenKeys.size <= MAX_KEYS / 2) return;
  for (const [k, entry] of seenKeys.entries()) {
    if (entry.expiresAt <= now) {
      seenKeys.delete(k);
    }
  }
  while (seenKeys.size >= MAX_KEYS) {
    const oldestKey = seenKeys.keys().next().value;
    if (!oldestKey) break;
    seenKeys.delete(oldestKey);
  }
}

function canonicalize(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonicalize);
  return Object.keys(value)
    .sort()
    .reduce((acc, key) => {
      acc[key] = canonicalize(value[key]);
      return acc;
    }, {});
}

function buildPayloadDigest(body) {
  if (!body || typeof body !== 'object') return '';
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(canonicalize(body)))
    .digest('hex')
    .slice(0, 12);
}

function requireIdempotencyKey(req, res, next) {
  const key = req.header('Idempotency-Key')?.trim();
  if (!key) return next();

  const actorId = req.user?.id || req.user?._id || 'anon';
  const pathOnly = (req.originalUrl || req.url || '').split('?')[0];
  const digest = buildPayloadDigest(req.body);
  const scopeKey = `${actorId}:${req.method}:${pathOnly}:${key}`;
  const now = Date.now();

  pruneExpired(now);

  const existing = seenKeys.get(scopeKey);
  if (existing && existing.expiresAt > now) {
    if (existing.digest && digest && existing.digest !== digest) {
      return res.status(422).json({
        success: false,
        message: 'Idempotency-Key reused with a different request payload.',
      });
    }

    return res.status(409).json({
      success: false,
      message: 'Duplicate dispatch transition ignored (Idempotency-Key already processed).',
      status: existing.status,
    });
  }

  seenKeys.set(scopeKey, {
    digest,
    status: 'IN_FLIGHT',
    expiresAt: now + TTL_MS,
  });

  res.on('finish', () => {
    const current = seenKeys.get(scopeKey);
    if (!current) return;
    if (res.statusCode >= 500) {
      seenKeys.delete(scopeKey);
    } else {
      seenKeys.set(scopeKey, {
        ...current,
        status: res.statusCode,
      });
    }
  });

  res.on('close', () => {
    if (!res.writableEnded) {
      const current = seenKeys.get(scopeKey);
      if (current?.status === 'IN_FLIGHT') {
        seenKeys.delete(scopeKey);
      }
    }
  });

  return next();
}

module.exports = { requireIdempotencyKey };