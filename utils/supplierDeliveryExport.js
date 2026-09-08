const text = (value) => value == null ? '' : String(value).trim()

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
  if (!(data instanceof ArrayBuffer)) return JSON.stringify(data || {})
  const bytes = new Uint8Array(data)
  // TextDecoder is not available in every mini-program runtime.
  try { return decodeURIComponent(Array.from(bytes.slice(0, 16384), (byte) => `%${byte.toString(16).padStart(2, '0')}`).join('')) } catch { return '' }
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
  return new Promise((resolve, reject) => platform.request({
    url, header, timeout, method: 'GET', responseType: 'arraybuffer',
    success(response) {
      const bytes = response.data instanceof ArrayBuffer ? new Uint8Array(response.data) : []
      // An HTTP 200 JSON error/login page must never be saved as an Excel file.
      if (Number(response.statusCode) !== 200 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 3 || bytes[3] !== 4) {
        reject(supplierExportError(response.statusCode, response.data))
        return
      }
      const headers = response.header || {}
      const disposition = Object.entries(headers).find(([key]) => key.toLowerCase() === 'content-disposition')?.[1] || ''
      const encoded = text(disposition).match(/filename\*=UTF-8''([^;]+)/i)
      const plain = text(disposition).match(/filename="?([^";]+)"?/i)
      let name = plain?.[1] || fileName
      if (encoded) { try { name = decodeURIComponent(encoded[1]) } catch {} }
      resolve({ data: response.data, fileName: name })
    },
    fail(error) { reject(new Error(/timeout/i.test(error?.errMsg || '') ? '下载超时，请稍后重试' : '发货单下载失败，请检查网络后重试')) },
  }))
}

export async function prepareSupplierDeliveryExcel(file, delivery, platform = uni, wechat = globalThis.wx) {
  const no = text(delivery.deliveryNo || delivery.delivery_no || delivery.shipmentNo || delivery.shipment_no || supplierExportDeliveryId(delivery))
  const fileName = `发货单_${no.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 100)}.xlsx`
  if (!file?.data) throw new Error('服务器未返回发货单文件')
  if (typeof document !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    return { fileName, tempFilePath: URL.createObjectURL(new Blob([file.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), isObjectUrl: true }
  }
  const fileSystem = platform.getFileSystemManager?.() || wechat?.getFileSystemManager?.()
  const userDataPath = wechat?.env?.USER_DATA_PATH || platform.env?.USER_DATA_PATH
  if (!fileSystem || !userDataPath) throw new Error('当前环境无法保存 Excel 文件，请使用微信小程序导出')
  const filePath = `${userDataPath}/${fileName}`
  await new Promise((resolve, reject) => fileSystem.writeFile({
    filePath, data: file.data,
    success: resolve,
    fail: () => reject(new Error('Excel 文件保存失败，请检查手机存储空间后重试')),
  }))
  return { fileName, tempFilePath: filePath }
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
    fail: () => reject(new Error('Excel 已生成，但打开失败；可点击“重新打开”重试')),
  }))
}
