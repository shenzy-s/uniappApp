import { SERVICE_ENDPOINTS } from '../constants/app'

export const SERVICE_ENDPOINT_FAILOVER_TTL = 5 * 60 * 1000

const serviceStates = new Map()

function normalizeService(service = 'erp') {
  return String(service || 'erp').trim().toLowerCase() === 'agent' ? 'agent' : 'erp'
}

function endpointCandidates(service = 'erp') {
  const key = normalizeService(service)
  const values = SERVICE_ENDPOINTS?.[key]
  return Array.isArray(values) ? values.filter(Boolean).map((value) => String(value).replace(/\/$/, '')) : []
}

function stateFor(service) {
  const key = normalizeService(service)
  if (!serviceStates.has(key)) serviceStates.set(key, { index: 0, fallbackUntil: 0 })
  const state = serviceStates.get(key)
  if (state.index > 0 && state.fallbackUntil > 0 && Date.now() >= state.fallbackUntil) {
    state.index = 0
    state.fallbackUntil = 0
  }
  return state
}

function joinUrl(base, path) {
  const normalizedPath = String(path || '')
  if (!normalizedPath) return base
  return `${base}${normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`}`
}

function matchingCandidate(service, value) {
  const raw = String(value || '')
  return endpointCandidates(service).find((base) => raw === base || raw.startsWith(`${base}/`) || raw.startsWith(`${base}?`)) || ''
}

export function getServiceEndpointCandidates(service = 'erp') {
  return [...endpointCandidates(service)]
}

export function getCurrentServiceBaseUrl(service = 'erp') {
  const candidates = endpointCandidates(service)
  if (!candidates.length) return ''
  const state = stateFor(service)
  return candidates[Math.min(state.index, candidates.length - 1)]
}

export function resolveServiceUrl(service = 'erp', value = '') {
  const raw = String(value || '')
  if (/^(https?:)/i.test(raw)) {
    const matched = matchingCandidate(service, raw)
    if (matched) return joinUrl(getCurrentServiceBaseUrl(service), raw.slice(matched.length))
    return raw
  }
  if (/^(blob:|data:)/i.test(raw)) return raw
  return joinUrl(getCurrentServiceBaseUrl(service), raw)
}

export function inferServiceForUrl(value = '', fallback = 'erp') {
  const raw = String(value || '')
  if (matchingCandidate('agent', raw)) return 'agent'
  if (matchingCandidate('erp', raw)) return 'erp'
  return /^\/api\/(?:procurement|agent|sessions)(?:\/|$)/i.test(raw) ? 'agent' : normalizeService(fallback)
}

export function markServiceNetworkFailure(service = 'erp', attemptedUrl = '') {
  const candidates = endpointCandidates(service)
  const current = getCurrentServiceBaseUrl(service)
  if (candidates.length < 2 || !current) return ''
  const attempted = matchingCandidate(service, attemptedUrl)
  if (attempted && attempted !== current) return current
  const state = stateFor(service)
  const nextIndex = Math.min(state.index + 1, candidates.length - 1)
  if (nextIndex === state.index) return ''
  state.index = nextIndex
  state.fallbackUntil = Date.now() + SERVICE_ENDPOINT_FAILOVER_TTL
  return candidates[nextIndex]
}

export function markServiceSuccess(service = 'erp', responseUrl = '') {
  const current = getCurrentServiceBaseUrl(service)
  if (!current) return
  const matched = matchingCandidate(service, responseUrl)
  if (!matched || matched === current) return
  const state = stateFor(service)
  state.index = endpointCandidates(service).indexOf(matched)
  state.fallbackUntil = Date.now() + SERVICE_ENDPOINT_FAILOVER_TTL
}

export function resetServiceEndpoint(service = 'erp') {
  const state = stateFor(service)
  state.index = 0
  state.fallbackUntil = 0
}
