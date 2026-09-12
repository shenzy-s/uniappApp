import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/purchase/aiConversation/index.vue', import.meta.url), 'utf8')
const statusSheet = readFileSync(new URL('../components/purchase/NormalPurchaseOrderStatusSheet.vue', import.meta.url), 'utf8')
const quoteStatus = readFileSync(new URL('../components/purchase-agent-quote-status/purchase-agent-quote-status.vue', import.meta.url), 'utf8')
const quoteDetailSheet = readFileSync(new URL('../components/purchase-agent-quote-detail-sheet/purchase-agent-quote-detail-sheet.vue', import.meta.url), 'utf8')
const workbenchApi = readFileSync(new URL('../pages/purchase/api/purchase/aiWorkbench.js', import.meta.url), 'utf8')

test('普通采购树按模具、采购申请、采购单三层呈现', () => {
  assert.match(page, /normalWorkbenchGroups/)
  assert.match(page, /workbenchPurchaseOrderRows\(row\)/)
  assert.match(page, /function workbenchPurchaseOrderRows\(row = \{\}\) \{[\s\S]*?workbenchPurchaseOrderLabel\(left\)\.localeCompare\(workbenchPurchaseOrderLabel\(right\), 'zh-CN', \{ numeric: true \}\)/)
  assert.match(page, /const normalWorkbenchPurchaseOrderCount = computed\(\(\) => normalWorkbenchGroups\.value\.reduce\(/)
  assert.match(page, /workbenchPanelTitle[\s\S]*?normalWorkbenchPurchaseOrderCount\.value/)
  assert.match(page, /workbenchRowTitle\(row\)/)
  assert.match(page, /workbenchPurchaseOrderLabel\(purchaseOrder, purchaseOrderIndex\)/)
  assert.match(page, /采购类型 \{\{ row\.workbenchTypeLabel \|\| workbenchRowType\(row\) \}\}/)
  assert.match(page, /采购类型 \{\{ workbenchRowType\(purchaseOrder\) \}\}/)
  assert.match(page, /交期 \{\{ workbenchRowDeliveryDate\(row\) \}\}/)
  assert.match(page, /交期 \{\{ workbenchRowDeliveryDate\(purchaseOrder\) \}\}/)
  assert.match(page, /@click="openNormalPurchaseOrder\(purchaseOrder, row\)"/)
  const purchaseOrderRow = page.match(/<button class="workbench-execution-row"[\s\S]*?<\/button>/)?.[0] || ''
  assert.doesNotMatch(purchaseOrderRow, /<uni-icons/)
})

test('普通采购目录保留 Web 接口顺序并一次加载完整目录页', () => {
  assert.match(page, /const PURCHASE_WORKBENCH_LIST_PARAMS = Object\.freeze\(\{[\s\S]*?pageSize: 100[\s\S]*?todoOnly: true/)
  assert.match(page, /return Array\.from\(groups\.values\(\)\)/)
  assert.doesNotMatch(page, /rows: group\.rows\.sort\(/)
  assert.doesNotMatch(page, /return Array\.from\(groups\.values\(\)\)[\s\S]*?\.sort\(\(left, right\) => left\.label\.localeCompare/)
})

test('第三层不再直接渲染旧的树内采购单明细', () => {
  assert.doesNotMatch(page, /@click="toggleTodoDetails\(purchaseOrder\)"/)
  assert.doesNotMatch(page, /todoDetailExpanded\(purchaseOrder\)/)
  assert.doesNotMatch(page, /todoActions\(purchaseOrder\)/)
  assert.match(page, /false && arrayLength\(todoActions\(row\)\)/)
  assert.match(page, /false && todoDetailExpanded\(row\)/)
  assert.match(page, /false && todoSplitExpanded\(row\)/)
  assert.match(page, /<normal-purchase-order-status-sheet/)
  assert.match(page, /function openNormalPurchaseOrder\(order = \{\}, request = \{\}\)/)
})

test('采购单状态底部窗口提供状态元信息和关闭事件', () => {
  assert.match(statusSheet, /defineProps\(/)
  assert.match(statusSheet, /actionTitle/)
  assert.match(statusSheet, /deliveryDate/)
  assert.match(statusSheet, /statusLabel/)
  assert.match(statusSheet, /emit\('close'\)/)
  assert.match(page, /@close="closeNormalPurchaseOrder"/)
})

test('采购单状态窗口的内容区域允许上下滑动', () => {
  assert.match(statusSheet, /<scroll-view scroll-y class="normal-order-sheet-body">/)
  assert.doesNotMatch(statusSheet, /normal-order-sheet-layer" @touchmove\.stop\.prevent/)
  assert.match(statusSheet, /\.normal-order-sheet\{[^}]*height:90vh;[^}]*max-height:90vh/)
})

test('报价供应商列表展示状态摘要并按报价状态提供操作', () => {
  const supplierList = quoteStatus.match(/<view v-for="candidate in candidates"[\s\S]*?<\/view>\s*<\/view>\s*<view v-else-if/)?.[0] || ''
  assert.match(supplierList, /candidate\.supplierName/)
  assert.match(supplierList, /总报价/)
  assert.match(supplierList, /candidate\.statusLabel/)
  assert.match(supplierList, /candidate\.replyLabel/)
  assert.match(supplierList, /candidate\.quotedAt/)
  assert.match(supplierList, /candidate\.deliveryDate/)
  assert.match(supplierList, /candidate\.deadlineLabel/)
  assert.match(supplierList, /class="supplier-detail-trigger"/)
  assert.match(supplierList, /class="supplier-remind-trigger"/)
  assert.match(supplierList, /v-else/)
  assert.match(quoteStatus, /v-if="compareVisible && quotedCount > 0"/)
  assert.match(quoteStatus, /if \(!props\.compareEnabled \|\| !quotedCount\.value\) return/)
  assert.doesNotMatch(supplierList, /supplierMeta\(candidate\)/)
  assert.doesNotMatch(supplierList, /expandedRows/)
  assert.doesNotMatch(supplierList, /toggle\(candidate\)/)
})

test('供应商报价明细使用独立子弹窗，不关闭采购单父弹窗', () => {
  assert.match(quoteStatus, /defineEmits\(\['compare', 'detail', 'remind', 'retry'\]\)/)
  assert.match(quoteStatus, /class="supplier-detail-trigger"/)
  assert.match(quoteStatus, /@click\.stop="openDetail\(candidate\)"/)
  assert.match(quoteStatus, /@click\.stop="remind\(candidate\)"/)
  assert.match(page, /<purchase-agent-quote-detail-sheet[\s\S]*:visible="Boolean\(activeNormalPurchaseQuoteSupplier\)"/)
  assert.match(page, /function openNormalPurchaseQuoteSupplier\(candidate = \{\}, owner = null\)/)
  assert.match(page, /function closeNormalPurchaseQuoteSupplier\(\)/)
  assert.match(page, /@compare="openNormalPurchaseOrderPriceApproval"/)
  assert.match(page, /@detail="openNormalPurchaseQuoteSupplier\(\$event, activeNormalPurchaseOrderOrder\)"/)
  assert.match(page, /@remind="remindNormalPurchaseQuote\(\$event, activeNormalPurchaseOrderOrder\)"/)
  assert.match(page, /async function remindNormalPurchaseQuote\(candidate = \{\}, owner = null\)[\s\S]*?target\.hasQuote[\s\S]*?purchaseAiWorkbenchApi\.remindQuote\(payload\)/)
  assert.doesNotMatch(page, /<purchase-agent-quote-detail-sheet[\s\S]*@compare=/)
  assert.doesNotMatch(page, /<purchase-agent-quote-detail-sheet[\s\S]*:compare-visible=/)
  assert.match(page, /purchaseAiWorkbenchApi\.submitQuotes\(/)
  assert.match(page, /quoteSelectionMode: 'current_supplier'/)
  assert.match(quoteDetailSheet, /class="quote-detail-layer"/)
  assert.match(quoteDetailSheet, /scroll-view scroll-y class="quote-detail-body"/)
  assert.match(quoteDetailSheet, /preview-drawing/)
  assert.match(quoteDetailSheet, /download-drawing/)
  assert.doesNotMatch(quoteDetailSheet, /quote-detail-primary/)
  assert.doesNotMatch(quoteDetailSheet, /compareVisible/)
})

test('待接单弹窗提供与 Web 同源的供应商发货地址确认', () => {
  assert.match(workbenchApi, /getPurchaseDeliveryInstruction\(purchaseOrderId\)[\s\S]*delivery-instruction/)
  assert.match(workbenchApi, /savePurchaseDeliveryInstruction\(purchaseOrderId, payload = \{\}\)[\s\S]*method: 'PUT'/)
  assert.match(workbenchApi, /savePurchaseDeliveryInstruction\(purchaseOrderId, payload = \{\}\)[\s\S]*delivery-instruction/)
  assert.match(page, /activeNormalPurchaseOrderAction\.kind === 'acceptance'[\s\S]*normal-purchase-delivery-card/)
  assert.match(page, /loadNormalPurchaseDeliveryInstruction\(target\)/)
  assert.match(page, /saveNormalPurchaseDeliveryAddress\(\)/)
  assert.match(page, /remark: '采购工作台确认供应商发货地址'/)
  assert.match(page, /确认发货地址/)
})
