import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8')
const readWorkspace = (relative) => fs.readFileSync(path.resolve(root, '..', relative), 'utf8')

function loadRepairModule(http) {
  const source = read('pages/design/api/quality/repair.js')
    .replace(/^import[^\n]+\n/, '')
    .replace(/export\s+(?=(function|const)\s)/g, '')
  return new Function('http', `${source}\nreturn { normalizeQualityOrder, normalizeQualityFlow, normalizeQualityContext, qualityLineHasReportedException, qualitySelectableExternalLines, resolveQualityExternalDefaults, qualityRepairApi }`)(http)
}

test('supplier collaboration only exposes related lines and prefills the reported material', () => {
  const { qualitySelectableExternalLines, resolveQualityExternalDefaults } = loadRepairModule({})
  const detailPage = read('pages/exception/quality-repair/index.vue')
  const orders = [
    {
      orderType: 'purchase_order',
      purchaseOrderId: 814061,
      lines: [
        { purchaseOrderDetailId: 1, materialNo: 'B2-05' },
        { purchaseOrderDetailId: 2, materialNo: 'U2-12' },
        { purchaseOrderDetailId: 3, materialNo: 'U2-13' },
        { purchaseOrderDetailId: 4, materialNo: 'UP-02', reportedException: true, reportedExceptionType: 'supplier_delivery_weight_mismatch' },
      ],
    },
  ]

  assert.deepEqual(qualitySelectableExternalLines(orders[0]).map((line) => line.materialNo), ['UP-02'])
  assert.deepEqual(resolveQualityExternalDefaults(orders, 'supplier'), {
    purchaseOrderId: 814061,
    purchaseOrderDetailIds: [4],
  })
  assert.match(detailPage, /addExternalNode[\s\S]*applyExternalDefaults/)
  assert.match(detailPage, /selectedOrderLines[\s\S]*qualitySelectableExternalLines/)
})

test('supplier collaboration accepts snake_case and prefers the uniquely reported order', () => {
  const { normalizeQualityContext, resolveQualityExternalDefaults } = loadRepairModule({})
  const context = normalizeQualityContext({ supplier_orders: [
    { order_type: 'purchase_order', purchase_order_id: 10, lines: [{ purchase_order_detail_id: 101 }] },
    { order_type: 'purchase_order', purchase_order_id: 20, lines: [{ purchase_order_detail_id: 201, reported_exception: true }] },
  ] })
  assert.equal(context.supplierOrders[1].purchaseOrderId, 20)
  assert.equal(context.supplierOrders[1].lines[0].purchaseOrderDetailId, 201)
  assert.equal(context.supplierOrders[1].lines[0].reportedException, true)
  const defaults = resolveQualityExternalDefaults(context.supplierOrders, 'supplier')
  assert.deepEqual(defaults, { purchaseOrderId: 20, purchaseOrderDetailIds: [201] })
})

test('quality model normalizes camelCase and snake_case without inventing state', () => {
  const { normalizeQualityFlow, normalizeQualityContext, normalizeQualityOrder } = loadRepairModule({})
  const flow = normalizeQualityFlow({
    repair_order: {
      repair_order_id: '17', repair_no: 'Q-17', current_node: 'future_server_node',
      solution_content: '完成', reporter_user_id: '8',
      dispatch_assignees: JSON.stringify([{ dispatch_dept_key: 'design', responsible_user_id: 9 }]),
    },
    available_actions: ['quality_solution'],
    actions: [{ action_code: 'quality_dispatch', operator_name: '品质员' }],
  })
  assert.equal(flow.repairOrder.repairOrderId, 17)
  assert.equal(flow.repairOrder.repairNo, 'Q-17')
  assert.equal(flow.repairOrder.currentNode, 'future_server_node')
  assert.equal(flow.repairOrder.solutionContent, '完成')
  assert.equal(flow.repairOrder.reporterUserId, 8)
  assert.equal(flow.repairOrder.dispatchAssignees[0].userId, 9)
  assert.deepEqual(flow.availableActions, ['quality_solution'])
  assert.equal(flow.hasAllowedActions, true)
  assert.equal(flow.actions[0].operatorName, '品质员')

  const context = normalizeQualityContext({ attachments: JSON.stringify([{ name: '图纸', url: '/drawing/a.pdf' }]) })
  assert.deepEqual(context.attachments, [{ name: '图纸', url: '/drawing/a.pdf' }])

  const pending = normalizeQualityOrder({
    repair_order_id: 18,
    stage: 'pending_parallel_processing',
    pending_source: 'exception',
    workflow_type: 'combined',
    dispatch_plan: JSON.stringify({ execution_mode: 'parallel', supplier_required: true }),
    workflow_events: JSON.stringify([{ event_name: '供应商回复', event_time: '2026-08-26T10:00:00' }]),
  })
  assert.equal(pending.currentNode, 'pending_parallel_processing')
  assert.equal(pending.pendingSource, 'exception')
  assert.equal(pending.workflowType, 'combined')
  assert.equal(pending.dispatchPlan.executionMode, 'parallel')
  assert.equal(pending.dispatchPlan.supplierRequired, true)
  assert.equal(pending.workflowEvents[0].eventName, '供应商回复')
})

