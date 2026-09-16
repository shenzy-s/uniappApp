import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

test('仓库待办汇总在移动端保持一行三列', () => {
  const api = read('api/warehouse/aiConversation.js')
  const page = read('pages/warehouse/aiConversation/index.vue')
  const mobileStyles = page.slice(page.indexOf('@media screen and (max-width: 480px)'))

  assert.match(api, /role-queue\/\$\{encodeURIComponent\(role\.key\)\}\$\{query\}/)
  assert.match(page, /\.summary-card,\.order-stats \{[^}]*grid-template-columns: repeat\(3, 1fr\)/)
  assert.doesNotMatch(mobileStyles, /\.summary-card[^}]*grid-template-columns: 1fr/)
  assert.doesNotMatch(mobileStyles, /\.summary-card view[^}]*border-right: 0/)
})

test('仓库待办按业务折叠，精简卡片点击后在弹层展示明细和操作', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')
  const compactTemplate = page.slice(page.indexOf('<view v-if="warehouseOperationalTasks.length || warehouseMaterialHandoffTasks.length"'), page.indexOf('<view v-if="warehouseOutsourceSupplyTasks.length"'))
  const dialogTemplate = page.slice(page.indexOf('<uni-popup ref="warehouseTaskPopup"'), page.indexOf('<uni-popup ref="inventoryQueryPopup"'))

  assert.match(page, /const warehousePrimaryOpen = ref\(false\)/)
  assert.match(page, /const warehouseOutsourceOpen = ref\(false\)/)
  assert.match(compactTemplate, /仓库待处理/)
  assert.match(compactTemplate, /warehouseInboundCardMeta\(task\)/)
  assert.match(compactTemplate, /openWarehouseTask\(task\)/)
  assert.match(page, /\.compact-task-card \{[^}]*display: block;/)
  assert.doesNotMatch(compactTemplate, /detail-table|ERP 操作/)
  assert.match(dialogTemplate, /warehouseTaskDetails\(activeWarehouseTask\)/)
  assert.match(dialogTemplate, /submitWarehouseTask\(activeWarehouseTask\)/)
  assert.match(dialogTemplate, /warehouseTaskActionLabel\(activeWarehouseTask\)/)
})

test('仓库待处理固定显示在班次备料和委外供料发货之前', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')
  const warehouseGroupIndex = page.indexOf('<view v-if="warehouseOperationalTasks.length || warehouseMaterialHandoffTasks.length"')
  const handoffGroupIndex = page.indexOf('<view v-for="task in warehouseMaterialHandoffTasks"')
  const outsourceGroupIndex = page.indexOf('<view v-if="warehouseOutsourceSupplyTasks.length"')

  assert.ok(warehouseGroupIndex >= 0, 'warehouse group should render')
  assert.ok(warehouseGroupIndex < handoffGroupIndex, 'warehouse group should be first in the todo list')
  assert.ok(warehouseGroupIndex < outsourceGroupIndex, 'warehouse group should remain above outsource supply')
})

test('仓库待处理将任务数量放在副标题，并在标题行右侧显示单一折叠箭头', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')
  const warehouseGroup = page.slice(
    page.indexOf('<view v-if="warehouseOperationalTasks.length || warehouseMaterialHandoffTasks.length"'),
    page.indexOf('<view v-if="warehousePrimaryOpen && warehouseMaterialHandoffTasks.length"')
  )

  assert.match(warehouseGroup, /\{\{ warehousePrimaryTaskCount \}\} 项仓库任务/)
  assert.match(warehouseGroup, /<uni-icons :type="warehousePrimaryOpen \? 'up' : 'down'" size="16" color="#1d4ed8" \/>/)
  assert.doesNotMatch(warehouseGroup, /warehouse-toggle/)
  assert.doesNotMatch(warehouseGroup, /<text>\{\{ warehousePrimaryTaskCount \}\}<\/text>/)
})

