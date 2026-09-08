const text = (value) => value == null ? '' : String(value).trim()

function byteView(data) {
  if (typeof ArrayBuffer === 'undefined') return null
  if (data instanceof ArrayBuffer || Object.prototype.toString.call(data) === '[object ArrayBuffer]') {
    return new Uint8Array(data)
  }
  if (ArrayBuffer.isView?.(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  return null
}

function arrayBufferData(data) {
  const bytes = byteView(data)
  if (!bytes) return data
  if (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) return bytes.buffer
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
}

export function supplierExportDeliveryId(delivery = {}) {
  const id = text(delivery.deliveryId || delivery.delivery_id || delivery.supplierDeliveryId || delivery.supplier_delivery_id || delivery.id)
  return /^\d+$/.test(id) && Number(id) > 0 ? id : ''
}

export function latestSupplierDelivery(rows = []) {
  const time = (row) => Date.parse(text(row.deliveryTime || row.delivery_time || row.createdAt || row.created_at).replace(' ', 'T')) || 0
  return rows.filter((row) => row && supplierExportDeliveryId(row)).slice().sort((a, b) =>
    time(b) - time(a) || Number(supplierExportDeliveryId(b)) - Number(supplierExportDeliveryId(a))
  )[0] || null
}

function responseText(data) {
  if (typeof data === 'string') return data
  const bytes = byteView(data)
  if (!bytes) return JSON.stringify(data || {})
  // TextDecoder is not available in every mini-program runtime.
  try { return decodeURIComponent(Array.from(bytes.slice(0, 16384), (byte) => `%${byte.toString(16).padStart(2, '0')}`).join('')) } catch { return '' }
}

function fileNameFromResponse(headers = {}, fallback = '') {
  const disposition = Object.entries(headers).find(([key]) => key.toLowerCase() === 'content-disposition')?.[1] || ''
  const encoded = text(disposition).match(/filename\*=UTF-8''([^;]+)/i)
  const plain = text(disposition).match(/filename="?([^";]+)"?/i)
  let name = plain?.[1] || fallback
  if (encoded) { try { name = decodeURIComponent(encoded[1]) } catch {} }
  return name
}

function isExcelFile(data) {
  const bytes = byteView(data) || []
  const zipHeader = bytes[0] === 0x50 && bytes[1] === 0x4b && [3, 5, 7].includes(bytes[2]) && [4, 6, 8].includes(bytes[3])
  const oleHeader = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0
  return zipHeader || oleHeader
}

function isExcelDownload(data, headers = {}) {
  if (isExcelFile(data)) return true
  const contentType = text(Object.entries(headers).find(([key]) => key.toLowerCase() === 'content-type')?.[1]).toLowerCase()
  const fileName = fileNameFromResponse(headers).toLowerCase()
  return contentType.includes('spreadsheetml') || contentType.includes('ms-excel') || fileName.endsWith('.xlsx') || fileName.endsWith('.xls')
}

function platformFailure(fallback, error) {
  const detail = text(error?.errMsg || error?.message || error)
  return new Error(detail ? `${fallback}：${detail}` : fallback)
}

function readLocalFile(fileSystem, filePath) {
  return new Promise((resolve, reject) => fileSystem.readFile({
    filePath,
    success: (result) => resolve(result?.data),
    fail: (error) => reject(platformFailure('下载文件读取失败', error))
  }))
}

export function supplierExportError(status, data) {
  let payload = {}
  try { payload = JSON.parse(responseText(data)) } catch {}
  const code = Number(payload.code || status)
  if (code === 401) return new Error('登录已过期，请重新登录后导出')
  if (code === 403) return new Error('当前账号无权导出这张发货单')
  if (code === 404) return new Error('发货单不存在或导出接口不可用，请刷新后重试')
  const detail = payload.detail
  const message = payload.msg || payload.message || (typeof detail === 'string' ? detail : detail?.message)
  return new Error(text(message) || `发货单下载失败（${status || '文件内容异常'}）`)
}

export function requestSupplierDeliveryExcel({ url, header, timeout, fileName }, platform = uni) {
  const fileSystem = platform.getFileSystemManager?.() || globalThis.wx?.getFileSystemManager?.()
  if (typeof document === 'undefined' && typeof platform.downloadFile === 'function' && fileSystem) {
    return new Promise((resolve, reject) => platform.downloadFile({
      url, header, timeout,
      success: async (response) => {
        try {
          const tempFilePath = text(response?.tempFilePath)
          let data = null
          if (tempFilePath) data = await readLocalFile(fileSystem, tempFilePath)
          if (Number(response?.statusCode) !== 200 || !tempFilePath || !isExcelDownload(data, response?.header || {})) {
            reject(supplierExportError(response?.statusCode, data))
            return
          }
          resolve({
            data: arrayBufferData(data),
            tempFilePath,
            fileName: fileNameFromResponse(response?.header || {}, fileName)
          })
        } catch (error) {
          reject(error)
        }
      },
      fail: (error) => reject(platformFailure(
        /timeout/i.test(error?.errMsg || '') ? '下载超时，请稍后重试' : '发货单下载失败，请检查网络后重试',
        error
      ))
    }))
  }
  return new Promise((resolve, reject) => platform.request({
    url, header, timeout, method: 'GET', responseType: 'arraybuffer',
    success(response) {
      // An HTTP 200 JSON error/login page must never be saved as an Excel file.
      if (Number(response.statusCode) !== 200 || !isExcelFile(response.data)) {
        reject(supplierExportError(response.statusCode, response.data))
        return
      }
      resolve({ data: response.data, fileName: fileNameFromResponse(response.header || {}, fileName) })
    },
    fail(error) {
      reject(platformFailure(
        /timeout/i.test(error?.errMsg || '') ? '下载超时，请稍后重试' : '发货单下载失败，请检查网络后重试',
        error
      ))
    },
  }))
}

export async function prepareSupplierDeliveryExcel(file, delivery, platform = uni, wechat = globalThis.wx) {
  const no = text(delivery.deliveryNo || delivery.delivery_no || delivery.shipmentNo || delivery.shipment_no || supplierExportDeliveryId(delivery))
  const fileName = `发货单_${no.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 100)}.xlsx`
  const temporaryFilePath = text(file?.tempFilePath)
  if (!file?.data && !temporaryFilePath) throw new Error('服务器未返回发货单文件')
  if (typeof document !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    return { fileName, tempFilePath: URL.createObjectURL(new Blob([file.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), isObjectUrl: true }
  }
  const fileSystem = platform.getFileSystemManager?.() || wechat?.getFileSystemManager?.()
  const userDataPath = wechat?.env?.USER_DATA_PATH || platform.env?.USER_DATA_PATH
  if (!fileSystem || !userDataPath) {
    if (temporaryFilePath) return {
      fileName,
      tempFilePath: temporaryFilePath,
      isTemporary: true,
      persistenceError: '当前环境无法保留 Excel 副本'
    }
    throw new Error('当前环境无法保存 Excel 文件，请使用微信小程序导出')
  }
  const filePath = `${userDataPath}/发货单_${no.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 100)}_${Date.now()}.xlsx`
  try {
    await new Promise((resolve, reject) => fileSystem.writeFile({
      filePath, data: file.data,
      success: resolve,
      fail: (error) => reject(platformFailure('Excel 文件保存失败', error)),
    }))
    return { fileName, tempFilePath: filePath }
  } catch (error) {
    if (temporaryFilePath) return {
      fileName,
      tempFilePath: temporaryFilePath,
      isTemporary: true,
      persistenceError: error?.message || 'Excel 文件保存失败'
    }
    throw error
  }
}

export async function openSupplierDeliveryExcel(file, platform = uni) {
  if (file.isObjectUrl && typeof document !== 'undefined') {
    const link = document.createElement('a')
    link.href = file.tempFilePath
    link.download = file.fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(file.tempFilePath), 60000)
    return
  }
  if (typeof platform.openDocument !== 'function') throw new Error('文件已生成，当前环境无法打开 Excel')
  await new Promise((resolve, reject) => platform.openDocument({
    filePath: file.tempFilePath, fileType: 'xlsx', showMenu: true,
    success: resolve,
    fail: (error) => reject(platformFailure('Excel 已生成，但打开失败；可点击“重新打开”重试', error)),
  }))
}
