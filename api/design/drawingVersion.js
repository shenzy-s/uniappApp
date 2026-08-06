import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
}

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      result[key] = value
    }
    return result
  }, {})
}

function successResponse(response, defaults = {}) {
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    message: messageText(response?.msg || response?.message, 'success'),
    ...defaults,
    ...response,
  }
}

function failureResponse(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: messageText(error?.message, fallback),
    ...defaults,
  }
}

async function executeRequest(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return successResponse(response, defaults)
  } catch (error) {
    return failureResponse(error, fallback, defaults)
  }
}

// Formal part-drawing version history. Only approved drawings become versions;
// pending and rejected ones exist solely as change records.
export const designDrawingVersionApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/design/drawing-version/list', cleanQuery(query)),
      '加载图纸版本失败',
      { data: { rows: [], total: 0 } }
    )
  },

  detail(drawingId) {
    return executeRequest(
      () => http.get(`/design/drawing-version/${encodeURIComponent(drawingId)}`),
      '加载图纸版本记录失败',
      { data: null }
    )
  },

  compare(fromVersionId, toVersionId) {
    return executeRequest(
      () => http.get('/design/drawing-version/compare', {
        fromVersionId,
        toVersionId,
      }),
      '版本对比失败',
      { data: null }
    )
  },
}

export function drawingVersionPreviewPath(versionId) {
  return `/design/drawing-version/${encodeURIComponent(versionId)}/preview`
}

export function drawingVersionDownloadPath(versionId) {
  return `/design/drawing-version/${encodeURIComponent(versionId)}/download`
}