test('入库确认卡片展示与管理端一致的摘要和四项关键字段', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')
  const warehouseGroup = page.slice(
    page.indexOf('<view v-if="warehouseOperationalTasks.length || warehouseMaterialHandoffTasks.length"'),
    page.indexOf('<view v-if="warehousePrimaryOpen && warehouseMaterialHandoffTasks.length"')
  )

  assert.match(warehouseGroup, /<text class="compact-task-eyebrow">\{\{ warehouseTaskActionKind\(task\) === 'processorInbound' \? '加工商成品' : '仓库待处理' \}\}<\/text>/)
  assert.match(warehouseGroup, /warehouseInboundSummary\(task\)/)
  assert.match(warehouseGroup, /warehouseInboundCardMeta\(task\)/)
  assert.match(warehouseGroup, /明细 \/ 办理/)
  assert.match(page, /function warehouseInboundSummary\(task = \{\}\)/)
  assert.match(page, /label: '发货单'/)
  assert.match(page, /label: '待确认'/)
  assert.match(page, /label: '明细'/)
  assert.match(page, /label: '收货点'/)
  assert.match(page, /return inboundTypeLabel\(task, taskPayload\(task\)\)/)
})

test('入库确认卡片使用紧凑标签和分区信息网格', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /\.warehouse-group \.compact-task-head \.tag \{[^}]*border-radius: 8rpx;/)
  assert.match(page, /\.warehouse-group \.compact-task-head \.tag\.warning \{[^}]*background: #fff7ed;/)
  assert.match(page, /\.warehouse-group \.compact-task-head \.tag\.blue \{[^}]*background: #eff6ff;/)
  assert.match(page, /\.warehouse-group \.compact-task-meta\.inbound-detail-meta \{[^}]*gap: 0;[^}]*border: 1rpx solid #dce6f1;/)
  assert.match(page, /\.warehouse-group \.compact-task-meta\.inbound-detail-meta > view:nth-child\(odd\) \{[^}]*border-right: 1rpx solid #e7eef6;/)
})

test('班次备料、二次确认和历史记录随仓库待处理一起折叠', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')
  const warehouseGroup = page.slice(
    page.indexOf('<view v-if="warehouseOperationalTasks.length || warehouseMaterialHandoffTasks.length"'),
    page.indexOf('<view v-if="warehouseReconcileTasks.length"')
  )

  assert.match(warehouseGroup, /v-if="warehousePrimaryOpen && warehouseMaterialHandoffTasks\.length" class="warehouse-handoff-list"/)
  assert.match(warehouseGroup, /v-for="task in warehouseMaterialHandoffTasks"/)
  assert.match(warehouseGroup, /班次备料待办/)
  assert.match(warehouseGroup, /二次确认管理/)
  assert.match(warehouseGroup, /历史操作记录/)
  assert.match(page, /const warehousePrimaryTaskCount = computed\(\(\) => warehouseOperationalTasks\.value\.length \+ warehouseMaterialHandoffTasks\.value\.length\)/)
})