test('quality API calls the same Web URLs and unwraps ResponseUtil data', async () => {
  const calls = []
  const http = {
    get: async (url, data) => { calls.push(['GET', url, data]); return { code: 200, data: url.endsWith('/flow') ? { repairOrder: { id: 7 }, availableActions: [] } : { rows: [] } } },
    post: async (url, data) => { calls.push(['POST', url, data]); return { code: 200, data: { ok: true } } },
  }
  const { qualityRepairApi } = loadRepairModule(http)
  const flow = await qualityRepairApi.getFlow(7)
  assert.equal(flow.repairOrder.id, 7)
  await qualityRepairApi.getContext(7)
  await qualityRepairApi.listPending({ limit: 20 })
  await qualityRepairApi.listDeptUsers('design', 7)
  await qualityRepairApi.dispatch(7, { executionMode: 'internal_only' })
  await qualityRepairApi.submitSolution(7, { solutionContent: 'ok' })
  await qualityRepairApi.confirm(7, { usable: true })
  await qualityRepairApi.remindReporter(7)
  await qualityRepairApi.archive(7, { idempotencyKey: 'x' })
  await qualityRepairApi.close(7, { reason: 'x' })
  assert.deepEqual(calls.map((item) => `${item[0]} ${item[1]}`), [
    'GET /system/repair/7/flow',
    'GET /system/repair/7/quality/context',
    'GET /system/repair/quality/pending',
    'GET /system/repair/quality/dept-users',
    'POST /system/repair/7/quality/dispatch',
    'POST /system/repair/7/quality/solution',
    'POST /system/repair/7/quality/confirm',
    'POST /system/repair/7/quality/remind-confirm',
    'POST /system/repair/7/quality/archive',
    'POST /system/repair/7/quality/close',
  ])
  assert.deepEqual(calls[3][2], { dispatchDeptKey: 'design', repairOrderId: 7 })
})

test('quality API rejects non-success business responses', async () => {
  const { qualityRepairApi } = loadRepairModule({ get: async () => ({ code: 403, msg: '无权限' }) })
  await assert.rejects(() => qualityRepairApi.getFlow(1), /无权限/)
})

