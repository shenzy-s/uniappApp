import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const XLSX = require('xlsx-js-style')
const source = readFileSync(new URL('../utils/supplierDeliveryExport.js', import.meta.url), 'utf8')
const model = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
const page = readFileSync(new URL('../pages/supplier/residentAiConversation/index.vue', import.meta.url), 'utf8')
const workbook = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
  ['发货单号', 'SD20260908002'], ['物料', '本次发货数量'], ['钢材', 17],
]), '发货明细')
const binary = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
const delivery = { id: 2, deliveryNo: 'SD20260908002', deliveryTime: '2026-09-08 10:00:00' }

test('选择最新发货时间，不优先带二维码或较大的数据库 ID', () => {
  assert.equal(model.latestSupplierDelivery([]), null)
  assert.equal(model.latestSupplierDelivery([delivery]), delivery)
  assert.equal(model.latestSupplierDelivery([
    { id: 99, deliveryTime: '2026-09-07 12:00:00', qrCodeUrl: 'old-qr' }, delivery,
  ]), delivery)
  assert.equal(model.supplierExportDeliveryId({ id: 88, deliveryId: 2 }), '2')
  assert.equal(model.supplierExportDeliveryId({ id: 'order:88' }), '')
})

test('主包与供应商分包调用相同真实接口并带登录凭证', async () => {
  for (const file of ['api/supplier/supplier.js', 'pages/supplier/api/supplier/supplier.js']) {
    const apiSource = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
      .replace(/^import .*$/gm, '').replace(/^export /gm, '')
    let options
    const api = new Function('uni', 'requestSupplierDeliveryExcel', 'BASE_URL', 'TIMEOUT', 'STORAGE_KEY_TOKEN', `${apiSource}; return supplierApi`)(
      { getStorageSync: () => 'test-token' }, async input => { options = input; return {} }, 'https://erp.example', 30000, 'token',
    )
    await api.downloadDeliveryExport('2')
    assert.equal(options.url, 'https://erp.example/supplier/delivery/2/export')
    assert.equal(options.header.Authorization, 'Bearer test-token')
    assert.throws(() => api.downloadDeliveryExport('order:2'), /发货单编号/)
  }
})

test('二进制下载、中文命名、保存和打开后 Excel 内容保持完整', async () => {
  let stored, opened, request
  const platform = {
    request(options) { request = options; options.success({ statusCode: 200, data: binary, header: { 'Content-Disposition': "attachment; filename*=UTF-8''%E5%8F%91%E8%B4%A7.xlsx" } }) },
    getFileSystemManager: () => ({ writeFile(options) { stored = options; options.success() } }),
    openDocument(options) { opened = options; options.success() },
  }
  const downloaded = await model.requestSupplierDeliveryExcel({ url: '/export', header: { Authorization: 'Bearer test' }, timeout: 30000 }, platform)
  assert.equal(downloaded.fileName, '发货.xlsx')
  assert.equal(request.responseType, 'arraybuffer')
  assert.equal(request.method, 'GET')
  const file = await model.prepareSupplierDeliveryExcel(downloaded, delivery, platform, { env: { USER_DATA_PATH: '/sandbox' } })
  await model.openSupplierDeliveryExcel(file, platform)
  assert.match(file.tempFilePath, /^\/sandbox\/发货单_SD20260908002_\d+\.xlsx$/)
  assert.equal(stored.data, binary)
  assert.equal(opened.filePath, file.tempFilePath)
  assert.equal(opened.fileType, 'xlsx')
  assert.equal(opened.showMenu, true)
  const recovered = XLSX.read(stored.data, { type: 'array' })
  assert.equal(recovered.Sheets['发货明细'].B1.v, 'SD20260908002')
  assert.equal(recovered.Sheets['发货明细'].B3.v, 17)
})

