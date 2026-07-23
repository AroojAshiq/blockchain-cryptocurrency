import API_URL from '../config'

const STORAGE_KEY = 'cryptochain.accessSecret'
const AUTH_SCHEME = 'Encrypted'
const DEFAULT_SECRET = 'cryptochain-dev-access-key'

const textEncoder = new TextEncoder()

const toBase64Url = (bytes) => {
  let binary = ''
  const view = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes
  view.forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

const deriveAesKey = async (secret) => {
  const hash = await window.crypto.subtle.digest(
    'SHA-256',
    textEncoder.encode(String(secret)),
  )

  return window.crypto.subtle.importKey(
    'raw',
    hash,
    { name: 'AES-GCM' },
    false,
    ['encrypt'],
  )
}

export const getStoredAccessSecret = () =>
  sessionStorage.getItem(STORAGE_KEY)

export const setStoredAccessSecret = (secret) => {
  sessionStorage.setItem(STORAGE_KEY, secret)
}

export const clearStoredAccessSecret = () => {
  sessionStorage.removeItem(STORAGE_KEY)
}

export const getDefaultAccessSecret = () => DEFAULT_SECRET

export const fetchAuthInfo = async () => {
  const response = await fetch(`${API_URL}/api/auth/info`)
  if (!response.ok) {
    return { usingDefault: false, defaultKey: null }
  }
  return response.json()
}

export const createEncryptedAuthorization = async (secret) => {
  const accessSecret = secret || getStoredAccessSecret()
  if (!accessSecret) {
    throw new Error('Access key required')
  }

  const key = await deriveAesKey(accessSecret)
  const iv = window.crypto.getRandomValues(new Uint8Array(12))
  const plaintext = textEncoder.encode(`authorized:${Date.now()}`)
  const payload = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintext,
  )

  return `${AUTH_SCHEME} ${toBase64Url(iv)}.${toBase64Url(payload)}`
}

const notifyUnauthorized = () => {
  clearStoredAccessSecret()
  window.dispatchEvent(new CustomEvent('cryptochain:unauthorized'))
}

export const apiFetch = async (path, options = {}) => {
  const authorization = await createEncryptedAuthorization()
  const headers = {
    ...(options.headers || {}),
    Authorization: authorization,
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  })

  if (response.status === 401) {
    notifyUnauthorized()
  }

  return response
}

export const verifyAccessSecret = async (secret) => {
  const authorization = await createEncryptedAuthorization(secret)
  const response = await fetch(`${API_URL}/api/auth/verify`, {
    headers: { Authorization: authorization },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.message || 'Invalid access key')
  }

  setStoredAccessSecret(secret)
  return true
}

export const createAuthorizedSocketOptions = async () => {
  const authorization = await createEncryptedAuthorization()
  return { auth: { authorization } }
}