test('exception association, route, entries and action safety match the plan', () => {
  const exceptionApi = read('pages/exception/api/quality/exception.js')
  const listPage = read('pages/exception/index.vue')
  const centerPage = read('pages/exception/center/index.vue')
  const detailPage = read('pages/exception/quality-repair/index.vue')
  const pagesJson = read('pages.json')
  const homePage = read('pages/index/index.vue')

  assert.match(exceptionApi, /http\.post\(`\/system\/repair\/quality\/from-exception\/\$\{encodeURIComponent\(exceptionId\)\}`, \{\}\)/)
  assert.match(listPage, /canEnsureQualityDispatch[\s\S]*hasAnyRole\(QUALITY_ROLES\)/)
  assert.match(centerPage, /canEnsureQualityDispatch[\s\S]*hasAnyRole\(\['quality_user'/)
  assert.match(listPage, /repairOrderId[\s\S]*品质处理/)
  assert.match(listPage, /ensureQualityDispatch\(item\)/)
  assert.match(centerPage, /进入品质异常处理/)
  assert.match(centerPage, /ensureQualityDispatch\(currentException\)/)
  assert.match(pagesJson, /"path": "quality-repair\/index"/)
  assert.match(homePage, /name: '品质异常处理'[\s\S]*path: '\/pages\/exception\/quality-repair\/index'/)
  assert.match(homePage, /name: '品质异常处理'[\s\S]*routeKeys: \['quality:dispatch'\]/)
  assert.match(homePage, /name: '整修单管理'[\s\S]*hideFromHome: true/)
  assert.match(homePage, /resolveRepairMobilePath/)

  assert.match(detailPage, /flow\.availableActions\.includes\(action\)/)
  assert.match(detailPage, /isUnknownNode[\s\S]*只读模式/)
  assert.match(detailPage, /currentUserId\.value === Number\(order\.value\.reporterUserId/)
  assert.match(detailPage, /dispatchAssignees[\s\S]*some\(\(item\) => Number\(item\.userId\) === currentUserId\.value\)/)
  assert.match(detailPage, /executionMode: dispatchForm\.executionMode/)
  assert.match(detailPage, /purchaseOrderDetailIds/)
  assert.match(detailPage, /<uni-popup ref="actionPopup" type="bottom"/)
  assert.match(detailPage, /showActionForm[\s\S]*nextTick\(\)[\s\S]*actionPopup\.value\?\.open\('bottom'\)/)
  assert.doesNotMatch(detailPage, /class="mask"/)
  assert.match(detailPage, /solutionContent\.trim|text\(solutionForm\.solutionContent\)/)
  assert.match(detailPage, /idempotencyKey = createUuid\(\)/)
  assert.match(detailPage, /deductionAmount <= 0/)
  assert.match(detailPage, /submitting\.value = true[\s\S]*await action\(\)[\s\S]*await loadDetail\(false\)/)
  assert.match(detailPage, /状态\|节点\|已归档\|已关闭\|重复/)
  assert.match(detailPage, /flow\.availableActions = \[\][\s\S]*flow\.hasAllowedActions = false[\s\S]*uni\.redirectTo/)
  assert.match(detailPage, /function applyAutoOpenAction\(\)[\s\S]*canAct\('quality_dispatch'\)[\s\S]*openDispatch\(\)/)
  assert.match(detailPage, /shouldAutoOpen && !loadError\.value[\s\S]*applyAutoOpenAction\(\)/)

  const qualityPage = read('pages/quality/aiConversation/index.vue')
  const qualityPopup = read('pages/quality/components/QualityDispatchPopup.vue')
  const archivePopup = read('pages/quality/components/QualityArchivePopup.vue')
  assert.match(qualityPage, /QualityDispatchPopup/)
  assert.match(qualityPopup, /<uni-popup ref="popup" type="bottom" background-color="#ffffff" safe-area/)
  assert.match(qualityPopup, /qualityRepairApi\.dispatch\(repairOrderId\.value, payload\)/)
  assert.match(qualityPopup, /确认分发/)
  assert.match(qualityPopup, /addInternalNode/)
  assert.match(qualityPopup, /addExternalNode\('supplier'\)/)
  assert.match(archivePopup, /function createIdempotencyKey\(\)[\s\S]*?xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx/)
  assert.doesNotMatch(archivePopup, /quality-archive-\$\{Date\.now\(\)\}/)
  for (const label of ['异常环节', '当前节点', '责任部门', '责任人']) {
    assert.match(detailPage, new RegExp(`<text>${label}<\\/text>`))
  }
  assert.match(detailPage, /status-pill[\s\S]*repairStatusTag\(item\)[\s\S]*repairStatusLabel\(item\)/)
  assert.match(detailPage, /1: 'info',[\s\S]*2: 'warning',[\s\S]*3: 'primary',[\s\S]*4: 'warning',[\s\S]*5: 'success',[\s\S]*6: 'danger'/)
  assert.doesNotMatch(detailPage, /<view><text>状态<\/text><text>\{\{ repairStatusLabel\(item\) \}\}<\/text><\/view>/)
  assert.match(detailPage, /nodeLabel\(item\.currentNode \|\| item\.stage\)/)
  assert.match(detailPage, /const qualityPageSize = 20/)
  assert.match(detailPage, /pageSize: qualityPageSize/)
  assert.match(detailPage, /abnormalStage: qualityFilters\.abnormalStage \|\| undefined/)
  assert.match(detailPage, /status: qualityFilters\.status \|\| undefined/)
  assert.match(detailPage, /@scrolltolower="handleScrollToLower"/)
  assert.match(detailPage, /handleScrollToLower[\s\S]*loadPending\(false\)/)
  assert.match(detailPage, /selectAbnormalStageFilter[\s\S]*loadPending\(true\)/)
  assert.match(detailPage, /selectStatusFilter[\s\S]*loadPending\(true\)/)
  assert.match(detailPage, /qualityTotal\.value = responseTotal\(listResponse, rows\)/)
  assert.match(detailPage, /qualityRepairApi\.listPending[\s\S]*pendingMetadataById/)
  assert.match(detailPage, /abnormalStageLabel\(item\.abnormalStage\)/)
  assert.match(detailPage, /repairStatusLabel\(item\)/)

  const standardPage = read('pages/exception/repair-order/index.vue')
  assert.match(standardPage, /excludeFlowType: REPAIR_ENTRY_TYPE\.QUALITY/)
  assert.match(standardPage, /if \(isQualityDetail\.value\)[\s\S]*uni\.redirectTo/)
})

test('quality pending list keeps the server limit and normalizes embedded rows', async () => {
  const calls = []
  const http = {
    get: async (url, data) => {
      calls.push([url, data])
      return { code: 200, data: { rows: [{ stage: 'pending_quality_dispatch', exception_id: 9 }], total: 1 } }
    },
  }
  const { qualityRepairApi } = loadRepairModule(http)
  const result = await qualityRepairApi.listPending({ limit: 100, includeArchived: false })
  assert.deepEqual(calls, [['/system/repair/quality/pending', { limit: 100, includeArchived: false }]])
  assert.equal(result.total, 1)
  assert.equal(result.rows[0].currentNode, 'pending_quality_dispatch')
  assert.equal(result.rows[0].exceptionId, 9)
})

test('quality actions expose server execution modes and stage attachments on App and mini-program', () => {
  const detailPage = read('pages/exception/quality-repair/index.vue')
  const reportPage = read('pages/exception/index.vue')
  const filePicker = read('pages/exception/utils/filePickerCompat.js')
  const rootExceptionApi = read('api/quality/exception.js')
  const packageExceptionApi = read('pages/exception/api/quality/exception.js')
  const backendModels = readWorkspace('management-system/ruoyi-fastapi-backend/module_admin/entity/vo/repair_order_flow_vo.py')

  for (const mode of ['internal_only', 'supplier_only', 'internal_then_supplier', 'supplier_then_internal', 'parallel']) {
    assert.match(detailPage, new RegExp(`value: '${mode}'`))
    assert.match(backendModels, new RegExp(`'${mode}'`))
  }
  assert.match(detailPage, /:range="compatibleExecutionModeOptions"/)
  assert.match(detailPage, /executionMode: dispatchForm\.executionMode/)
  assert.match(detailPage, /attachments: dispatchForm\.attachments/)
  assert.match(detailPage, /attachments: solutionForm\.attachments/)
  assert.match(detailPage, /attachments: confirmForm\.attachments/)
  assert.match(detailPage, /flow\.availableActions\.includes\(action\)/)

  for (const model of ['QualityDispatchModel', 'QualityDispatchSolutionModel', 'QualityDispatchConfirmModel']) {
    assert.match(backendModels, new RegExp(`class ${model}[\\s\\S]*?attachments:`))
  }
  for (const page of [detailPage, reportPage]) {
    assert.match(page, /from ['"](?:\.\/|\.\.\/)utils\/filePickerCompat['"]/)
    assert.match(page, /chooseFilesCompat\(/)
    assert.match(page, /normalizeChosenFiles\(/)
  }
  assert.match(filePicker, /ACTION_OPEN_DOCUMENT/)
  assert.match(filePicker, /CATEGORY_OPENABLE/)
  assert.match(filePicker, /getContentResolver\(\)/)
  assert.match(filePicker, /openInputStream\(uri\)/)
  assert.match(filePicker, /typeof currentUni\?\.chooseMessageFile === 'function'/)
  assert.match(filePicker, /typeof currentUni\?\.chooseFile === 'function'/)
  assert.match(filePicker, /typeof currentUni\?\.chooseImage === 'function'/)
  assert.doesNotThrow(() => new Function(filePicker.replaceAll('export function', 'function')))
  for (const api of [rootExceptionApi, packageExceptionApi]) {
    assert.match(api, /uploadMultipartFile/)
    assert.match(api, /nativeUpload\.then\(normalizeAttachmentUpload\)/)
  }
  assert.doesNotMatch(detailPage, /(?:window\.|document\.|localStorage\.)/)

  assert.match(detailPage, /idempotencyKey = createUuid\(\)/)
  assert.match(detailPage, /idempotencyKey: closureForm\.idempotencyKey/)
})

test('design popup reuses the package-local quality API without crossing subpackages', () => {
  const legacy = read('pages/design/api/common/qualityDispatch.js')
  const designApi = read('pages/design/api/quality/repair.js')
  const exceptionApi = read('pages/exception/api/quality/repair.js')
  assert.match(legacy, /import \{ qualityRepairApi \} from '\.\.\/quality\/repair(?:\.js)?'/)
  assert.match(legacy, /import \{ prepareNamedWechatUpload \} from '\.\.\/\.\.\/utils\/wechatUploadFile'/)
  assert.match(legacy, /import \{ uploadMultipartFile \} from '\.\.\/design\/uploadFileCompat'/)
  assert.doesNotMatch(legacy, /exception\/api\/quality\/repair/)
  assert.doesNotMatch(legacy, /from ['"]\.\.\/\.\.\/\.\.\/\.\.\/api\//)
  assert.equal(designApi.replaceAll('\r\n', '\n'), exceptionApi.replaceAll('\r\n', '\n'))
  assert.match(legacy, /qualityRepairApi\.getContext/)
  assert.match(legacy, /qualityRepairApi\.submitSolution/)
  assert.match(legacy, /qualityRepairApi\.confirm/)
  assert.match(legacy, /uni\.uploadFile\(uploadOptions\)/)
  assert.match(legacy, /finally \{[\s\S]*await prepared\.cleanup\(\)/)
  assert.doesNotMatch(legacy, /http\.(get|post)/)
})

test('mobile, Web and backend share one quality-dispatch contract', () => {
  const mobileApi = read('pages/exception/api/quality/repair.js')
  const mobilePage = read('pages/exception/quality-repair/index.vue')
  const webApi = readWorkspace('management-system/ruoyi-fastapi-frontend/src/api/system/repair.js')
  const webRepairPage = readWorkspace('management-system/ruoyi-fastapi-frontend/src/views/abnormal/repair/index.vue')
  const webReportApi = readWorkspace('management-system/ruoyi-fastapi-backend/agent/frontend/src/modules/quality/dispatch/qualityDispatchApi.ts')
  const backendModels = readWorkspace('management-system/ruoyi-fastapi-backend/module_admin/entity/vo/repair_order_flow_vo.py')
  const backendService = readWorkspace('management-system/ruoyi-fastapi-backend/module_admin/service/repair_order_service.py')

  for (const suffix of ['context', 'dispatch', 'solution', 'confirm', 'remind-confirm', 'archive', 'close']) {
    assert.match(mobileApi, new RegExp(`quality/${suffix}`))
    assert.match(webApi, new RegExp(`quality/${suffix}`))
  }
  assert.match(webReportApi, /\/system\/repair\/quality\/from-exception\/\$\{encodeURIComponent\(String\(exceptionId\)\)\}/)
  assert.match(read('pages/exception/api/quality/exception.js'), /\/system\/repair\/quality\/from-exception\/\$\{encodeURIComponent\(exceptionId\)\}/)

  for (const field of ['executionMode', 'assignees', 'supplierCollaborations', 'dispatchDeptKey', 'responsibleUserId', 'purchaseOrderDetailIds']) {
    assert.match(mobilePage, new RegExp(field))
    assert.match(webRepairPage, new RegExp(field))
  }
  for (const field of ['handlingResult', 'impactAmount', 'deductionRequired', 'deductionAmount', 'attachments', 'idempotencyKey']) {
    assert.match(mobilePage, new RegExp(field))
    assert.match(webRepairPage, new RegExp(field))
  }
  assert.match(backendModels, /class QualityDispatchModel/)
  assert.match(backendModels, /class QualityExceptionArchiveModel/)
  assert.match(backendService, /'pending_quality_dispatch': \['quality_dispatch', 'quality_direct_close'\]/)
  assert.match(backendService, /'pending_reporter_confirm': \['quality_reporter_confirm', 'quality_remind_confirm', 'quality_direct_close'\]/)
  assert.match(backendService, /'pending_quality_archive': \['quality_archive', 'quality_direct_close'\]/)
})
