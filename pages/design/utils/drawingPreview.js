import { drawingAuthHeader, resolveDrawingFileUrl } from '../../../utils/drawingPreviewResource'
import { inferServiceForUrl, markServiceNetworkFailure, resolveServiceUrl } from '../../../utils/serviceEndpoint'

// 图纸预览公共辅助
// ERP 图纸接口 /entrust/drawing/preview-file/{id} 的行为（见后端 drawing_service.build_preview_file_payload）：
// - PNG/JPG 图纸：直接返回图片（Content-Type: image/*）
// - DWG/DXF 等 CAD 图纸：自动转为 DXF 文本返回（Content-Type: application/dxf）
// 浏览器与小程序都无法直接渲染 DXF，需要按响应类型分流：图片走预览，DXF 交给
// H5 端 dxf-viewer 渲染组件（components/DxfDrawingPreview.vue）。

function firstTextOf(...values) {
  for (const value of values) {
    const text = value == null ? '' : String(value).trim()
    if (text) return text
  }
  return ''
}

function decodeHeaderFileName(value) {
  const text = firstTextOf(value)
  if (!text) return ''
  const encoded = text.match(/filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i)?.[1]
  const plain = text.match(/filename\s*=\s*(?:"([^"]+)"|([^;]+))/i)
  const candidate = firstTextOf(encoded, plain?.[1], plain?.[2]).replace(/^['"]|['"]$/g, '')
  if (!candidate) return ''
  try {
    return decodeURIComponent(candidate)
  } catch (error) {
    return candidate
  }
}

function responseHeaderValue(headers, names = []) {
  if (!headers) return ''
  if (typeof headers.get === 'function') {
    for (const name of names) {
      const value = headers.get(name)
      if (firstTextOf(value)) return value
    }
    return ''
  }
  const lowered = Object.fromEntries(Object.entries(headers).map(([key, value]) => [String(key).toLowerCase(), value]))
  return firstTextOf(...names.map((name) => lowered[String(name).toLowerCase()]))
}

export function drawingContentDispositionFileName(value) {
  return decodeHeaderFileName(value)
}

export function fetchDrawingResource(url) {
  const resolvedUrl = resolveDrawingFileUrl(url)
  const service = inferServiceForUrl(resolvedUrl)
  const header = drawingAuthHeader()
  const request = (requestUrl, allowFailover) => fetch(requestUrl, {
    headers: header,
    credentials: 'include'
  }).catch((error) => {
    const nextBaseUrl = markServiceNetworkFailure(service, requestUrl)
    if (!allowFailover || !nextBaseUrl) throw error
    return request(resolveDrawingFileUrl(resolveServiceUrl(service, requestUrl)), false)
  }).then(async (response) => {
    if (!response.ok) throw new Error(`图纸加载失败 (${response.status || '-'})`)
    const blob = await response.blob()
    const contentType = firstTextOf(responseHeaderValue(response.headers, ['content-type']), blob.type)
    const disposition = responseHeaderValue(response.headers, ['content-disposition'])
    return {
      blob,
      contentType,
      fileName: drawingContentDispositionFileName(disposition),
      disposition
    }
  })
  return request(resolvedUrl, true)
}

export function fetchDrawingBlob(url) {
  return fetchDrawingResource(url).then((resource) => resource.blob)
}

export function downloadDrawingFile(url, options = {}) {
  const resolvedUrl = resolveDrawingFileUrl(url)
  const service = inferServiceForUrl(resolvedUrl)
  const request = (requestUrl, allowFailover) => new Promise((resolve, reject) => {
    uni.downloadFile({
      ...options,
      url: requestUrl,
      success: (response) => {
        const statusCode = Number(response.statusCode || 0)
        if (statusCode >= 200 && statusCode < 300) {
          resolve(response)
          return
        }
        const error = new Error(`图纸下载失败 (${response.statusCode || '-'})`)
        error.response = response
        reject(error)
      },
      fail: (error) => {
        const nextBaseUrl = markServiceNetworkFailure(service, requestUrl)
        if (allowFailover && nextBaseUrl) {
          request(resolveDrawingFileUrl(resolveServiceUrl(service, requestUrl)), false).then(resolve, reject)
          return
        }
        reject(error)
      },
    })
  })
  return request(resolvedUrl, true)
}

export function drawingContentTypeIsImage(contentType) {
  const text = firstTextOf(contentType).toLowerCase()
  if (!text) return null
  if (/^image\//.test(text)) return true
  // octet-stream 等通用类型无法据此判断，交给扩展名 / 文件头判断
  if (/octet-stream|binary|unknown/.test(text)) return null
  return false
}

export function drawingContentTypeIsPdf(contentType) {
  const text = firstTextOf(contentType).toLowerCase()
  if (!text) return null
  if (text.includes('application/pdf') || text.includes('application/x-pdf')) return true
  if (/octet-stream|binary|unknown/.test(text)) return null
  return false
}

function drawingContentTypeText(res = {}) {
  return firstTextOf(res.header?.['content-type'], res.header?.['Content-Type'], res.header?.['content_type'], res.contentType, res.content_type)
}

export function drawingContentTypeIsDxf(contentType) {
  return firstTextOf(contentType).toLowerCase().includes('dxf')
}

export function drawingResponseFileName(res = {}) {
  const disposition = responseHeaderValue(res.header || res.headers, ['content-disposition'])
  return firstTextOf(
    drawingContentDispositionFileName(disposition),
    res.fileName,
    res.filename
  )
}

export function drawingResponseIsImage(res = {}) {
  const contentType = drawingContentTypeIsImage(drawingContentTypeText(res))
  if (contentType !== null) return contentType
  const fileName = drawingResponseFileName(res)
  return fileName ? /\.(?:png|jpe?g|gif|bmp|webp)$/i.test(fileName) : null
}

export function drawingFileIsPdf(value = '') {
  return /\.pdf(?:[?#].*)?$/i.test(firstTextOf(value))
}

export function drawingResponseIsPdf(res = {}) {
  const contentType = drawingContentTypeIsPdf(drawingContentTypeText(res))
  if (contentType !== null) return contentType
  return [res.tempFilePath, res.filePath, res.fileName, res.filename, res.url]
    .some((value) => drawingFileIsPdf(value))
}

export function drawingResponseIsDxf(res = {}) {
  const contentType = drawingContentTypeText(res).toLowerCase()
  if (contentType.includes('dxf')) return true
  return /\.dxf$/i.test(firstTextOf(drawingResponseFileName(res), res.tempFilePath, res.filePath))
}

export function isImageFileSignature(bytes) {
  if (!bytes || bytes.length < 8) return false
  // PNG
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return true
  // JPEG
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true
  // GIF
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return true
  // BMP
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return true
  // WebP
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return true
  return false
}

export function sniffBlobImage(blob) {
  return new Promise((resolve) => {
    if (!blob || typeof blob.slice !== 'function' || typeof FileReader === 'undefined') {
      resolve(false)
      return
    }
    const reader = new FileReader()
    reader.onload = () => resolve(isImageFileSignature(new Uint8Array(reader.result)))
    reader.onerror = () => resolve(false)
    reader.readAsArrayBuffer(blob.slice(0, 16))
  })
}

export function sniffBlobPdf(blob) {
  return new Promise((resolve) => {
    if (!blob || typeof blob.slice !== 'function' || typeof FileReader === 'undefined') {
      resolve(false)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const bytes = new Uint8Array(reader.result || [])
      const signature = String.fromCharCode(...bytes.slice(0, 5))
      resolve(signature === '%PDF-')
    }
    reader.onerror = () => resolve(false)
    reader.readAsArrayBuffer(blob.slice(0, 5))
  })
}

export function isDxfText(text) {
  return firstTextOf(text).includes('SECTION')
}
