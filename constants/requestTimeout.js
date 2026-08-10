export const API_REQUEST_TIMEOUT = 30 * 60 * 1000
export const TIMEOUT = API_REQUEST_TIMEOUT

export function resolveApiRequestTimeout(timeout) {
  const value = Number(timeout)
  return Number.isFinite(value) && value > API_REQUEST_TIMEOUT ? value : API_REQUEST_TIMEOUT
}
