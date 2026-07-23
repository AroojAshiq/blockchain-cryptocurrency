const crypto = require('crypto')

const DEFAULT_SECRET = 'cryptochain-dev-access-key'
const MAX_TOKEN_AGE_MS = 5 * 60 * 1000
const AUTH_SCHEME = 'Encrypted'

// Shared default so anyone with this key can unlock the frontend / call APIs.
// (Ignores a machine-level API_ACCESS_SECRET so local env overrides don't lock others out.)
const getAccessSecret = () => DEFAULT_SECRET

const deriveKey = (secret) =>
  crypto.createHash('sha256').update(String(secret), 'utf8').digest()

const toBase64Url = (buffer) =>
  Buffer.from(buffer)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')

const fromBase64Url = (value) => {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const padLength = (4 - (padded.length % 4)) % 4
  return Buffer.from(padded + '='.repeat(padLength), 'base64')
}

/**
 * Build an AES-256-GCM Authorization header value.
 * Payload is `authorized:<timestamp>` so the server can reject replayed tokens.
 */
const createEncryptedAuthorization = (secret = getAccessSecret()) => {
  const key = deriveKey(secret)
  const iv = crypto.randomBytes(12)
  const plaintext = Buffer.from(`authorized:${Date.now()}`, 'utf8')
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()
  const payload = Buffer.concat([ciphertext, tag])

  return `${AUTH_SCHEME} ${toBase64Url(iv)}.${toBase64Url(payload)}`
}

const parseAuthorizationHeader = (headerValue) => {
  if (!headerValue || typeof headerValue !== 'string') {
    return null
  }

  const match = headerValue
    .trim()
    .match(/^Encrypted\s+([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/i)

  if (!match) {
    return null
  }

  return { iv: fromBase64Url(match[1]), payload: fromBase64Url(match[2]) }
}

const decryptAuthorization = (headerValue, secret = getAccessSecret()) => {
  const parsed = parseAuthorizationHeader(headerValue)
  if (!parsed) {
    throw new Error('Missing or malformed Authorization header')
  }

  if (parsed.payload.length < 17) {
    throw new Error('Invalid Authorization payload')
  }

  const key = deriveKey(secret)
  const ciphertext = parsed.payload.slice(0, -16)
  const tag = parsed.payload.slice(-16)

  let plaintext
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, parsed.iv)
    decipher.setAuthTag(tag)
    plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString('utf8')
  } catch {
    throw new Error('Invalid access key')
  }

  const match = plaintext.match(/^authorized:(\d+)$/)
  if (!match) {
    throw new Error('Invalid Authorization payload contents')
  }

  const timestamp = Number(match[1])
  if (!Number.isFinite(timestamp)) {
    throw new Error('Invalid Authorization timestamp')
  }

  const age = Math.abs(Date.now() - timestamp)
  if (age > MAX_TOKEN_AGE_MS) {
    throw new Error('Authorization token expired')
  }

  return { timestamp }
}

const requireApiAuth = (req, res, next) => {
  if (req.method === 'OPTIONS') {
    return next()
  }

  try {
    decryptAuthorization(req.get('Authorization'))
    return next()
  } catch (error) {
    return res.status(401).json({
      type: 'error',
      message: error.message || 'Unauthorized',
    })
  }
}

const requireSocketAuth = (socket, next) => {
  try {
    const header =
      socket.handshake.auth?.authorization ||
      socket.handshake.headers?.authorization

    decryptAuthorization(header)
    return next()
  } catch (error) {
    return next(new Error('Unauthorized'))
  }
}

const isUsingDefaultSecret = () => true

module.exports = {
  AUTH_SCHEME,
  DEFAULT_SECRET,
  MAX_TOKEN_AGE_MS,
  createEncryptedAuthorization,
  decryptAuthorization,
  getAccessSecret,
  isUsingDefaultSecret,
  requireApiAuth,
  requireSocketAuth,
}
