import { ERP_WEB_URL } from '../../../constants/app'

// #ifdef APP-PLUS
import * as QRCodeModule from 'qrcode'
import * as ExcelJSModule from 'exceljs/dist/exceljs.min.js'
// #endif

const HIDDEN_HISTORICAL_COLUMNS = new Set(['deliveredQuantity', 'remainingQuantity'])

const DEFAULT_COLUMNS = [
  { key: 'sequence', label: '序号', width: 7, enabled: true },
  { key: 'moldNo', label: '模具号', width: 16, enabled: true },
  { key: 'orderNo', label: '采购订单号', width: 20, enabled: true },
  { key: 'materialNo', label: '物料号', width: 15, enabled: true },
  { key: 'materialName', label: '物料名称', width: 18, enabled: true },
  { key: 'specification', label: '规格/型号', width: 24, enabled: true },
  { key: 'materialMark', label: '材质', width: 11, enabled: true },
  { key: 'partNo', label: '零件号', width: 15, enabled: true },
  { key: 'partName', label: '零件名称', width: 18, enabled: true },
  { key: 'unit', label: '单位', width: 8, enabled: true },
  { key: 'orderedQuantity', label: '订单数量', width: 12, enabled: true },
  { key: 'deliveredQuantity', label: '已发数量', width: 12, enabled: false },
  { key: 'remainingQuantity', label: '剩余可发', width: 12, enabled: false },
  { key: 'deliveryQuantity', label: '本次发货数量', width: 14, enabled: true },
  { key: 'destination', label: '送货去向', width: 38, enabled: true },
  { key: 'logisticsNo', label: '物流单号', width: 17, enabled: true },
  { key: 'deliveryTime', label: '发货时间', width: 19, enabled: true },
  { key: 'shippedBy', label: '发货人', width: 24, enabled: true },
  { key: 'expectedArrivalTime', label: '预计到货时间', width: 19, enabled: true },
  { key: 'remark', label: '发货备注', width: 26, enabled: true },
  { key: 'attachmentCount', label: '附件数量', width: 11, enabled: true }
]

const CENTERED_KEYS = new Set([
  'sequence',
  'moldNo',
  'orderNo',
  'materialNo',
  'materialMark',
  'partNo',
  'unit',
  'logisticsNo',
  'deliveryTime',
  'expectedArrivalTime',
  'attachmentCount'
])

const QUANTITY_KEYS = new Set([
  'orderedQuantity',
  'deliveredQuantity',
  'remainingQuantity',
  'deliveryQuantity'
])

