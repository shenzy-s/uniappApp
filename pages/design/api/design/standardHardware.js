import { API_CODE_SUCCESS, BASE_URL, STORAGE_KEY_TOKEN } from '../../constants/app'
import { http } from '../request'

const UPLOAD_TIMEOUT = 600000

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

function absoluteUrl(path) {
  if (/^(https?:|blob:|data:)/i.test(path)) return path
  const base = String(BASE_URL || '').replace(/\/$/, '')
  const normalized = String(path || '').replace(/^\/(?:dev-api|prod-api)(?=\/)/, '')
  return `${base}${normalized.startsWith('/') ? normalized : `/${normalized}`}`
}

function parseUploadPayload(data) {
  if (typeof data !== 'string') return data || {}
  try {
    return JSON.parse(data)
  } catch (error) {
    return { message: data }
  }
}

function uploadHeader() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = { Accept: 'application/json' }
  if (normalizeText(token)) header.Authorization = `Bearer ${token}`
  return header
}

export const designStandardHardwareApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/design/standard-hardware/list', cleanQuery(query)),
      '加载厂内标准件失败',
      { rows: [], total: 0 }
    )
  },

  rename(relativePath, newFileName) {
    return executeRequest(
      () => http.put('/design/standard-hardware/rename', {
        relativePath: normalizeText(relativePath),
        newFileName: normalizeText(newFileName),
      }),
      '重命名厂内标准件失败'
    )
  },

  // relativePath goes on the query string because DELETE bodies are not
  // transmitted consistently across the uni-app platforms.
  remove(relativePath) {
    const query = `relativePath=${encodeURIComponent(normalizeText(relativePath))}`
    return executeRequest(
      () => http.delete(`/design/standard-hardware?${query}`),
      '删除厂内标准件失败'
    )
  },

  previewUrl(relativePath) {
    const value = normalizeText(relativePath)
    if (!value) return ''
    return absoluteUrl(`/design/standard-hardware/preview?relativePath=${encodeURIComponent(value)}`)
  },

  downloadFolderUrl(relativePath) {
    const value = normalizeText(relativePath)
    if (!value) return ''
    return absoluteUrl(
      `/design/standard-hardware/download-folder?relativePath=${encodeURIComponent(value)}`
    )
  },

  // The backend requires the PRT, DWG and DXF files of one R-BZ package in a
  // single multipart request, so all three are sent through uni.uploadFile's
  // `files` array rather than one call per file.
  uploadFolder(folderName, files = []) {
    return new Promise((resolve) => {
      const packageFiles = (Array.isArray(files) ? files : [])
        .map((file) => ({ name: 'files', uri: file?.path || file?.uri || '' }))
        .filter((file) => file.uri)

      if (!packageFiles.length) {
        resolve({ code: 500, message: '请选择 PRT、DWG、DXF 三个文件', data: {} })
        return
      }

      uni.uploadFile({
        url: absoluteUrl('/design/standard-hardware/upload'),
        files: packageFiles,
        formData: { folderName: normalizeText(folderName) },
        header: uploadHeader(),
        timeout: UPLOAD_TIMEOUT,
        success: (res) => {
          const statusCode = Number(res.statusCode || 0)
          const payload = parseUploadPayload(res.data)
          if (statusCode >= 200 && statusCode < 300) {
            resolve(successResponse(payload, { data: {} }))
            return
          }
          resolve({
            code: statusCode || 500,
            message: messageText(payload?.msg || payload?.message, `上传失败 (${statusCode || '-'})`),
            data: {},
          })
        },
        fail: (error) => {
          resolve({
            code: 500,
            message: messageText(error?.errMsg, '厂内标准件上传失败'),
            data: {},
          })
        },
      })
    })
  },
}
