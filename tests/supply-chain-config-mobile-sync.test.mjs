import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const pages = JSON.parse(read('pages.json'))
const pagePaths = new Set([
  ...(pages.pages || []).map((item) => item.path),
  ...(pages.subPackages || []).flatMap((pkg) => (pkg.pages || []).map((item) => `${pkg.root}/${item.path}`)),
])

test('供应链协同配置页面已注册到采购分包', () => {
  for (const path of ['pages/purchase/steelPrice/index', 'pages/purchase/supplierInfo/index', 'pages/purchase/supplierRejectReason/index', 'pages/purchase/supplierQuoteReminder/index']) {
    assert.ok(pagePaths.has(path), `${path} should be registered`)
  }
})

test('供应商拒单原因移动端使用供应链维护接口和完整操作', () => {
  const api = read('pages/purchase/api/purchase/supplierRejectReason.js')
  const page = read('pages/purchase/supplierRejectReason/index.vue')
  assert.match(api, /\/supply-chain\/supplier-order-reject-reasons/)
  assert.match(api, /http\.post/)
  assert.match(api, /http\.put/)
  assert.match(api, /http\.delete/)
  assert.match(page, /pageNum: pageNo/)
  assert.match(page, /pageSize: requestedSize/)
  assert.match(page, /sortOrder/)
  assert.match(page, /supplyChain:supplierRejectReason:list/)
  assert.match(page, /supplyChain:supplierRejectReason:add/)
  assert.match(page, /supplyChain:supplierRejectReason:edit/)
  assert.match(page, /supplyChain:supplierRejectReason:remove/)
  assert.match(page, /显示顺序须为 0 至 9999 的整数/)
})

test('供应商催报价时长移动端遵循 1 至 2880 分钟契约', () => {
  const api = read('pages/purchase/api/purchase/supplierQuoteReminder.js')
  const page = read('pages/purchase/supplierQuoteReminder/index.vue')
  assert.match(api, /\/purchase\/supplier-quote-reminder-policies/)
  assert.match(api, /supplierId=/)
  assert.match(page, /supplyChain:supplierQuoteReminder:list/)
  assert.match(page, /supplyChain:supplierQuoteReminder:edit/)
  assert.match(page, /supplyChain:supplierQuoteReminder:remove/)
  assert.match(page, /1 至 2880 的整数分钟/)
  assert.match(page, /恢复默认/)
  assert.match(page, /pageNum: pageNo/)
  assert.match(page, /pageSize: requestedSize/)
  assert.match(page, /reminderMinutes: minutes/)
})

test('原料信息维护支持内部供应商详情和供应商 self 只读模式', () => {
  const api = read('pages/purchase/api/purchase/supplierInfo.js')
  const page = read('pages/purchase/supplierInfo/index.vue')
  assert.match(api, /\/supply-chain\/supplier-info\/suppliers/)
  assert.match(api, /\/supply-chain\/supplier-info\/self/)
  assert.match(api, /material-price/)
  assert.match(api, /long-fee/)
  assert.match(page, /pageNum: pageNo/)
  assert.match(page, /pageSize/)
  assert.match(page, /partnerName/)
  assert.match(page, /hasAnyRole\(\['admin', 'purchase_user', 'purchase_manager', 'general_manager'\]\)/)
  assert.match(page, /supplierInfoApi\.getSelf\(\)/)
  assert.match(page, /normalizeCategoryRow/)
  assert.match(page, /失效时间不能早于生效时间/)
  assert.match(page, /时效处理/)
  assert.match(page, /长条费/)
})

test('首页供应链协同菜单映射四个移动端入口', () => {
  const page = read('pages/index/index.vue')
  const materialPage = read('pages/purchase/steelPrice/index.vue')
  for (const label of ['原料信息维护', '五金信息维护', '拒单原因维护', '催报价时长维护']) assert.match(page, new RegExp(`name: '${label}'`))
  assert.match(page, /path: '\/pages\/purchase\/steelPrice\/index'/)
  assert.match(page, /master\/steelPrice/)
  assert.match(materialPage, /class="mode-btn active">材质/)
  assert.match(materialPage, /openSupplierInfo/)
  assert.match(page, /purchase\/supplierInfo.*pages\/purchase\/supplierInfo\/index/)
  assert.match(page, /purchase\/supplierRejectReason.*pages\/purchase\/supplierRejectReason\/index/)
  assert.match(page, /purchase\/supplierQuoteReminder.*pages\/purchase\/supplierQuoteReminder\/index/)
})

test('材质模式同步桌面端全部列表字段和编辑字段', () => {
  const page = read('pages/purchase/steelPrice/index.vue')
  const api = read('pages/purchase/api/purchase/steelPrice.js')
  const materialShapeOptions = page.match(/const materialShapeOptions = \[([\s\S]*?)\n\]/)?.[1] || ''
  for (const label of ['材质', '圆方料', '规格', '时效处理', '重量公差', '单价', '单位', '币种', '税率', '含税口径', '供应商', '有效状态', '审批状态']) {
    assert.match(page, new RegExp(label))
  }
  assert.match(materialShapeOptions, /方料[\s\S]*圆料/)
  assert.doesNotMatch(materialShapeOptions, /圆环料|value: 'ring'/)
  for (const field of ['materialMark', 'materialShape', 'specification', 'dimensionBasis', 'dimensionStart', 'dimensionEnd', 'unitPrice', 'currency', 'taxRate', 'taxIncluded', 'weightToleranceMinusPercent', 'weightTolerancePlusPercent', 'supplierIds', 'effectiveStatus', 'approvalStatus']) {
    assert.match(page, new RegExp(field))
  }
  assert.match(page, /agingSupportedLabel/)
  assert.match(page, /agingPriceText/)
  assert.match(page, /规格范围必须为非负数/)
  assert.match(page, /税率必须是 0 至 100 的数字/)
  assert.match(page, /重量公差必须是 0 至 100 的数字/)
  assert.match(api, /normalizePageResponse/)
  assert.match(api, /material_shape/)
  assert.match(api, /\/master\/steel-price\/list/)
  assert.match(api, /http\.get/)
  assert.match(api, /http\.post/)
  assert.match(api, /http\.put/)
  assert.match(api, /http\.delete/)
  assert.match(api, /cleanPayload/)
})