function text(value, fallback = '') {
  if (value === null || value === undefined || value === '') return fallback
  if (typeof value === 'string') return value.trim() || fallback
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : fallback
  if (typeof value === 'boolean') return value ? '是' : '否'
  return String(value)
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function array(value) {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object' && !Array.isArray(item)) : []
}

function numberValue(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string' || !value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function fileTimestamp(value = new Date()) {
  const pad = (part) => String(part).padStart(2, '0')
  return [
    value.getFullYear(),
    pad(value.getMonth() + 1),
    pad(value.getDate()),
    pad(value.getHours()),
    pad(value.getMinutes()),
    pad(value.getSeconds())
  ].join('')
}

function normalizedDateTime(value) {
  return text(value, '').replace('T', ' ').replace(/\.\d+Z?$/, '').replace(/Z$/, '')
}

function safeSheetName(value) {
  return text(value, '').replace(/[\\/?*:[\]]/g, '_').trim()
}

function safeFileName(value) {
  return text(value, '发货记录').replace(/[\\/:*?"<>|]/g, '_')
}

function orderDisplayNo(order = {}) {
  const payload = record(order.payload)
  const nestedOrder = record(order.order)
  return text(order.orderNo ?? order.order_no ?? order.purchaseOrderNo ?? payload.orderNo ?? nestedOrder.orderNo ?? order.id, '发货记录')
}

function deliveryBatchDetails(batch = {}) {
  return [
    ...array(batch.details),
    ...array(batch.detailList),
    ...array(batch.detail_list),
    ...array(batch.rows),
    ...array(batch.items)
  ]
}

function deliveryBatchNo(batch = {}) {
  return text(batch.deliveryNo ?? batch.delivery_no, '发货单')
}

function deliveryBatchDestination(batch = {}) {
  return [
    text(batch.receiveSiteName ?? batch.receive_site_name ?? batch.receiverPartnerName ?? batch.receiver_partner_name, ''),
    text(batch.receiverAddress ?? batch.receiver_address, '')
  ].filter(Boolean).join(' · ')
}

function deliveryBatchQrRawUrl(batch = {}) {
  const direct = text(batch.qrCodeUrl ?? batch.qr_code_url ?? batch.qrcodeUrl ?? batch.qrcode_url, '')
  if (direct) return direct
  const token = text(batch.qrToken ?? batch.qr_token ?? batch.token, '')
  if (!token) return ''
  const version = numberValue(batch.qrVersion ?? batch.qr_version ?? batch.version) || 1
  return `/scan/supplier-delivery?token=${encodeURIComponent(token)}&version=${version}`
}

function browserOrigin() {
  return typeof window !== 'undefined' ? text(window.location?.origin, '') : ''
}

function httpOrigin(value = '') {
  const matched = text(value, '').match(/^(https?):\/\/(\[[^\]]+\]|[^/?#]+)/i)
  return matched ? `${matched[1].toLowerCase()}://${matched[2]}` : ''
}

function safeDecodeQueryValue(value = '') {
  try {
    return decodeURIComponent(String(value || '').replace(/\+/g, ' '))
  } catch {
    return String(value || '')
  }
}

function scanQueryValue(rawUrl = '', key = '') {
  const query = text(rawUrl, '').split('?').pop()?.split('#')[0] || ''
  const normalizedKey = String(key || '').toLowerCase()
  for (const item of query.split('&')) {
    const separator = item.indexOf('=')
    const rawKey = separator >= 0 ? item.slice(0, separator) : item
    if (safeDecodeQueryValue(rawKey).toLowerCase() !== normalizedKey) continue
    return safeDecodeQueryValue(separator >= 0 ? item.slice(separator + 1) : '')
  }
  return ''
}

export function supplierDeliveryScanOrigin() {
  const configured = httpOrigin(ERP_WEB_URL)
  if (configured) return configured
  const current = httpOrigin(browserOrigin())
  if (!current || /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(current)) return ''
  return current
}

export function supplierDeliveryQrContent(batch = {}, order = {}) {
  const rawUrl = deliveryBatchQrRawUrl(batch)
  if (!rawUrl) return ''
  const scanOrigin = supplierDeliveryScanOrigin()
  const token = text(
    batch.qrToken ?? batch.qr_token ?? batch.token,
    scanQueryValue(rawUrl, 'token')
  )
  if (!scanOrigin || !token) return ''
  const version = numberValue(
    batch.qrVersion ?? batch.qr_version ?? batch.version ?? scanQueryValue(rawUrl, 'version')
  ) || 1
  const firstDetail = deliveryBatchDetails(batch)[0] || {}
  const purchaseOrderId = text(
    batch.purchaseOrderId ??
      batch.purchase_order_id ??
      firstDetail.purchaseOrderId ??
      firstDetail.purchase_order_id ??
      order.purchaseOrderId ??
      order.purchase_order_id,
    ''
  ).replace(/^erp:/i, '')
  const query = [
    `token=${encodeURIComponent(token)}`,
    `version=${encodeURIComponent(version)}`
  ]
  if (/^[1-9]\d*$/.test(purchaseOrderId)) {
    query.push(`purchaseOrderId=${encodeURIComponent(purchaseOrderId)}`)
  }
  return `${scanOrigin}/scan/supplier-delivery?${query.join('&')}`
}

function shipmentOptionFromDetail(batch = {}, detail = {}) {
  return {
    orderId: numberValue(detail.purchaseOrderId ?? detail.purchase_order_id ?? batch.purchaseOrderId ?? batch.purchase_order_id) ?? 0,
    orderNo: text(batch.purchaseOrderNo ?? batch.purchase_order_no ?? detail.purchaseOrderNo ?? detail.purchase_order_no, ''),
    orderDetailId: numberValue(detail.purchaseOrderDetailId ?? detail.purchase_order_detail_id ?? detail.orderDetailId ?? detail.order_detail_id) ?? 0,
    materialNo: text(detail.materialNo ?? detail.material_no, ''),
    materialName: text(detail.materialName ?? detail.material_name, ''),
    materialMark: text(detail.materialMark ?? detail.material_mark, ''),
    specification: text(detail.specification, ''),
    unit: text(detail.unit, ''),
    moldNo: text(detail.moldNo ?? detail.mold_no, ''),
    partNo: text(detail.partNo ?? detail.part_no, ''),
    partName: text(detail.partName ?? detail.part_name, ''),
    orderedQuantity: numberValue(detail.orderedQty ?? detail.ordered_quantity ?? detail.orderQuantity ?? detail.order_quantity ?? detail.quantity) ?? 0,
    deliveredQuantity: numberValue(detail.deliveredQuantity ?? detail.delivered_quantity) ?? 0,
    returnedQuantity: numberValue(detail.returnQty ?? detail.return_qty) ?? 0,
    remainingQuantity: numberValue(detail.remainingQuantity ?? detail.remaining_quantity) ?? 0
  }
}

function previewDataFromDelivery(order = {}, batch = {}) {
  return {
    rows: deliveryBatchDetails(batch).map((detail) => ({
      row: shipmentOptionFromDetail(batch, detail),
      deliveryQuantity: numberValue(detail.deliveryQty ?? detail.delivery_qty ?? detail.quantity) ?? 0
    })),
    destination: deliveryBatchDestination(batch),
    logisticsNo: text(batch.logisticsNo ?? batch.logistics_no, ''),
    deliveryTime: text(batch.deliveryTime ?? batch.delivery_time, ''),
    shippedBy: text(batch.partnerName ?? batch.partner_name ?? order.supplierName ?? order.supplier_name, '供应商'),
    expectedArrivalTime: text(batch.expectedArrivalTime ?? batch.expected_arrival_time, ''),
    remark: text(batch.remark, ''),
    attachmentCount: numberValue(batch.attachmentCount ?? batch.attachment_count) ?? 0,
    qrContent: supplierDeliveryQrContent(batch, order)
  }
}

function exportCellValue(previewRow, key, index, data) {
  const row = previewRow.row
  const values = {
    sequence: index + 1,
    moldNo: row.moldNo || '未标明模具号',
    orderNo: row.orderNo || '',
    materialNo: row.materialNo || '',
    materialName: row.materialName || '',
    specification: row.specification || '',
    materialMark: row.materialMark || '',
    partNo: row.partNo || '',
    partName: row.partName || '',
    unit: row.unit || '',
    orderedQuantity: row.orderedQuantity,
    deliveredQuantity: Math.max((row.deliveredQuantity || 0) - (row.returnedQuantity || 0), 0),
    remainingQuantity: row.remainingQuantity,
    deliveryQuantity: previewRow.deliveryQuantity,
    destination: data.destination,
    logisticsNo: data.logisticsNo,
    deliveryTime: normalizedDateTime(data.deliveryTime),
    shippedBy: data.shippedBy,
    expectedArrivalTime: normalizedDateTime(data.expectedArrivalTime),
    remark: data.remark,
    attachmentCount: data.attachmentCount
  }
  return values[key]
}

function uniqueSheetName(workbook, deliveryNo, index) {
  const base = safeSheetName(deliveryNo) || `发货批次${index + 1}`
  let candidate = base.slice(0, 31)
  let suffix = 2
  while (workbook.worksheets.some((sheet) => sheet.name === candidate)) {
    const marker = `_${suffix}`
    candidate = `${base.slice(0, 31 - marker.length)}${marker}`
    suffix += 1
  }
  return candidate
}

async function qrDataUrl(content) {
  if (!content) return ''
  let QRCode
  // #ifdef APP-PLUS
  QRCode = QRCodeModule.default || QRCodeModule
  // #endif
  // #ifndef APP-PLUS
  const QRCodeModule = await import('qrcode')
  QRCode = QRCodeModule.default || QRCodeModule
  // #endif
  return QRCode.toDataURL(content, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 240
  })
}

async function appendDeliveryWorksheet(workbook, data, sheetName) {
  const visibleColumns = DEFAULT_COLUMNS.filter((column) => column.enabled && !HIDDEN_HISTORICAL_COLUMNS.has(column.key))
  const worksheet = workbook.addWorksheet(sheetName.slice(0, 31))
  worksheet.columns = visibleColumns.map((column) => ({ key: column.key, width: column.width }))
  const lastColumn = Math.max(visibleColumns.length, 1)

  worksheet.mergeCells(1, 1, 1, lastColumn)
  const titleCell = worksheet.getCell(1, 1)
  titleCell.value = data.shippedBy || '供应商发货单'
  titleCell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 18, name: '微软雅黑' }
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF176B5B' } }
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' }
  worksheet.getRow(1).height = 30

  const summaryEndColumn = lastColumn >= 6 ? lastColumn - 3 : lastColumn
  [
    `送货去向：${data.destination || '-'}`,
    `发货时间：${normalizedDateTime(data.deliveryTime) || '-'}    发货人：${data.shippedBy || '-'}`,
    `物流单号：${data.logisticsNo || '-'}    预计到货：${normalizedDateTime(data.expectedArrivalTime) || '-'}`,
    `发货备注：${data.remark || '-'}    附件：${data.attachmentCount} 个`
  ].forEach((line, index) => {
    const rowNumber = index + 2
    worksheet.mergeCells(rowNumber, 1, rowNumber, summaryEndColumn)
    const cell = worksheet.getCell(rowNumber, 1)
    cell.value = line
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF6FAF9' } }
    cell.font = { color: { argb: 'FF315A51' }, size: 10, name: '微软雅黑' }
    cell.alignment = { vertical: 'middle' }
    worksheet.getRow(rowNumber).height = 22
  })

  if (data.qrContent) {
    const imageDataUrl = await qrDataUrl(data.qrContent)
    const imageId = workbook.addImage({
      base64: imageDataUrl.replace(/^data:image\/png;base64,/, ''),
      extension: 'png'
    })
    worksheet.addImage(imageId, lastColumn >= 6
      ? { tl: { col: lastColumn - 3, row: 1 }, ext: { width: 105, height: 105 } }
      : { tl: { col: 0, row: 6 }, ext: { width: 105, height: 105 } })
  }

  const headerRowNumber = lastColumn >= 6 || !data.qrContent ? 7 : 13
  const headerRow = worksheet.getRow(headerRowNumber)
  headerRow.values = visibleColumns.map((column) => column.label)
  headerRow.height = 25
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: '微软雅黑' }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D70' } }
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
  })

  data.rows.forEach((previewRow, index) => {
    const row = worksheet.getRow(headerRowNumber + index + 1)
    row.values = visibleColumns.map((column) => exportCellValue(previewRow, column.key, index, data))
    row.height = 21
    row.eachCell((cell, columnNumber) => {
      const column = visibleColumns[columnNumber - 1]
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: index % 2 ? 'FFF4F9F7' : 'FFFFFFFF' }
      }
      cell.font = { size: 10, name: '微软雅黑' }
      cell.alignment = {
        vertical: 'middle',
        horizontal: QUANTITY_KEYS.has(column.key) ? 'right' : CENTERED_KEYS.has(column.key) ? 'center' : 'left',
        wrapText: ['destination', 'remark'].includes(column.key)
      }
      if (QUANTITY_KEYS.has(column.key)) cell.numFmt = '#,##0.###'
    })
  })

  worksheet.autoFilter = {
    from: { row: headerRowNumber, column: 1 },
    to: { row: headerRowNumber, column: lastColumn }
  }
  worksheet.views = [{ state: 'frozen', ySplit: headerRowNumber }]
}