test('小程序下载临时文件后校验内容，保存副本失败仍可打开', async () => {
  let downloadRequest, opened
  const platform = {
    downloadFile(options) {
      downloadRequest = options
      options.success({
        statusCode: 200,
        tempFilePath: '/tmp/delivery.xlsx',
        header: { 'Content-Disposition': "attachment; filename*=UTF-8''%E5%8F%91%E8%B4%A7.xlsx" }
      })
    },
    getFileSystemManager: () => ({
      readFile: options => options.success({ data: new Uint8Array(binary) }),
      writeFile: options => options.fail({ errMsg: 'writeFile:fail storage full' })
    }),
    openDocument: options => { opened = options; options.success() }
  }
  const downloaded = await model.requestSupplierDeliveryExcel({
    url: '/export', header: { Authorization: 'Bearer test' }, timeout: 30000
  }, platform)
  assert.equal(downloadRequest.header.Authorization, 'Bearer test')
  assert.equal(downloaded.tempFilePath, '/tmp/delivery.xlsx')
  assert.equal(downloaded.fileName, '发货.xlsx')
  assert.ok(downloaded.data instanceof ArrayBuffer)

  const file = await model.prepareSupplierDeliveryExcel(downloaded, delivery, platform, { env: { USER_DATA_PATH: '/sandbox' } })
  assert.equal(file.tempFilePath, '/tmp/delivery.xlsx')
  assert.equal(file.isTemporary, true)
  assert.match(file.persistenceError, /storage full/)
  await model.openSupplierDeliveryExcel(file, platform)
  assert.equal(opened.filePath, '/tmp/delivery.xlsx')

  await assert.rejects(model.requestSupplierDeliveryExcel({ url: '/export' }, {
    downloadFile: options => options.success({ statusCode: 403, tempFilePath: '/tmp/denied' }),
    getFileSystemManager: () => ({
      readFile: options => options.success({ data: new TextEncoder().encode(JSON.stringify({ code: 403 })).buffer })
    })
  }), /无权/)
})

test('HTTP 或业务错误不会伪装成成功导出的 xlsx', async () => {
  for (const [status, data, expected] of [
    [401, {}, /登录已过期/], [403, {}, /无权/], [404, {}, /不存在/],
    [200, { code: 401, msg: 'expired' }, /登录已过期/],
    [200, { code: 500, msg: '当前发货单没有可导出的发货明细' }, /没有可导出/],
    [200, '<html>login</html>', /下载失败/],
  ]) {
    const body = new TextEncoder().encode(typeof data === 'string' ? data : JSON.stringify(data)).buffer
    await assert.rejects(model.requestSupplierDeliveryExcel({}, { request: options => options.success({ statusCode: status, data: body }) }), expected)
  }
  await assert.rejects(model.requestSupplierDeliveryExcel({}, { request: options => options.fail({ errMsg: 'timeout' }) }), /下载超时/)
})

test('保存或打开失败正确报错，文件打开失败不删除已保存文件', async () => {
  await assert.rejects(model.prepareSupplierDeliveryExcel({ data: binary }, delivery, {
    getFileSystemManager: () => ({ writeFile: options => options.fail() }),
  }, { env: { USER_DATA_PATH: '/sandbox' } }), /保存失败/)
  await assert.rejects(model.openSupplierDeliveryExcel({ tempFilePath: '/sandbox/file.xlsx' }, {
    openDocument: options => options.fail(),
  }), /重新打开/)
})

function pageHarness(overrides = {}) {
  const calls = { downloads: [], opens: [], errors: [] }
  const context = {
    orderExporting: { value: false }, supplierExportRetryFile: { value: null }, supplierExportOpenError: { value: '' },
    deliveryPreviewLoading: { value: false }, deliveryPreviewSourceOrder: { value: { id: 90 } }, deliveryPreviewDetail: { value: { id: 1, deliveryNo: 'OLD' } },
    supplierExportDeliveryId: model.supplierExportDeliveryId,
    loadLatestOrderDeliveryDetail: async () => delivery,
    supplierApi: { downloadDeliveryExport: async id => { calls.downloads.push(id); return { data: binary } } },
    prepareSupplierDeliveryExcel: async (_, selected) => ({ tempFilePath: `/sandbox/${selected.id}.xlsx`, fileName: `${selected.deliveryNo}.xlsx` }),
    openSupplierDeliveryExcel: async file => calls.opens.push(file),
    orderKey: order => String(order.id),
    uni: { showLoading() {}, hideLoading() {}, showToast: value => calls.errors.push(value.title) },
    ...overrides,
  }
  const preview = page.slice(page.indexOf('async function exportDeliveryPreviewExcel()'), page.indexOf('function printDeliveryPreview()'))
  const exportFunctions = page.slice(page.indexOf('async function openExportedSupplierOrderFile('), page.indexOf('async function openShipmentRegistration('))
  const api = new Function(...Object.keys(context), `${preview}\n${exportFunctions}\nreturn { exportOrderExcel, exportDeliveryPreviewExcel, retrySupplierExportOpen }`)(...Object.values(context))
  return { ...api, ...context, calls }
}

