const rawApiBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:5000').trim()

export const API_BASE_URL = rawApiBase.replace(/\/+$/, '')

function deriveWsBaseUrl(): string {
  const rawWsBase = (process.env.NEXT_PUBLIC_WS_BASE_URL ?? '').trim()
  if (rawWsBase) return rawWsBase.replace(/\/+$/, '')
  if (!API_BASE_URL) return ''
  if (/^https:\/\//i.test(API_BASE_URL)) return API_BASE_URL.replace(/^https:/i, 'wss:')
  if (/^http:\/\//i.test(API_BASE_URL)) return API_BASE_URL.replace(/^http:/i, 'ws:')
  return API_BASE_URL
}

export const WS_BASE_URL = deriveWsBaseUrl()
