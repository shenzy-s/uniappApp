import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (file) => readFileSync(resolve(root, file), 'utf8')

test('processor maintenance pages are registered in a dedicated subpackage', () => {
  const pages = JSON.parse(read('pages.json'))
  const pkg = pages.subPackages.find((item) => item.root === 'pages/supplyChain')
  assert.ok(pkg)
  assert.deepEqual(pkg.pages.map((item) => item.path), [
    'processorInfo/index',
    'processorInfo/detail',
    'processorRejectReason/index',
    'processorMaterialReceiptExceptionReason/index',
    'processorInquiryTiming/index',
  ])
})

test('web processor maintenance routes map to mobile pages', () => {
  const home = read('pages/index/index.vue')
  for (const route of [
    'outsource/processorInfo',
    'outsource/processorRejectReason',
    'outsource/processorMaterialReceiptExceptionReason',
    'outsource/processorInquiryTiming',
  ]) assert.match(home, new RegExp(`['"]${route}['"]`))
})

test('supplier and processor reject-reason menus keep distinct mobile mappings', () => {
  const home = read('pages/index/index.vue')
  assert.match(home, /parentName: '供应商协同',[\s\S]*?path: '\/pages\/purchase\/supplierRejectReason\/index'[\s\S]*?permissions: \['supplyChain:supplierRejectReason:list'\]/)
  assert.match(home, /parentName: '加工商协同',[\s\S]*?path: '\/pages\/supplyChain\/processorRejectReason\/index'/)
  assert.match(home, /permissions: \['supplyChain:processorRejectReason:list'\]/)
  assert.match(home, /outsource\/processorRejectReason\|processorRejectReason\|拒单原因维护/)
  assert.match(home, /function ensureProcessorRejectReasonItem\(groups = \[\]\)/)
  assert.match(home, /ensureProcessorRejectReasonItem\(buildCatalogGroups\(\)\)/)
  assert.match(home, /ensureProcessorRejectReasonItem\(buildBackendGroups\(\)\)/)
})

test('maintenance APIs preserve backend permission contracts and paths', () => {
  const cases = [
    ['processorRejectReason', 'processor-order-reject-reasons', 'processorRejectReason'],
    ['processorMaterialReceiptExceptionReason', 'processor-material-receipt-exception-reasons', 'processorMaterialReceiptExceptionReason'],
    ['processorInquiryTiming', 'processor-inquiry-timings', 'processorInquiryTiming'],
    ['processorInfo', 'supply-chain/processor-info', 'processorInfo'],
  ]
  for (const [file, endpoint, permission] of cases) {
    const source = read(`pages/supplyChain/api/${file}.js`)
    assert.match(source, new RegExp(endpoint))
    const page = file === 'processorInfo'
      ? read('pages/supplyChain/processorInfo/index.vue')
      : file === 'processorInquiryTiming'
        ? read('pages/supplyChain/processorInquiryTiming/index.vue')
        : file === 'processorRejectReason'
          ? read('pages/supplyChain/processorRejectReason/index.vue')
          : read('pages/supplyChain/processorMaterialReceiptExceptionReason/index.vue')
    assert.match(page, new RegExp(`supplyChain:${permission}`))
  }
})

test('reason maintenance keeps backend reason codes read-only', () => {
  const source = read('pages/supplyChain/components/ReasonMaintenancePage.vue')
  assert.doesNotMatch(source, /item\.code/)
  assert.doesNotMatch(source, /v-model="form\.code"/)
  assert.match(source, /sortOrder/)
})

test('reason maintenance matches web card controls', () => {
  const source = read('pages/supplyChain/components/ReasonMaintenancePage.vue')
  assert.match(source, /<radio-group v-if="canEdit" class="status-radios"/)
  assert.match(source, /:value="String\(item\.status\)"/)
  assert.match(source, /statusEditOptions/)
  assert.match(source, /@change="changeStatus\(item, \$event\)"/)
  assert.doesNotMatch(source, /@click="toggle\(item\)"/)
  assert.doesNotMatch(source, /item\.updatedAt \|\| item\.createdAt/)
  assert.match(source, />修改<\/button>/)
})