test('卡片导出最新批次，预览导出当前批次，不重新选择', async () => {
  const harness = pageHarness()
  await harness.exportOrderExcel({ id: 90 })
  await harness.exportDeliveryPreviewExcel()
  assert.deepEqual(harness.calls.downloads, ['2', '1'])
  assert.equal(harness.orderExporting.value, false)
  harness.deliveryPreviewDetail.value = {}
  await harness.exportDeliveryPreviewExcel()
  assert.deepEqual(harness.calls.downloads, ['2', '1'], '空预览不能误导出最新批次')
})

test('完整读取订单的分页发货记录后按发货时间选择；读取失败不导出旧缓存', async () => {
  const listCalls = [], detailCalls = []
  let fail = false
  const context = {
    resolveSupplierShipmentOrder: async order => order,
    supplierOrderErpId: order => order.id,
    supplierDeliveryExportBatches: () => [{ id: 888, deliveryTime: '2099-01-01' }],
    getObject: value => value || {},
    success: response => response.code === 200,
    normalizeList: response => response.rows || [],
    supplierExportDeliveryId: model.supplierExportDeliveryId,
    latestSupplierDelivery: model.latestSupplierDelivery,
    supplierApi: {
      listDeliveries: async query => {
        listCalls.push(query)
        if (fail) return { code: 500, message: '读取失败' }
        return { code: 200, total: 101, rows: query.pageNum === 1
          ? Array.from({ length: 100 }, (_, i) => ({ id: i + 10, deliveryTime: '2026-09-01', qrCodeUrl: 'old-qr' }))
          : [delivery] }
      },
      getDelivery: async id => { detailCalls.push(id); return { code: 200, data: { ...delivery, detailList: [{ deliveryQty: 17 }] } } },
    },
  }
  const fn = page.slice(page.indexOf('async function loadLatestOrderDeliveryDetail('), page.indexOf('function closeDeliveryQr()'))
  const load = new Function(...Object.keys(context), `${fn}; return loadLatestOrderDeliveryDetail`)(...Object.values(context))
  const selected = await load({ id: 90 })
  assert.equal(selected.id, 2)
  assert.deepEqual(detailCalls, ['2'])
  assert.deepEqual(listCalls.map(query => [query.purchaseOrderId, query.pageNum]), [[90, 1], [90, 2]])
  fail = true
  await assert.rejects(load({ id: 90 }), /读取失败/)
  assert.deepEqual(detailCalls, ['2'])
})

test('无发货记录时不下载，失败后恢复按钮；再次点击可以重试', async () => {
  const harness = pageHarness({ loadLatestOrderDeliveryDetail: async () => ({}) })
  await harness.exportOrderExcel()
  assert.deepEqual(harness.calls.downloads, [])
  assert.match(harness.calls.errors[0], /没有可导出/)
  assert.equal(harness.orderExporting.value, false)
  const failed = pageHarness({ supplierApi: { downloadDeliveryExport: async () => { throw new Error('下载失败') } } })
  await failed.exportOrderExcel()
  assert.equal(failed.orderExporting.value, false)
  assert.equal(failed.calls.errors[0], '下载失败')
})

test('连续点击不重复导出，打开失败可使用已保存文件重试', async () => {
  let resolve, attempts = 0
  const harness = pageHarness({
    loadLatestOrderDeliveryDetail: () => new Promise(done => { resolve = done }),
    openSupplierDeliveryExcel: async () => { if (++attempts === 1) throw new Error('打开失败') },
  })
  const first = harness.exportOrderExcel({ id: 90 })
  await harness.exportOrderExcel({ id: 90 })
  resolve(delivery)
  await first
  assert.deepEqual(harness.calls.downloads, ['2'])
  assert.ok(harness.supplierExportRetryFile.value)
  await harness.retrySupplierExportOpen()
  assert.equal(harness.supplierExportOpenError.value, '')
  assert.equal(attempts, 2)
  assert.deepEqual(harness.calls.downloads, ['2'])
})

test('无法保留副本时，已打开的临时 Excel 不会被提示为导出失败', async () => {
  const harness = pageHarness({
    prepareSupplierDeliveryExcel: async (_, selected) => ({
      tempFilePath: `/tmp/${selected.id}.xlsx`,
      fileName: `${selected.deliveryNo}.xlsx`,
      isTemporary: true,
      persistenceError: 'Excel 文件保存失败：writeFile:fail storage full'
    })
  })
  await harness.exportOrderExcel({ id: 90 })
  assert.deepEqual(harness.calls.errors, ['文件已打开，未能保留副本'])
  assert.equal(harness.supplierExportOpenError.value, '')
  assert.equal(harness.supplierExportRetryFile.value, null)
})