function downloadWorkbook(workbook, fileName) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    throw new Error('当前环境暂不支持带二维码 Excel 导出，请使用 H5 页面导出')
  }
  return workbook.xlsx.writeBuffer().then((buffer) => {
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = fileName
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000)
  })
}

export function supplierDeliveryExportBatches(order = {}) {
  const payload = record(order.payload)
  const nestedOrder = record(order.order)
  const nestedPayload = record(nestedOrder.payload)
  const chains = [
    record(order.documentChain),
    record(order.document_chain),
    record(payload.documentChain),
    record(payload.document_chain),
    record(nestedOrder.documentChain),
    record(nestedOrder.document_chain),
    record(nestedPayload.documentChain),
    record(nestedPayload.document_chain)
  ]
  let candidates = []
  for (const chain of chains) {
    const batches = [...array(chain.deliveryBatches), ...array(chain.delivery_batches)]
    if (batches.length) {
      candidates = batches
      break
    }
  }
  if (!candidates.length) {
    candidates = [
      ...array(order.deliveryBatches),
      ...array(order.delivery_batches),
      ...array(payload.deliveryBatches),
      ...array(payload.delivery_batches),
      ...array(nestedPayload.deliveryBatches),
      ...array(nestedPayload.delivery_batches),
      record(order.latestDelivery),
      record(order.lastDelivery),
      record(order.delivery),
      record(order.shipment)
    ].filter((item) => Object.keys(item).length)
  }

  const seen = new Set()
  return candidates.filter((batch, index) => {
    const key = text(batch.deliveryId ?? batch.delivery_id ?? batch.id ?? batch.deliveryNo ?? batch.delivery_no, `batch:${index}`)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export async function buildSupplierOrderDeliveryWorkbook(order = {}) {
  const batches = supplierDeliveryExportBatches(order)
  if (!batches.length) throw new Error('当前订单没有可导出的 ERP 发货记录')
  let ExcelJS
  // #ifdef APP-PLUS
  ExcelJS = ExcelJSModule.default || ExcelJSModule
  // #endif
  // #ifndef APP-PLUS
  const ExcelJSModule = await import('exceljs/dist/exceljs.min.js')
  ExcelJS = ExcelJSModule.default || ExcelJSModule
  // #endif
  const workbook = new ExcelJS.Workbook()
  for (let index = 0; index < batches.length; index += 1) {
    const batch = batches[index]
    await appendDeliveryWorksheet(
      workbook,
      previewDataFromDelivery(order, batch),
      uniqueSheetName(workbook, deliveryBatchNo(batch), index)
    )
  }
  return workbook
}

export async function exportSupplierOrderDeliveryWorkbook(order = {}) {
  const workbook = await buildSupplierOrderDeliveryWorkbook(order)
  await downloadWorkbook(
    workbook,
    `发货记录_${safeFileName(orderDisplayNo(order))}_${fileTimestamp(new Date())}.xlsx`
  )
}
