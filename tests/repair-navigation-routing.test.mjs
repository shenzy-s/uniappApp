import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8')
const moduleUrl = `data:text/javascript;base64,${Buffer.from(read('utils/repairNavigation.js')).toString('base64')}`
const navigation = await import(moduleUrl)

const {
  REPAIR_ENTRY_TYPE,
  normalizeRepairRouteQuery,
  resolveRepairEntryType,
  resolveRepairMobilePath,
} = navigation

test('quality flowType takes /abnormal/repair to the quality page', () => {
  const result = resolveRepairMobilePath({ path: '/abnormal/repair', query: { flowType: 'quality_dispatch' } })
  assert.equal(result.entryType, REPAIR_ENTRY_TYPE.QUALITY)
  assert.equal(result.path, '/pages/exception/quality-repair/index')
})

test('snake_case quality flow type is normalized', () => {
  const result = resolveRepairMobilePath({ path: '/abnormal/repair', query: { flow_type: 'quality_dispatch' } })
  assert.equal(result.entryType, REPAIR_ENTRY_TYPE.QUALITY)
  assert.equal(result.query.flowType, 'quality_dispatch')
})

test('quality businessType selects the quality page', () => {
  assert.equal(resolveRepairEntryType({ businessType: 'quality_dispatch' }), REPAIR_ENTRY_TYPE.QUALITY)
})

test('repair_order businessType selects the standard page', () => {
  const result = resolveRepairMobilePath({ business_type: 'repair_order' })
  assert.equal(result.entryType, REPAIR_ENTRY_TYPE.STANDARD)
  assert.equal(result.path, '/pages/exception/repair-order/index')
})

test('/abnormal/repair without a quality marker remains a standard repair entry', () => {
  assert.equal(resolveRepairMobilePath('/abnormal/repair').path, '/pages/exception/repair-order/index')
})

test('JSON query strings are parsed', () => {
  const query = normalizeRepairRouteQuery('{"flow_type":"quality_dispatch","repair_no":"Q-17"}')
  assert.equal(query.flowType, 'quality_dispatch')
  assert.equal(query.repairNo, 'Q-17')
})

test('URL query strings are decoded', () => {
  const query = normalizeRepairRouteQuery('?businessType=repair_order&repairNo=R%202')
  assert.equal(query.businessType, 'repair_order')
  assert.equal(query.repairNo, 'R 2')
})

test('detail flow type can correct an ambiguous generic route', () => {
  const result = resolveRepairMobilePath({
    path: '/abnormal/repair',
    businessType: 'repair_order',
    detail: { flow_type: 'quality_dispatch' },
  })
  assert.equal(result.entryType, REPAIR_ENTRY_TYPE.QUALITY)
})

test('routing preserves detail, source and unknown query values', () => {
  const result = resolveRepairMobilePath({
    path: '/abnormal/repair?flowType=quality_dispatch',
    query: {
      repairId: 12,
      repairNo: 'Q/12',
      exceptionId: 9,
      from: 'message',
      autoOpen: 1,
      futureFlag: 'keep-me',
    },
  })
  assert.equal(result.query.futureFlag, 'keep-me')
  const parsed = new URL(`https://mobile.example${result.url}`)
  assert.equal(parsed.pathname, '/pages/exception/quality-repair/index')
  assert.equal(parsed.searchParams.get('repairId'), '12')
  assert.equal(parsed.searchParams.get('repairNo'), 'Q/12')
  assert.equal(parsed.searchParams.get('exceptionId'), '9')
  assert.equal(parsed.searchParams.get('from'), 'message')
  assert.equal(parsed.searchParams.get('autoOpen'), '1')
  assert.equal(parsed.searchParams.get('futureFlag'), 'keep-me')
})

test('backend-shaped catalog input resolves to one visible quality entry', () => {
  const catalogNode = {
    title: '品质异常处理',
    canonicalPath: '/abnormal/repair',
    query: { flowType: 'quality_dispatch' },
  }
  const result = resolveRepairMobilePath({ path: catalogNode.canonicalPath, query: catalogNode.query })
  assert.equal(result.url, '/pages/exception/quality-repair/index?flowType=quality_dispatch')

  const home = read('pages/index/index.vue')
  assert.match(home, /name: '品质异常处理'[\s\S]*routeKeys: \['quality:dispatch'\]/)
  assert.match(home, /name: '整修单管理'[\s\S]*hideFromHome: true/)
  assert.match(home, /function canDisplayMenuItem\(item = \{\}\) \{[\s\S]*item\.hideFromHome/)
  assert.match(home, /resolveRepairMobilePath\(\{ path: route\.path \|\| route\.component, query: repairQuery \}\)/)
})

test('pages retain standard creation and protect both detail boundaries', () => {
  const standard = read('pages/exception/repair-order/index.vue')
  const quality = read('pages/exception/quality-repair/index.vue')
  assert.match(standard, /String\(options\.create \|\| ''\) === '1'/)
  assert.match(standard, /excludeFlowType: REPAIR_ENTRY_TYPE\.QUALITY/)
  assert.match(standard, /if \(isQualityDetail\.value\)[\s\S]*uni\.redirectTo/)
  assert.match(quality, /flow\.availableActions = \[\][\s\S]*flow\.hasAllowedActions = false[\s\S]*uni\.redirectTo/)
  assert.match(quality, /flowType: REPAIR_ENTRY_TYPE\.QUALITY/)
})

test('message, workflow todo and part creation use the shared resolver', () => {
  const message = read('pages/message/index.vue')
  const todo = read('pages/workflow/todo/index.vue')
  const part = read('pages/system/part/index.vue')
  assert.match(message, /function openRepairMessage\([\s\S]*resolveRepairMobilePath\([\s\S]*businessType/)
  assert.match(todo, /function openRepairBusiness\([\s\S]*resolveRepairMobilePath\([\s\S]*businessType/)
  assert.match(part, /businessType: REPAIR_ENTRY_TYPE\.STANDARD[\s\S]*create: 1[\s\S]*resolveRepairMobilePath|resolveRepairMobilePath\([\s\S]*businessType: REPAIR_ENTRY_TYPE\.STANDARD[\s\S]*create: 1/)
})
