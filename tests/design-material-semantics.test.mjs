import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const helperSource = readFileSync(new URL('../utils/designMaterialSemantics.js', import.meta.url), 'utf8')
const helper = await import(`data:text/javascript;base64,${Buffer.from(helperSource).toString('base64')}`)
const orderPageSource = readFileSync(new URL('../pages/design/order/index.vue', import.meta.url), 'utf8')
const designAiPageSource = readFileSync(new URL('../pages/design/aiConversation/index.vue', import.meta.url), 'utf8')
const designAiApiSources = [
  readFileSync(new URL('../api/design/aiConversation.js', import.meta.url), 'utf8'),
  readFileSync(new URL('../pages/design/api/design/aiConversation.js', import.meta.url), 'utf8'),
]
const designManagerApiSources = [
  readFileSync(new URL('../api/design/managerAiConversation.js', import.meta.url), 'utf8'),
  readFileSync(new URL('../pages/design/api/design/managerAiConversation.js', import.meta.url), 'utf8'),
]

test('材料类别 helper 兼容字段命名和 Web 类别别名', () => {
  for (const source of [
    { materialCategory: 'steel' },
    { material_category: 'steel_plate' },
    { materialCategoryLabel: '原材料' },
    { material_category_label: '钢材' },
    { materialType: 'raw_material' },
    { material_type: 'steel_material' },
  ]) {
    assert.equal(helper.normalizeMaterialCategory(source), 'steel')
  }

  for (const value of ['hardware', 'hardware_standard', 'hardware_material', '五金', '标准件']) {
    assert.equal(helper.normalizeMaterialCategory({ materialCategory: value }), 'hardware')
  }

  for (const value of ['mixed', 'multi_purchase', 'steel_hardware', '钢料＋五金', '钢料/五金']) {
    assert.equal(helper.normalizeMaterialCategory({ materialCategory: value }), 'mixed')
  }

  assert.equal(helper.normalizeMaterialCategory({ materialCategory: '钢料', materialCategoryLabel: '五金' }), 'mixed')
})

test('材料类型按字段优先级展示并统一圆环料文案', () => {
  assert.equal(helper.materialTypeDisplay({ materialType: '圆环', materialShape: '圆料' }), '圆环料')
  assert.equal(helper.materialTypeDisplay({ material_type: '方料' }), '方料')
  assert.equal(helper.materialTypeDisplay({ material_shape: '圆环' }), '圆环料')
  assert.equal(helper.materialTypeDisplay({ attached_order_material_shape: '圆料' }), '圆料')
})

test('明细集合严格区分全钢料、五金和混合类别', () => {
  assert.equal(helper.resolveMaterialCollectionCategory([
    { materialCategory: 'steel_plate' },
    { material_category_label: '钢料' },
  ]), 'steel')
  assert.equal(helper.resolveMaterialCollectionCategory([
    { materialCategory: 'hardware_standard' },
    { materialCategoryLabel: '标准件' },
  ]), 'hardware')
  assert.equal(helper.resolveMaterialCollectionCategory([
    { materialCategory: 'steel_plate' },
    { materialCategory: 'hardware_standard' },
  ]), 'mixed')
  assert.equal(helper.resolveMaterialCollectionCategory([
    { materialCategory: 'steel_plate' },
    {},
  ]), 'mixed')
  assert.equal(helper.resolveMaterialCollectionCategory([
    { drawingPreviewUrl: '/purchase/drawing/resource/42/preview' },
  ]), 'mixed')
})

test('图纸区域对非全钢料显示可用资源或明确图纸状态', () => {
  assert.equal(helper.shouldShowMaterialDrawing('steel', { canPreview: true }), false)
  assert.equal(helper.shouldShowMaterialDrawing('steel', { hasStatus: true }), false)
  assert.equal(helper.shouldShowMaterialDrawing('hardware', { canPreview: true }), true)
  assert.equal(helper.shouldShowMaterialDrawing('mixed', { canDownload: true }), true)
  assert.equal(helper.shouldShowMaterialDrawing('hardware', { hasStatus: true }), true)
  assert.equal(helper.shouldShowMaterialDrawing('mixed', { hasStatus: true }), true)
  assert.equal(helper.shouldShowMaterialDrawing('hardware', {}), false)
  assert.equal(helper.shouldShowMaterialDrawing('mixed', { canPreview: false, canDownload: false }), false)
})