test('processor reason lists remove empty filters before mobile GET requests', () => {
  for (const [file, endpoint] of [
    ['processorRejectReason', 'processor-order-reject-reasons'],
    ['processorMaterialReceiptExceptionReason', 'processor-material-receipt-exception-reasons'],
  ]) {
    const source = read(`pages/supplyChain/api/${file}.js`)
    assert.match(source, /function cleanQuery\(params = \{\}\)/)
    assert.match(source, new RegExp(`http\\.get\\('/outsource/${endpoint}', cleanQuery\\(params\\)\\)`))
    assert.match(source, /value !== undefined && value !== null && String\(value\)\.trim\(\) !== ''/)
  }
})
test('supply-chain pages only import the component packaged with their subpackage', () => {
  for (const file of [
    'pages/supplyChain/processorRejectReason/index.vue',
    'pages/supplyChain/processorMaterialReceiptExceptionReason/index.vue',
  ]) {
    const source = read(file)
    assert.match(source, /import ReasonMaintenancePage from '\.\.\/components\/ReasonMaintenancePage\.vue'/)
    assert.doesNotMatch(source, /components\/supply-chain\/ReasonMaintenancePage/)
  }
})

test('supply-chain reason maintenance uses the shared main-package guard', () => {
  const source = read('pages/supplyChain/components/ReasonMaintenancePage.vue')
  assert.match(source, /from '\.\.\/\.\.\/\.\.\/router\/guard'/)
  assert.doesNotMatch(source, /pages\/processor\/router\/guard|\.\.\/\.\.\/processor\/router\/guard/)
})

test('processor reason list removes empty filters before the mobile GET request', () => {
  const source = read('pages/supplyChain/api/processorRejectReason.js')
  assert.match(source, /function cleanQuery\(params = \{\}\)/)
  assert.match(source, /http\.get\('\/outsource\/processor-order-reject-reasons', cleanQuery\(params\)\)/)
  assert.match(source, /value !== undefined && value !== null && String\(value\)\.trim\(\) !== ''/)
})

test('processor account can fall back to the self-scoped detail endpoint', () => {
  const api = read('pages/supplyChain/api/processorInfo.js')
  const page = read('pages/supplyChain/processorInfo/index.vue')
  assert.match(api, /processor-info\/self/)
  assert.match(page, /api\.self\(\)/)
})

test('processor list opens a detail page with Web maintenance sections', () => {
  const list = read('pages/supplyChain/processorInfo/index.vue')
  const detail = read('pages/supplyChain/processorInfo/detail.vue')
  assert.match(list, /navigateTo\(\{url:`\/pages\/supplyChain\/processorInfo\/detail\?id=/)
  for (const label of ['基本信息', '对账方式', '工序标价', '热处理材质']) assert.match(detail, new RegExp(label))
  assert.match(detail, /saveProcessPrices/)
  assert.match(detail, /saveMaterialPrices/)
  assert.match(detail, /reconcilePriceApi\.configs/)
  assert.match(detail, /detailCanEdit/)
  assert.match(detail, /openBasicForm/)
  assert.doesNotMatch(detail, /class="nav-title"/)
  assert.match(detail, /class="secondary edit-basic"/)
  assert.match(detail, /v-model="row\.taxRate"/)
  assert.match(detail, /taxIncluded/)
  assert.match(detail, /deleteProcess\(/)
  assert.match(detail, /deleteMaterial\(/)
  assert.match(detail, /@click="addProcess"/)
  assert.match(detail, /@click="addMaterial"/)
  assert.match(detail, /function addProcess/)
  assert.match(detail, /function addMaterial/)
  assert.match(read('pages/supplyChain/api/processorInfo.js'), /deleteProcessPrice/)
  assert.match(read('pages/supplyChain/api/processorInfo.js'), /deleteMaterialPrice/)
})
