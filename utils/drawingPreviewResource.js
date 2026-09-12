import { API_CODE_SUCCESS, STORAGE_KEY_TOKEN, TIMEOUT } from '../constants/app'
import { isDxfText } from './dxfCanvas'
import { inferServiceForUrl, markServiceNetworkFailure, markServiceSuccess, resolveServiceUrl } from './serviceEndpoint'

const ERP_DRAWING_FILE_PATH_PREFIXES = ['/design/upload/', '/entrust/drawing/', '/supplier/', '/profile/']
const AGENT_ERP_PROXY_PREFIX = '/api/procurement-agent/erp/'
const AGENT_PUBLIC_DRAWING_PREFIX = '/api/procurement-agent'

function drawingPathWithoutQuery(value = '') {
  return stripDrawingPathGatewayPrefix(pathWithSearchAndHash(value)).split(/[?#]/)[0]
}

function isPurchaseDrawingProxyPath(value = '') {
  const pathname = drawingPathWithoutQuery(value)
  return /^\/purchase\/drawing\/resource\/\d+\/(?:preview|download)$/.test(pathname) ||
    /^\/entrust\/drawing\/(?:preview-file|download)\/\d+$/.test(pathname)
}

function resolvePurchaseDrawingProxyUrl(value = '') {
  const rawPath = pathWithSearchAndHash(value)
  const normalizedPath = stripDrawingPathGatewayPrefix(rawPath)
  return resolveServiceUrl('agent', `${AGENT_PUBLIC_DRAWING_PREFIX}${normalizedPath}`)
}

export function drawingAuthHeader() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  if (!token) return {}
  const authorization = `Bearer ${token}`
  return {
    Authorization: authorization,
    'x-procurement-token': authorization,
    'x-erp-token': authorization,
    'x-erp-authorization': authorization,
  }
}

function pathWithSearchAndHash(value = '') {
  try {
    const parsed = new URL(value, 'http://agent.local')
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch (_error) {
    return String(value || '')
  }
}

function stripDrawingPathGatewayPrefix(value = '') {
  return String(value || '')
    .replace(/^\/(?:dev-api|prod-api)(?=\/)/, '')
    .replace(/^\/api\/procurement-agent\/erp(?=\/)/, '')
}

function isAgentDrawingFileProxyUrl(value = '') {
  try {
    const parsed = new URL(value, 'http://agent.local')
    return parsed.pathname.startsWith(AGENT_ERP_PROXY_PREFIX) ||
      parsed.pathname.startsWith(`${AGENT_PUBLIC_DRAWING_PREFIX}/`)
  } catch (_error) {
    const raw = String(value || '')
    return raw.includes(AGENT_ERP_PROXY_PREFIX) || raw.includes(`${AGENT_PUBLIC_DRAWING_PREFIX}/`)
  }
}

export function isErpDrawingFilePath(value = '') {
  const pathname = stripDrawingPathGatewayPrefix(pathWithSearchAndHash(value)).split(/[?#]/)[0]
  return ERP_DRAWING_FILE_PATH_PREFIXES.some((prefix) => pathname === prefix.slice(0, -1) || pathname.startsWith(prefix))
}

export function resolveDrawingFileUrl(value = '', { transport = 'auto' } = {}) {
  const raw = String(value || '').trim()
  if (!raw || raw.startsWith('\\')) return ''
  if (/^(blob:|data:)/i.test(raw)) return raw
  const isHttpUrl = /^https?:\/\//i.test(raw)
  const rawPath = pathWithSearchAndHash(raw)
  const normalizedPath = stripDrawingPathGatewayPrefix(rawPath)
  if (transport === 'agent' && isPurchaseDrawingProxyPath(normalizedPath)) {
    return resolvePurchaseDrawingProxyUrl(normalizedPath)
  }
  if (transport === 'erp' && isPurchaseDrawingProxyPath(normalizedPath)) {
    return resolveServiceUrl('erp', normalizedPath)
  }
  if (isErpDrawingFilePath(normalizedPath)) {
    return resolveServiceUrl('erp', normalizedPath)
  }
  if (isAgentDrawingFileProxyUrl(raw)) {
    return resolveServiceUrl('agent', isHttpUrl ? raw : rawPath)
  }
  if (isHttpUrl) return raw
  if (/^\/api\/(?:procurement|agent|sessions)(?:\/|$)/i.test(normalizedPath)) {
    return resolveServiceUrl('agent', normalizedPath)
  }
  return resolveServiceUrl('erp', normalizedPath)
}

export function drawingResponseHeader(response = {}, headerName = '') {
  const headers = response.header || response.headers || {}
  const target = String(headerName || '').toLowerCase()
  const matchedKey = Object.keys(headers).find((key) => key.toLowerCase() === target)
  return matchedKey ? String(headers[matchedKey] || '') : ''
}

export function drawingFileNameFromDisposition(response = {}, fallback = '') {
  const disposition = drawingResponseHeader(response, 'content-disposition')
  const encoded = disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i)?.[1]
  const plain = disposition.match(/filename\s*=\s*"?([^";]+)"?/i)?.[1]
  const raw = String(encoded || plain || fallback || 'drawing-file').trim()
  try {
    return decodeURIComponent(raw)
  } catch (_error) {
    return raw
  }
}

async function fetchResponseMessage(response, label) {
  const fallback = `${label}：HTTP ${response.status}`
  try {
    const text = await response.text()
    if (!text) return fallback
    try {
      const payload = JSON.parse(text)
      const detail = Array.isArray(payload.detail) ? payload.detail.join('; ') : payload.detail
      return String(payload.msg ?? payload.message ?? detail ?? fallback)
    } catch (_error) {
      const normalized = text.trim().toLowerCase()
      return normalized.startsWith('<!doctype') || normalized.startsWith('<html') ? fallback : text
    }
  } catch (_error) {
    return fallback
  }
}

function responseDataText(data) {
  if (typeof data === 'string') return data
  if (!data) return ''
  try {
    return bytesToSingleByteText(data)
  } catch (_error) {
    return ''
  }
}

function parseDrawingErrorText(text, fallback) {
  const normalized = String(text || '').trim()
  if (!normalized) return fallback
  try {
    const payload = JSON.parse(normalized)
    const detail = Array.isArray(payload.detail) ? payload.detail.join('; ') : payload.detail
    return String(payload.msg ?? payload.message ?? detail ?? fallback)
  } catch (_error) {
    const lower = normalized.toLowerCase()
    return lower.startsWith('<!doctype') || lower.startsWith('<html') ? fallback : normalized
  }
}

function uniResponseErrorMessage(response, label) {
  const statusCode = response?.statusCode || '-'
  const fallback = `${label}：HTTP ${statusCode}`
  return parseDrawingErrorText(responseDataText(response?.data), fallback)
}

async function assertDrawingPayload(buffer, contentType = '', label = '图纸加载失败') {
  const normalizedType = String(contentType || '').toLowerCase()
  const size = buffer?.byteLength || buffer?.size || 0
  const shouldInspectText = normalizedType.includes('application/json') || normalizedType.startsWith('text/') || (
    !normalizedType.startsWith('image/') && !normalizedType.includes('pdf') && size > 0 && size < 16_384
  )
  if (!shouldInspectText) return
  const text = await drawingResourceText({ buffer, header: { 'content-type': contentType } })
  const normalized = text.trim().toLowerCase()
  if (normalizedType.includes('text/html') || normalized.startsWith('<!doctype') || normalized.startsWith('<html')) {
    throw new Error(`${label}：接口返回了页面内容，请检查预览地址或权限。`)
  }
  try {
    const payload = JSON.parse(text)
    const detail = Array.isArray(payload.detail) ? payload.detail.join('; ') : payload.detail
    if (payload.success === false || payload.code || payload.msg || payload.message || detail) {
      throw new Error(String(payload.msg ?? payload.message ?? detail ?? label))
    }
  } catch (error) {
    if (error instanceof SyntaxError) return
    throw error
  }
}

function responseHeadersObject(headers) {
  if (!headers) return {}
  if (typeof headers.forEach === 'function') {
    const result = {}
    headers.forEach((value, key) => { result[key] = value })
    return result
  }
  return headers
}

export async function fetchDrawingPreviewResource(url, { label = '图纸加载失败', transport = 'auto' } = {}) {
  const resolvedUrl = resolveDrawingFileUrl(url, { transport })
  if (!resolvedUrl) throw new Error('当前图纸缺少可预览地址')
  const fallbackUrl = transport === 'agent' ? resolveDrawingFileUrl(url, { transport: 'erp' }) : ''
  const requestUrls = [...new Set([resolvedUrl, fallbackUrl].filter(Boolean))]
  const header = drawingAuthHeader()
  const service = inferServiceForUrl(resolvedUrl, transport === 'agent' ? 'agent' : 'erp')
  // #ifdef H5
  if (typeof fetch === 'function') {
    let lastError = null
    for (let requestIndex = 0; requestIndex < requestUrls.length; requestIndex += 1) {
      const requestUrl = requestUrls[requestIndex]
      const requestService = inferServiceForUrl(requestUrl, service)
      let response
      try {
        response = await fetch(requestUrl, { headers: header, cache: 'no-store' })
      } catch (error) {
        lastError = error
        const nextBaseUrl = markServiceNetworkFailure(requestService, requestUrl)
        if (nextBaseUrl) {
          const nextEndpointUrl = resolveServiceUrl(requestService, requestUrl)
          if (!requestUrls.includes(nextEndpointUrl)) requestUrls.push(nextEndpointUrl)
        }
        continue
      }
      if (!response.ok) {
        const error = new Error(await fetchResponseMessage(response, label))
        if (response.status >= 500) {
          lastError = error
          const nextBaseUrl = markServiceNetworkFailure(requestService, requestUrl)
          if (nextBaseUrl) {
            const nextEndpointUrl = resolveServiceUrl(requestService, requestUrl)
            if (!requestUrls.includes(nextEndpointUrl)) requestUrls.push(nextEndpointUrl)
          }
          if (requestIndex < requestUrls.length - 1) continue
        }
        throw error
      }
      markServiceSuccess(requestService, requestUrl)
      const contentType = response.headers.get('content-type') || ''
      const buffer = await response.arrayBuffer()
      await assertDrawingPayload(buffer, contentType, label)
      return {
        statusCode: API_CODE_SUCCESS,
        buffer,
        header: responseHeadersObject(response.headers),
        contentType,
        url: requestUrl,
        sourceUrl: url,
      }
    }
    throw lastError || new Error(label)
  }
  // #endif
  const requestOnce = (requestUrl, requestIndex = 0) => new Promise((resolve, reject) => {
    uni.request({
      url: requestUrl,
      method: 'GET',
      header,
      responseType: 'arraybuffer',
      success: async (response) => {
        try {
          if (Number(response.statusCode || 0) < 200 || Number(response.statusCode || 0) >= 300) {
            const error = new Error(uniResponseErrorMessage(response, label))
            if (response.statusCode >= 500) {
              const requestService = inferServiceForUrl(requestUrl, service)
              const nextBaseUrl = markServiceNetworkFailure(requestService, requestUrl)
              if (requestIndex < requestUrls.length - 1) {
                requestOnce(requestUrls[requestIndex + 1], requestIndex + 1).then(resolve, reject)
                return
              }
              if (nextBaseUrl) {
                const nextEndpointUrl = resolveServiceUrl(requestService, requestUrl)
                if (nextEndpointUrl !== requestUrl) {
                  requestOnce(nextEndpointUrl, requestIndex + 1).then(resolve, reject)
                  return
                }
              }
            }
            throw error
          }
          markServiceSuccess(inferServiceForUrl(requestUrl, service), requestUrl)
          const contentType = drawingResponseHeader(response, 'content-type')
          await assertDrawingPayload(response.data, contentType, label)
          resolve({
            statusCode: response.statusCode,
            buffer: response.data,
            header: response.header || {},
            contentType,
            url: requestUrl,
            sourceUrl: url,
          })
        } catch (error) {
          reject(error)
        }
      },
      fail: (error) => {
        const requestService = inferServiceForUrl(requestUrl, service)
        const nextBaseUrl = markServiceNetworkFailure(requestService, requestUrl)
        if (requestIndex < requestUrls.length - 1) {
          requestOnce(requestUrls[requestIndex + 1], requestIndex + 1).then(resolve, reject)
          return
        }
        if (nextBaseUrl) {
          const nextEndpointUrl = resolveServiceUrl(requestService, requestUrl)
          if (nextEndpointUrl !== requestUrl) {
            requestOnce(nextEndpointUrl, requestIndex + 1).then(resolve, reject)
            return
          }
        }
        reject(new Error(error?.errMsg || `${label}：网络请求失败`))
      },
    })
  })
  return requestOnce(resolvedUrl)
}

// Keep native downloads in the main package so subpackage pages do not import
// helpers from another page package.
export function downloadDrawingFile(url, options = {}) {
  const {
    header = {},
    transport = 'auto',
    ...downloadOptions
  } = options
  const resolvedUrl = resolveDrawingFileUrl(url, { transport })
  if (!resolvedUrl) return Promise.reject(new Error('当前图纸缺少下载地址'))

  const fallbackUrl = transport === 'agent' ? resolveDrawingFileUrl(url, { transport: 'erp' }) : ''
  const requestUrls = [...new Set([resolvedUrl, fallbackUrl].filter(Boolean))]
  const requestHeader = { ...drawingAuthHeader(), ...header }

  const downloadAt = (index = 0) => new Promise((resolve, reject) => {
    const requestUrl = requestUrls[index]
    const service = inferServiceForUrl(requestUrl, transport === 'agent' ? 'agent' : 'erp')
    uni.downloadFile({
      ...downloadOptions,
      url: requestUrl,
      header: requestHeader,
      timeout: downloadOptions.timeout || TIMEOUT,
      success: (response) => {
        const statusCode = Number(response.statusCode || 0)
        if (statusCode >= 200 && statusCode < 300) {
          markServiceSuccess(service, requestUrl)
          resolve(response)
          return
        }
        const error = new Error(`图纸下载失败 (${response.statusCode || '-'})`)
        error.response = response
        reject(error)
      },
      fail: (error) => {
        const nextBaseUrl = markServiceNetworkFailure(service, requestUrl)
        if (nextBaseUrl) {
          const failoverUrl = resolveServiceUrl(service, requestUrl)
          if (!requestUrls.includes(failoverUrl)) requestUrls.push(failoverUrl)
        }
        reject(error)
      },
    })
  }).catch((error) => {
    if (index < requestUrls.length - 1) return downloadAt(index + 1)
    throw error
  })

  return downloadAt()
}

function bufferToUint8Array(buffer) {
  if (!buffer) return new Uint8Array()
  if (buffer instanceof Uint8Array) return buffer
  return new Uint8Array(buffer)
}

function resourceBytes(resource = {}) {
  return bufferToUint8Array(resource.buffer || resource.data)
}

function resourceTextPrefix(resource = {}, length = 256) {
  const bytes = resourceBytes(resource).slice(0, length)
  if (!bytes.length || typeof TextDecoder !== 'function') return ''
  try {
    return new TextDecoder('utf-8').decode(bytes).trim().toLowerCase()
  } catch (_error) {
    return ''
  }
}

function bytesToSingleByteText(buffer) {
  const bytes = bufferToUint8Array(buffer)
  if (!bytes.length) return ''
  let text = ''
  const chunkSize = 0x8000
  for (let index = 0; index < bytes.length; index += chunkSize) {
    text += String.fromCharCode(...bytes.subarray(index, index + chunkSize))
  }
  return text
}

function imageMimeTypeFromBytes(bytes = new Uint8Array()) {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'image/gif'
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) return 'image/bmp'
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return 'image/webp'
  return ''
}

function resourceStartsWithPdf(resource = {}) {
  const bytes = resourceBytes(resource)
  return bytes.length >= 5 &&
    bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d
}

export function drawingResourceMimeType(resource = {}, fallback = '') {
  const declaredType = String(resource.contentType || drawingResponseHeader(resource, 'content-type') || '').split(';')[0].trim().toLowerCase()
  const imageType = imageMimeTypeFromBytes(resourceBytes(resource))
  if (imageType) return imageType
  if (resourceStartsWithPdf(resource)) return 'application/pdf'
  const prefix = resourceTextPrefix(resource)
  if (prefix.startsWith('<svg') || (prefix.startsWith('<?xml') && prefix.includes('<svg'))) return 'image/svg+xml'
  return declaredType || fallback
}

function decodeWithEncoding(buffer, encoding) {
  if (typeof TextDecoder !== 'function') return ''
  try {
    return new TextDecoder(encoding).decode(bufferToUint8Array(buffer))
  } catch (_error) {
    return ''
  }
}

function textScore(text = '') {
  const replacementCount = (text.match(/\uFFFD/g) || []).length
  const chineseCount = (text.match(/[\u4e00-\u9fff]/g) || []).length
  const sectionScore = /SECTION/i.test(text) ? 100 : 0
  return sectionScore + chineseCount - replacementCount * 10
}

export async function drawingResourceText(resource = {}) {
  if (typeof resource.text === 'string') return resource.text
  const buffer = resource.buffer || resource.data
  if (!buffer) return ''
  const fallback = bytesToSingleByteText(buffer)
  if (typeof TextDecoder !== 'function') return fallback
  const candidates = ['utf-8', 'gb18030', 'gbk', 'windows-1252']
    .map((encoding) => decodeWithEncoding(buffer, encoding))
    .filter(Boolean)
  if (fallback) candidates.push(fallback)
  return candidates.sort((left, right) => textScore(right) - textScore(left))[0] || ''
}

function dxfHintFromValues(values = []) {
  return values.some((value) => {
    const text = String(value || '')
    return /\.(dxf)(?:[?#].*)?$/i.test(text) || /\/entrust\/drawing\/preview-file\/\d+(?:[/?#]|$)/i.test(text)
  })
}

export function drawingResourceObjectUrl(resource = {}, contentType = '') {
  if (!resource.buffer || !globalThis?.URL?.createObjectURL || typeof Blob !== 'function') return ''
  const blob = new Blob([resource.buffer], { type: drawingResourceMimeType(resource, contentType || 'application/octet-stream') })
  return globalThis.URL.createObjectURL(blob)
}

function drawingPreviewExtension(contentType = '', fileName = '') {
  const normalizedType = String(contentType || '').split(';')[0].trim().toLowerCase()
  const byMimeType = {
    'application/pdf': '.pdf',
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/bmp': '.bmp',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
  }[normalizedType]
  if (byMimeType) return byMimeType
  const matched = String(fileName || '').match(/\.(pdf|png|jpe?g|gif|bmp|webp|svg)(?:[?#].*)?$/i)
  return matched ? `.${matched[1].toLowerCase().replace('jpeg', 'jpg')}` : '.png'
}

function drawingFileSystemCall(fileSystem, method, options) {
  return new Promise((resolve, reject) => {
    fileSystem[method]({
      ...options,
      success: resolve,
      fail: reject,
    })
  })
}

function appPreviewBuffer(buffer) {
  if (buffer instanceof ArrayBuffer) return buffer
  if (ArrayBuffer.isView(buffer)) {
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
  }
  return buffer
}

function appFileSystemCall(entry, method, path, options = {}) {
  return new Promise((resolve, reject) => {
    entry[method](path, options, resolve, reject)
  })
}

function appFileWriterCall(fileEntry, buffer) {
  return new Promise((resolve, reject) => {
    fileEntry.createWriter((writer) => {
      writer.onwrite = resolve
      writer.onerror = reject
      writer.write(appPreviewBuffer(buffer))
    }, reject)
  })
}

async function appDrawingPreviewUrl(resource = {}, contentType = '', fileName = '') {
  const buffer = resource.buffer || resource.data
  if (!buffer || typeof plus === 'undefined' || !plus.io) return { imageUrl: '', releaseUrl: '' }

  const mimeType = drawingResourceMimeType(resource, contentType || 'image/png')
  const extension = drawingPreviewExtension(mimeType, fileName)
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const fileNameOnDevice = `drawing-preview-${unique}${extension}`
  const root = await new Promise((resolve, reject) => {
    plus.io.resolveLocalFileSystemURL('_doc/', resolve, reject)
  })
  const directory = await appFileSystemCall(root, 'getDirectory', 'drawing-preview', { create: true })
  const fileEntry = await appFileSystemCall(directory, 'getFile', fileNameOnDevice, { create: true })
  await appFileWriterCall(fileEntry, buffer)
  const localUrl = fileEntry.toLocalURL()
  return { imageUrl: localUrl, releaseUrl: localUrl }
}

function appDownloadDrawingPreviewUrl(resource = {}) {
  const url = String(resource.url || resource.sourceUrl || '').trim()
  if (!/^https?:\/\//i.test(url) || typeof uni.downloadFile !== 'function') {
    return Promise.resolve({ imageUrl: '', releaseUrl: '' })
  }
  const service = inferServiceForUrl(url)
  const request = (requestUrl, allowFailover) => new Promise((resolve, reject) => {
    uni.downloadFile({
      url: requestUrl,
      header: drawingAuthHeader(),
      timeout: TIMEOUT,
      success: (response) => {
        const statusCode = Number(response.statusCode || 0)
        if (statusCode >= 200 && statusCode < 300 && response.tempFilePath) {
          console.info('[drawing-preview] app download preview ready:', {
            url: requestUrl,
            tempFilePath: response.tempFilePath,
            statusCode
          })
          resolve({ imageUrl: response.tempFilePath, releaseUrl: response.tempFilePath })
          return
        }
        reject(new Error(`App 图纸临时文件下载失败 (${response.statusCode || '-'})`))
      },
      fail: (error) => {
        const nextBaseUrl = markServiceNetworkFailure(service, requestUrl)
        if (allowFailover && nextBaseUrl) {
          request(resolveDrawingFileUrl(resolveServiceUrl(service, requestUrl)), false).then(resolve, reject)
          return
        }
        reject(new Error(error?.errMsg || 'App 图纸临时文件下载失败'))
      }
    })
  })
  return request(url, true)
}

export async function drawingResourcePreviewUrl(resource = {}, contentType = '', fileName = '') {
  const objectUrl = drawingResourceObjectUrl(resource, contentType)
  if (objectUrl) return { imageUrl: objectUrl, releaseUrl: objectUrl }

  const wechat = globalThis.wx
  const fileSystem = uni.getFileSystemManager?.() || wechat?.getFileSystemManager?.()
  const userDataPath = wechat?.env?.USER_DATA_PATH
  const buffer = resource.buffer || resource.data

  // App uses plus.io because the WeChat file system is unavailable there.
  if (typeof plus !== 'undefined' && plus.io && buffer) {
    try {
      const downloaded = await appDownloadDrawingPreviewUrl(resource)
      if (downloaded.imageUrl) return downloaded
    } catch (error) {
      console.warn('[drawing-preview] app download preview fallback to plus.io:', error?.message || error)
    }
    return appDrawingPreviewUrl(resource, contentType, fileName)
  }

  if (!fileSystem || !userDataPath || !buffer) return { imageUrl: '', releaseUrl: '' }

  const mimeType = drawingResourceMimeType(resource, contentType || 'image/png')
  const extension = drawingPreviewExtension(mimeType, fileName)
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const filePath = `${userDataPath}/drawing-preview-${unique}${extension}`
  const fileData = buffer instanceof ArrayBuffer
    ? buffer
    : buffer.buffer.slice(buffer.byteOffset || 0, (buffer.byteOffset || 0) + buffer.byteLength)
  await drawingFileSystemCall(fileSystem, 'writeFile', { filePath, data: fileData })
  return { imageUrl: filePath, releaseUrl: filePath }
}

export function releaseDrawingPreviewUrl(url = '') {
  if (!url) return
  if (/^blob:/i.test(url) && globalThis?.URL?.revokeObjectURL) {
    globalThis.URL.revokeObjectURL(url)
    return
  }
  if (typeof plus !== 'undefined' && plus.io && /^file:/i.test(url)) {
    plus.io.resolveLocalFileSystemURL(url, (entry) => {
      entry.remove(() => {}, () => {})
    }, () => {})
    return
  }
  if (typeof plus !== 'undefined' && plus.io && !/^(https?:|data:)/i.test(url)) {
    plus.io.resolveLocalFileSystemURL(url, (entry) => {
      entry.remove(() => {}, () => {})
    }, () => {})
    return
  }
  const wechat = globalThis.wx
  const userDataPath = wechat?.env?.USER_DATA_PATH
  if (!userDataPath || !String(url).startsWith(`${userDataPath}/`)) return
  const fileSystem = uni.getFileSystemManager?.() || wechat?.getFileSystemManager?.()
  fileSystem?.unlink?.({ filePath: url, fail: () => {} })
}

export function releaseDrawingObjectUrl(url = '') {
  if (!url || !globalThis?.URL?.revokeObjectURL) return
  globalThis.setTimeout(() => globalThis.URL.revokeObjectURL(url), 60_000)
}

export function isImageDrawingResource(resource = {}) {
  const { contentType = '', url = '', fileName = '' } = resource
  const normalizedType = String(drawingResourceMimeType(resource, contentType) || contentType || '').toLowerCase()
  if (normalizedType.startsWith('image/')) return true
  const prefix = resourceTextPrefix(resource)
  if (prefix.startsWith('<svg') || (prefix.startsWith('<?xml') && prefix.includes('<svg'))) return true
  return [url, fileName].some((value) => /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i.test(String(value || '')))
}

export function isPdfDrawingResource(resource = {}, values = []) {
  const normalizedType = String(drawingResourceMimeType(resource, resource.contentType) || '').toLowerCase()
  if (normalizedType.includes('application/pdf') || resourceStartsWithPdf(resource)) return true
  return values.some((value) => /\.pdf(?:[?#].*)?$/i.test(String(value || '')))
}

export async function isDxfDrawingResource(resource = {}, values = []) {
  const contentType = String(resource.contentType || drawingResponseHeader(resource, 'content-type') || '').toLowerCase()
  const hintedDxf = contentType.includes('dxf') || contentType.includes('autocad') || dxfHintFromValues(values)
  const text = await drawingResourceText(resource)
  if (isDxfText(text)) return true
  return hintedDxf
}