test('设计订单页接入统一材料语义并归一化材料类型字段', () => {
  assert.match(orderPageSource, /from '\.\.\/\.\.\/\.\.\/utils\/designMaterialSemantics'/)
  assert.match(orderPageSource, /材料类型 \{\{ displayText\(materialTypeDisplay\(item\)\) \}\}/)
  assert.match(orderPageSource, /materialCategoryLabel: item\.materialCategoryLabel \?\? item\.material_category_label/)
  assert.match(orderPageSource, /materialType: item\.materialType \?\? item\.material_type/)
  assert.match(orderPageSource, /materialShape: item\.materialShape \?\? item\.material_shape/)
  assert.match(orderPageSource, /attachedOrderMaterialShape: item\.attachedOrderMaterialShape \?\? item\.attached_order_material_shape/)
  assert.match(orderPageSource, /resolveMaterialCollectionCategory\(detail\.items, detail\)/)
  assert.match(orderPageSource, /v-if="showMaterialDrawing\(item\)" class="material-drawing"/)
})

test('设计人员订单详情复用统一材料语义', () => {
  assert.match(designAiPageSource, /from '\.\.\/\.\.\/\.\.\/utils\/designMaterialSemantics'/)
  assert.match(designAiPageSource, /materialTypeDisplay\(item\)/)
  assert.match(designAiPageSource, /resolveMaterialCollectionCategory\(items,/)
})

test('设计人员订单详情保留订单级错误并尊重图纸访问状态', () => {
  assert.match(designAiPageSource, /const orderDetailErrors = ref\(\{\}\)/)
  assert.match(designAiPageSource, /orderDetailErrors\[designOrderId\(row\)\]/)
  assert.match(designAiPageSource, /@click\.stop="retryOrderDetail\(row\)"/)
  assert.match(designAiPageSource, /const drawingAccessStatus = firstRecordText\(records, \['drawingAccessStatus', 'drawing_access_status'/)
  assert.match(designAiPageSource, /function orderDrawingAccessAllowed\(item = \{\}\)/)
  assert.match(designAiPageSource, /\['unavailable', 'denied', 'forbidden'/)
  assert.match(designAiPageSource, /function orderDrawingCanPreview\(item = \{\}\) \{ return orderDrawingAccessAllowed\(item\)/)
  assert.match(designAiPageSource, /function orderDrawingCanDownload\(item = \{\}\) \{ return orderDrawingAccessAllowed\(item\)/)
  assert.match(designAiPageSource, /<text>供应商<\/text>/)
  assert.match(designAiPageSource, /<text>修改原因<\/text>/)
  assert.match(designAiPageSource, /\.detail-row\.kind-hardware \{ grid-template-columns:[^;]+; \}/)
  assert.match(designAiPageSource, /\.detail-row\.kind-steel \{ grid-template-columns:[^;]+; \}/)
  assert.match(designAiPageSource, /\.detail-row\.kind-mixed \{ grid-template-columns:[^;]+; \}/)
})

test('设计订单列表 API 镜像透传下游非成功业务码', () => {
  for (const source of [...designAiApiSources, ...designManagerApiSources]) {
    assert.match(source, /const data = await designOrderApi\.list\(params\)/)
    assert.match(source, /if \(data && data\.code !== undefined && Number\(data\.code\) !== API_CODE_SUCCESS\) return data/)
    assert.match(source, /const rows = normalizeList\(data\)/)
  }
})

test('设计人员订单详情刷新会清理旧明细缓存并保留图纸访问状态', () => {
  assert.match(designAiPageSource, /orderDetails\.value = \{\}/)
  assert.match(designAiPageSource, /orderDetailErrors\.value = \{\}/)
  assert.match(designAiPageSource, /expandedOrders\.value = \{\}/)
  assert.match(designAiPageSource, /function orderDrawingIsUnavailable\(item = \{\}\)/)
  assert.match(designAiPageSource, /\['unavailable', 'denied', 'forbidden'/)
  assert.match(designAiPageSource, /function orderDrawingStatusLabel\(item = \{\}\)/)
  assert.match(designAiPageSource, /return '图纸不可用'/)
  assert.match(designAiPageSource, /<text :class="\['drawing-status', orderDrawingStatusClass\(item\)\]">\{\{ orderDrawingStatusLabel\(item\) \}\}<\/text>/)
})