test('仓库 Agent 待办动作直接调用 ERP，不通过 Agent 写接口', () => {
  const api = read('api/warehouse/aiConversation.js')

  assert.doesNotMatch(api, /\/api\/warehouse\/actions\//)
  assert.match(api, /http\.post\([\s\S]*\/purchase\/arrival-confirm\//)
  assert.match(api, /http\.put\([\s\S]*\/material\/inbound\//)
  assert.match(api, /confirmProcessorInbound[\s\S]*registerWarehouseInbound\(buildPendingInboundPayload\(input, true\)\)/)
  assert.match(api, /confirmSupplierInbound[\s\S]*registerWarehouseInbound\(buildPendingInboundPayload\(input, false\)\)/)
  assert.match(api, /\/entrust\/material-supply\/warehouse-tasks\/confirm-shipped/)
})

test('采购供应商入库任务按发货单登记入库，不误走已有入库单确认', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')
  const api = read('pages/warehouse/api/warehouse/aiConversation.js')

  assert.match(page, /type === 'warehouse_purchase_inbound_register'[\s\S]*return 'supplierInbound'/)
  assert.match(page, /type === 'warehouse_purchase_inbound_pending'[\s\S]*return 'supplierInbound'/)
  assert.match(page, /kind === 'supplierInbound'[\s\S]*confirmSupplierInbound\(\{/)
  assert.match(page, /kind === 'inbound'[\s\S]*confirmWarehouseInbound\(\{ inboundId: currentTaskId \}\)/)
  assert.match(api, /orderId: processor \? undefined : firstValue\(input, 'orderId', 'order_id', 'purchaseOrderId'/)
  assert.match(api, /orderNo: processor \? undefined : firstValue\(input, 'orderNo', 'order_no', 'purchaseOrderNo'/)
  assert.match(api, /deliveryId,\s*deliveryNo,/)
  assert.match(api, /http\.post\('\/material\/inbound'/)
})

test('供应商和加工商待入库统一走 ERP 标准入库单并进入待检', () => {
  const api = read('api/warehouse/aiConversation.js')

  assert.match(api, /inboundType: processor \? 3 : 1/)
  assert.match(api, /processorDeliveryDetailId/)
  assert.match(api, /supplierDeliveryDetailId/)
  assert.match(api, /orderDetailId/)
  assert.doesNotMatch(api, /batchNo:\s*firstValue\([^\n]+\)\s*\|\|\s*deliveryNo/)
  const payloadBuilder = api.slice(
    api.indexOf('function buildPendingInboundPayload'),
    api.indexOf('\nfunction normalizeState')
  )
  const inboundHeader = payloadBuilder.slice(payloadBuilder.lastIndexOf('  return {'))
  assert.doesNotMatch(inboundHeader, /^\s+(moldNo|partNo):/m)
  assert.match(api, /http\.post\('\/material\/inbound'/)
  assert.doesNotMatch(api, /entrustArrivalConfirmApi/)
})

test('待办仓库选择来自 ERP 主数据且不再硬编码成品库简称', () => {
  const api = read('api/warehouse/aiConversation.js')
  const page = read('pages/warehouse/aiConversation/index.vue')

  const payloadBuilder = api.slice(
    api.indexOf('function buildPendingInboundPayload'),
    api.indexOf('\nfunction normalizeState')
  )
  assert.match(payloadBuilder, /const processorWarehouse = processor[\s\S]*processorTarget === 'semi_finished' \? '半成品仓库' : '成品仓库'/)
  assert.match(payloadBuilder, /warehouse:\s*processor[\s\S]*\?\s*processorWarehouse[\s\S]*firstValue\(input,/)
  assert.match(page, /warehouseApi\.list\(\{ pageNum: 1, pageSize: 1000, status: 1 \}\)/)
  assert.match(page, /row\.defaultInventoryType === target/)
  assert.match(page, /processorInboundTarget:\s*selectedProcessorTarget\(task\)/)
  assert.match(page, /warehouse:\s*inboundWarehouse/)
})

test('工序委外允许仓库人员切换半成品或成品入库目标', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /const processorTargetOptions = \[[\s\S]*semi_finished[\s\S]*finished/)
  assert.match(page, /canChooseProcessorTarget\(task = \{\}\)[\s\S]*!taskOutsourceScopes\(task\)\.has\('part'\)/)
  assert.match(page, /@change="changeProcessorTarget\(activeWarehouseTask, \$event\)"/)
})

test('供应商入库明细展示剩余可入库和状态并阻止零余额重复入库', () => {
  const api = read('api/warehouse/aiConversation.js')
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /<text>剩余可入库<\/text>/)
  assert.match(page, /<text>入库状态<\/text>/)
  assert.match(page, /detailRemainingInboundQuantity\(row, activeWarehouseTask\)/)
  assert.match(page, /detailInboundStatus\(row, activeWarehouseTask\)/)
  assert.match(page, /warehouseTaskHasNoAvailableInbound\(task\)/)
  assert.match(page, /采购明细已被其他入库单占用，剩余可入库数量为0/)
  assert.match(page, /if \(warehouseTaskHasNoAvailableInbound\(task\)\) return '不可入库'/)
  assert.match(page, /\.detail-table\.inbound-columns \.detail-row/)

  const quantityReader = api.slice(api.indexOf('function inboundQuantity'), api.indexOf('\nfunction buildPendingInboundPayload'))
  assert.ok(quantityReader.indexOf("'pendingInboundQty'") < quantityReader.indexOf("'quantity'"))
  assert.match(quantityReader, /'remainingQuantity'/)
})

test('采购供应商待办缺少显式剩余字段时按队列数量判断可入库', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /function isPurchaseSupplierInboundTask\(task = \{\}\)/)
  assert.match(page, /function detailRemainingInboundValue\(row = \{\}, task = \{\}\)/)
  assert.match(page, /if \(explicitRemaining !== null\) return explicitRemaining/)
  assert.match(page, /if \(isPurchaseSupplierInboundTask\(task\)\) \{[\s\S]*row\.quantity[\s\S]*row\.pendingQuantity[\s\S]*row\.delivery_quantity/)
  assert.match(page, /detailRemainingInboundQuantity\(row, activeWarehouseTask\)/)
  assert.match(page, /detailInboundStatusClass\(row, activeWarehouseTask\)/)
  assert.match(page, /details\.every\(\(row\) => detailRemainingInboundValue\(row, task\) <= 0\)/)
})

test('加工商成品待入库使用 Web 待办的发货单、明细和数量口径', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /kind === 'processorInbound'[\s\S]*payload\.deliveryNo[\s\S]*payload\.shipmentNo/)
  assert.match(page, /加工商成品待入库/)
  assert.match(page, /加工商成品待入库：\$\{bizNo\}\$\{warehouseName \? `（\$\{warehouseName\}）` : ''\}/)
  assert.match(page, /processorInboundSummary\(task\)/)
  assert.match(page, /processorInboundPrimaryMeta\(activeWarehouseTask\)/)
  assert.match(page, /processorInboundFacts\(activeWarehouseTask\)/)
  assert.match(page, /processorInboundWarehouseName\(task\)/)
  assert.match(page, /warehouseTaskActionKind\(activeWarehouseTask\) === 'processorInbound' \? '待入库明细'/)
  assert.match(page, /warehouseTaskActionKind\(activeWarehouseTask\) === 'processorInbound' \? '目标仓库'/)
  assert.match(page, /type\.includes\('processor'\)[\s\S]*return false/)
  assert.match(page, /function warehouseTaskUsesInboundColumns[\s\S]*=== 'supplierInbound'/)
  assert.match(page, /function warehouseTaskUsesInboundColumns\(task = \{\}\) \{\s*return warehouseTaskActionKind\(task\) === 'supplierInbound'\s*\}/)
})

test('仓库对账确认不再误识别为原料入库', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /isWarehouseReconcileTask/)
  assert.equal(
    (page.match(/function isWarehouseReconcileTask\(/g) || []).length,
    1,
    '仓库对账任务判断函数只能声明一次，避免 Vue 编译失败'
  )
  assert.match(page, /reconcile_statement_warehouse_confirm/)
  assert.match(page, /仓库确认/)
  assert.match(page, /对账审批/)
  assert.match(page, /warehouseReconcileTasks/)
  assert.match(page, /openReconcilePreview\(task\)/)
  assert.match(page, /\/pages\/workflow\/todo\/index/)
})

test('仓库待办不再常驻展示品质分发工作台', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.doesNotMatch(page, /品质分发待办/)
  assert.doesNotMatch(page, /qualityDispatchRows/)
  assert.doesNotMatch(page, /loadQualityDispatchTodos/)
  assert.match(page, /<agent-notification-bell role-resident="warehouse_user" \/>/)
  assert.match(page, /async function loadTodoPage\(\) \{\s*await loadRoleQueue\(\)\s*\}/)
})

test('委外详情弹层按 Web 规则区分备料完成与确认发货', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /function isOperationPrepTask\(task = \{\}\)/)
  assert.match(page, /outsourceType === 'operation' && sourceType !== 'purchase_direct'/)
  assert.match(page, /isOperationPrepTask\(task\) \? '备料完成' : '确认发货并生成发货单'/)
  assert.match(page, /备料完成即视为发货\/收货交接，并通知加工商取货/)
  assert.match(page, /v-if="!isOperationPrepTask\(activeWarehouseTask\)" class="shipment-form-grid"/)
  assert.match(page, /logisticsCompany: isOperationPrepTask\(task\) \? null/)
  assert.match(page, /trackingNo: isOperationPrepTask\(task\) \? null/)
  assert.match(page, /remark: shipmentRemark\.value \|\| null/)
})

test('采购待办的五金入库明细和提交契约与 Web 端一致', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')
  const api = read('api/warehouse/aiConversation.js')

  assert.match(page, /function purchaseArrivalSummaryMeta\(task = \{\}\)/)
  assert.match(page, /isPurchaseSupplierInboundTask\(activeWarehouseTask\)[\s\S]*purchaseArrivalInvalidActualWeight\(activeWarehouseTask\)/)
  assert.match(page, /function purchaseArrivalHeaderSubtitle\(task = \{\}\)/)
  assert.match(page, /function purchaseArrivalNotice\(task = \{\}\)/)
  assert.match(page, /isPurchaseSupplierInboundTask\(activeWarehouseTask\) && !isRawMaterialInboundTask\(activeWarehouseTask\)[\s\S]*class="warehouse-dialog-section purchase-arrival-detail-section"/)
  assert.match(page, /<text>入库明细<\/text>[\s\S]*warehouseTaskDetails\(activeWarehouseTask\)\.length/)
  assert.match(page, /purchase-arrival-mobile-list[\s\S]*purchaseArrivalMaterialLabel\(row\)[\s\S]*purchaseArrivalQuantityText\(row\)/)
  assert.match(page, /purchase-arrival-row-meta[\s\S]*规格[\s\S]*模具号[\s\S]*purchase-arrival-row-foot[\s\S]*剩余可入库[\s\S]*detailInboundStatus\(row, activeWarehouseTask\)/)
  assert.match(page, /\.purchase-arrival-table-scroll \{ display: none; width: 100%; \}/)
  assert.match(page, /purchase-arrival-detail-head[\s\S]*序号[\s\S]*物料\/零件[\s\S]*规格[\s\S]*模具号[\s\S]*本次待确认/)
  assert.doesNotMatch(page, /purchase-arrival-notice[\s\S]*<uni-icons[^>]*checkbox-filled/)
  assert.doesNotMatch(page, /\.purchase-arrival-notice > uni-icons/)
  assert.match(page, /\.purchase-arrival-notice > text \{[^}]*flex: 1;[^}]*min-width: 0;[^}]*-webkit-line-clamp: 2;/)
  assert.match(page, /function purchaseArrivalMaterialLabel\(row = \{\}\)/)
  assert.match(page, /function purchaseArrivalToleranceText\(row = \{\}\)/)
  assert.match(page, /purchaseArrivalInvalidActualWeight\(activeWarehouseTask\)/)
  assert.match(page, /details: isRawMaterialInboundTask\(task\) \? rawInboundDetailRowsForSubmit\(task\) : warehouseTaskDetails\(task\)/)
  assert.match(page, /purchaseArrivalInbound\s*\?\s*'物料库'/)
  assert.match(page, /warehouse: inboundWarehouse/)

  assert.match(api, /actualWeight: firstValue\(row, 'actualWeight', 'actual_weight'\)/)
  assert.match(api, /weight: firstValue\(row, 'weight', 'totalWeight', 'total_weight'\)/)
  assert.match(api, /weightToleranceMinusPercent: firstValue\(row, 'weightToleranceMinusPercent'/)
  assert.match(api, /weightTolerancePlusPercent: firstValue\(row, 'weightTolerancePlusPercent'/)
  assert.match(api, /'deliveryDetailId',[\s\S]*'delivery_detail_id'/)
})
