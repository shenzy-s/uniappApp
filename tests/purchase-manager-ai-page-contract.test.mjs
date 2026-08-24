import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

function pageConfig(path) {
  const config = JSON.parse(read('pages.json'))
  const mainPages = (config.pages || []).map((page) => ({ ...page, fullPath: page.path }))
  const subPackagePages = (config.subPackages || config.subpackages || []).flatMap((subpackage) => (
    (subpackage.pages || []).map((page) => ({
      ...page,
      fullPath: `${subpackage.root}/${page.path}`,
    }))
  ))
  return [...mainPages, ...subPackagePages].find((page) => page.fullPath === path)
}

test('采购主管使用独立页面和统一正式名称', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  const index = read('pages/index/index.vue')

  assert.doesNotMatch(page, /class="top-title"/)
  assert.match(page, /<text class="chat-title">\{\{ pageTitle \}\}<\/text>/)
  assert.match(page, /currentMode\.value === PAGE_MODE\.TODO[\s\S]*?采购主管待办事项/)
  assert.match(page, /currentMode\.value === PAGE_MODE\.ORDER[\s\S]*?采购主管订单中心/)
  assert.match(page, /return '采购主管工作台'/)
  assert.doesNotMatch(page, /redirectTo\(\{ url: '\/pages\/purchase\/aiConversation/)
  assert.equal(pageConfig('pages/purchase/managerAiConversation/index')?.style?.navigationBarTitleText, '采购主管AI页面')
  assert.match(index, /name: '采购主管AI页面'[\s\S]*?path: '\/pages\/purchase\/managerAiConversation\/index'/)
})

test('一级模式和侧边栏只使用待办事项、订单中心、新对话', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, /TODO: 'todo', ORDER: 'order', CHAT: 'chat'/)
  assert.match(page, /label: '待办事项'/)
  assert.match(page, /label: '订单中心'/)
  assert.match(page, /label: '新对话'/)
  assert.doesNotMatch(page, /label: '审批待办'|label: '主管总览'/)
})

test('采购主管新对话同步网页端金额与费用查询入口', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, /金额与费用查询/)
  assert.match(page, /查询 M250238 项目总金额/)
  assert.match(page, /查询 M250238-P4 采购费用/)
  assert.match(page, /查询 M250238-P4 U2-13 成本价/)
  assert.match(page, /查看 M250238-P4 U2-13 成本明细/)
  assert.doesNotMatch(page, />费用查询</)
  assert.doesNotMatch(page, /<text>费用查询<\/text>/)
  assert.match(page, /procurement\.amount\.tree/)
  assert.match(page, /ProcurementAmountTreePopup/)
})

test('采购主管待办使用网页端一致的审批、角色任务和对账接口', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  const api = read('api/purchase/managerAiConversation.js')

  assert.match(page, /approvalLoading/)
  assert.match(page, /roleTaskLoading/)
  assert.match(page, /reconcileLoading/)
  assert.match(page, /orderLoading/)
  assert.match(page, /authoritativeApprovalRows/)
  assert.match(api, /\/api\/sessions\/role-queue\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}/)
  assert.match(api, /\/api\/reconcile\/launch-bootstrap/)
  assert.match(api, /\/api\/reconcile\/candidates/)
  assert.match(api, /\/api\/reconcile\/preview/)
  assert.match(api, /\/api\/reconcile\/generate/)
  assert.match(api, /\/api\/reconcile\/statements/)
  assert.doesNotMatch(api, /\/api\/reconcile\/launch\/options|\/api\/reconcile\/launch\/preview|\/api\/reconcile\/launch\/generate|\/api\/reconcile\/auto-rules|\/api\/reconcile\/tasks/)
  assert.match(api, /previewReconcileSelection[\s\S]*?data: input/)
  assert.match(api, /generateReconcileSelection[\s\S]*?data: input/)
  assert.match(api, /\/procurement\/approval\/bootstrap/)
  assert.match(api, /\/procurement\/approval\/detail/)
  assert.match(api, /\/procurement\/approval\/action/)
  assert.doesNotMatch(api, /\/api\/erp-approvals\//)
  assert.match(api, /\/api\/procurement\/purchase-orders/)
  assert.match(api, /res\.statusCode === API_CODE_TOKEN_EXPIRED/)
  assert.match(api, /semanticCode === 'ERP_APPROVAL_UNAUTHORIZED'/)
  assert.match(api, /redirectTo\(\{[\s\S]*?\/pages\/login\/login/)
  assert.match(page, /Promise\.all\(\[loadApprovalInbox\(\), loadRoleTasks\(\), refreshReconcilePanel\(\)\]\)/)
  assert.match(page, /approvalError/)
  assert.match(page, /roleTaskError/)
  assert.match(page, /reconcileError/)
})

test('采购主管待办展示顺序与网页端保持一致', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  const approvalIndex = page.indexOf('<text class="panel-title">审批工具</text>')
  const currentTaskIndex = page.indexOf('<text class="panel-title">当前待办任务</text>')
  const reconcileIndex = page.indexOf('<text class="panel-title">发起对账</text>')

  assert.ok(approvalIndex >= 0)
  assert.ok(approvalIndex < currentTaskIndex && currentTaskIndex < reconcileIndex)
  assert.match(page, /class="web-empty-state"/)
  assert.match(page, /reconcileStatusOptions/)
  assert.match(page, /可发起[\s\S]*?进行中[\s\S]*?已归档/)
  assert.match(page, /filteredReconcileStatusRecords/)
  assert.match(page, /listReconcileStatements\(status\)/)
  assert.match(page, /@click="queryReconcilePanel"/)
  assert.match(page, /function queryReconcilePanel\(\)[\s\S]*?queryReconcileCandidates\(\)[\s\S]*?loadReconcileStatusRecords\(\)/)
  assert.doesNotMatch(page, /class="panel archive-panel"/)
  assert.match(page, /reconcileCompanyOptions/)
  assert.match(page, /reconcileMonthOptions/)
  assert.match(page, /reconcileScopeOptions/)
  assert.match(page, /reconcileAssemblyStatusOptions/)
  assert.match(page, /候选对账单位/)
  assert.match(page, /查看明细并选择/)
  assert.match(page, /selectedReconcileLedgerMap/)
  assert.doesNotMatch(page, /自动对账设置|autoRule/)
  assert.match(page, /下载 Excel/)
  assert.doesNotMatch(page, /<text class="panel-title">AI待办<\/text>/)
  assert.doesNotMatch(page, /class="panel compact-panel"/)
  assert.match(page, /purchaseAiWorkbenchApi/)
  assert.ok(page.indexOf('<purchase-manager-exception-workbench') < approvalIndex)
})

test('采购主管对账待办使用网页端正式预览和审批流程', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  const api = read('api/purchase/managerAiConversation.js')

  assert.match(page, /const purchaseManagerReconcileTasks = computed/)
  assert.match(page, /<text>对账待处理<\/text>/)
  assert.match(page, /purchaseManagerReconcileTasks\.length \}\} 项对账任务，展开后处理/)
  assert.match(page, /function openReconcileWorkflowPreview\(task = \{\}\)/)
  assert.match(page, /ensureReconcileWorkflowTaskDetail\(task\)/)
  assert.match(page, /reconcilePreview\.value = \{ \.\.\.detail, resultMode: 'generated' \}/)
  assert.match(page, /<text>复核范围<\/text><text>\{\{ reconcileWorkflowScopeLabel\(task\) \}\}<\/text>/)
  assert.match(page, /<text>数据来源<\/text><text>实时业务数据<\/text>/)
  assert.match(page, /function reconcileWorkflowScopeLabel\(task = \{\}\)[\s\S]*?'当前节点相关明细'/)
  assert.match(page, /function reconcileWorkflowStatementRevision\(detail = \{\}\)/)
  assert.match(page, /businessRevision,[\s\S]*?comment: comment \|\| \(action === 'approve' \? '同意' : ''\)/)
  assert.match(page, /确认通过/)
  assert.match(page, /整单退回/)
  assert.match(page, /const reconcileWorkflowSubmittingState = ref\(\{\}\)/)
  assert.match(page, /reconcileWorkflowTaskSubmitting\(task\) \|\| reconcileWorkflowTaskLoading\(task\)/)
  assert.match(page, /setReconcileWorkflowTaskSubmitting\(task, action\)/)
  assert.doesNotMatch(page, /function openRoleTask\(task = \{\}\) \{[\s\S]{0,180}roleTaskDomain\(task\) === 'reconcile'/)
  assert.match(api, /\/api\/reconcile\/workflow\/tasks\/\$\{encodeURIComponent\(String\(taskId\)\)\}\/\$\{encodeURIComponent\(action\)\}/)
  assert.match(api, /roleKey: ROLE_CONTEXT\.key/)
  assert.match(api, /\/dispute\/handle/)
})

test('供应商和加工商对账明细统一按模具号分组选择', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, /selectedReconcileMoldGroups = computed\(\(\) => groupReconcileCandidatesByMold\(selectedReconcileGroupRows\.value\)\)/)
  assert.match(page, /function groupReconcileCandidatesByMold\(rows = \[\]\)/)
  assert.match(page, /row\.moldNo,\s*row\.mold_no/)
  assert.match(page, /v-for="group in selectedReconcileMoldGroups"/)
  assert.match(page, /全选本模具/)
  assert.match(page, /toggleReconcileMoldSelection/)
  assert.match(page, /reconcileMoldGroupExpanded/)
  assert.match(page, /共 \{\{ selectedReconcileMoldGroups\.length \}\} 个模具/)
})

test('供应商和加工商整模全选可执行选中与取消选中', async () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  const source = read('api/purchase/managerAiConversationAdapter.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const rows = [
    { ledgerId: 11, eligible: true },
    { ledgerId: 12, eligible: 1 },
    { ledgerId: 13, eligible: 'true' },
    { ledgerId: 15, eligible: '1' },
    { ledgerId: 14, eligible: false }
  ]

  assert.match(page, /@tap\.stop="toggleReconcileMoldSelection\(group\)"/)
  assert.doesNotMatch(page, /class="reconcile-mold-select"[\s\S]*?@click\.stop/)
  const selected = adapter.toggleReconcileMoldLedgerSelection(rows, { retained: true })
  assert.deepEqual(selected, { 11: true, 12: true, 13: true, 15: true, retained: true })
  assert.equal(adapter.allReconcileMoldLedgersSelected(rows, selected), true)
  const cancelled = adapter.toggleReconcileMoldLedgerSelection(rows, selected)
  assert.deepEqual(cancelled, { 11: false, 12: false, 13: false, 15: false, retained: true })
  assert.equal(adapter.allReconcileMoldLedgersSelected(rows, cancelled), false)
})

test('手机端对账预览和生成链路与网页端保持一致', async () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  const api = read('api/purchase/managerAiConversation.js')
  const source = read('api/purchase/managerAiConversationAdapter.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const requests = [
    {
      ledgerIds: [11],
      scopeType: 'partner_month',
      moldId: null,
      assemblyId: null,
      statementMonth: '2026-03',
      bizType: 'material',
      partnerId: 7,
      idempotencyKey: 'reconcile-test-1'
    },
    {
      ledgerIds: [12],
      scopeType: 'partner_month',
      moldId: null,
      assemblyId: null,
      statementMonth: '2026-03',
      bizType: 'process_outsource',
      partnerId: 7,
      idempotencyKey: 'reconcile-test-2'
    }
  ]
  const selectedRows = [
    { ledgerId: 11, partnerId: 7, partnerName: '青岛韩跃', bizType: 'material' },
    { ledgerId: 12, partnerId: 7, partnerName: '青岛韩跃', bizType: 'process_outsource' }
  ]
  const combined = adapter.combineReconcileSelectionResults([
    { data: { amountWithTax: 100, adjustmentAmount: 5, roundingAmount: 1, invoiceAmount: 94, rows: [{ ledgerId: 11 }] } },
    { data: { amountWithTax: 80, adjustmentAmount: 2, roundingAmount: 0, invoiceAmount: 78, details: [{ ledgerId: 12 }] } }
  ], requests, selectedRows, 'preview')

  assert.equal(combined.amountWithTax, 180)
  assert.equal(combined.adjustmentAmount, 7)
  assert.equal(combined.invoiceAmount, 172)
  assert.equal(combined.details.length, 2)
  assert.equal(combined.partnerName, '青岛韩跃')
  const approvalGroups = adapter.groupReconcileApprovalSteps([
    { stepCode: 'QUALITY_CONFIRM', stepName: '品质确认', stepOrder: 2, status: 'not_started', statusLabel: '未开始', approverNames: ['何雅'] },
    { stepCode: 'WAREHOUSE_CONFIRM', stepName: '仓库确认', stepOrder: 2, status: 'not_started', statusLabel: '未开始', approverNames: ['孙宁'] },
    { stepCode: 'PURCHASE_MANAGER_CONFIRM', stepName: '采购主管确认', stepOrder: 3, status: 'pending', statusLabel: '待处理', approverNames: ['赵六'] },
    { stepCode: 'ARCHIVE', stepName: '归档', stepOrder: 7, status: 'not_started', statusLabel: '未开始', approverNames: ['系统自动归档'] }
  ])
  assert.equal(approvalGroups.length, 3)
  assert.equal(approvalGroups[0].title, '品质/仓库并行确认')
  assert.deepEqual(approvalGroups[0].people.map((person) => person.name), ['何雅', '孙宁'])
  assert.equal(approvalGroups[1].title, '采购主管确认')
  assert.equal(approvalGroups[1].statusLabel, '待处理')
  assert.equal(approvalGroups[2].people[0].role, '归档')
  assert.match(page, /combineReconcileSelectionResults\([\s\S]*?'preview'/)
  assert.match(page, /对账单位[\s\S]*?对账月份[\s\S]*?价税合计[\s\S]*?协商扣款[\s\S]*?抹零[\s\S]*?开票金额/)
  assert.match(page, /对账明细/)
  assert.match(page, /审批流程节点/)
  assert.match(page, /以系统当前流程为准/)
  assert.match(page, /groupReconcileApprovalSteps\(reconcilePreviewApprovalSteps\.value\)/)
  assert.match(page, /person\.role[\s\S]*?person\.name[\s\S]*?person\.statusLabel/)
  assert.match(page, /:disabled="!selectedReconcileRows\.length \|\| !!reconcileBusy" @click="previewReconcileSelection"/)
  assert.match(page, /:disabled="!selectedReconcileRows\.length \|\| !!reconcileBusy" @click="generateReconcileSelection"/)
  assert.match(page, /:disabled="!!reconcileBusy" @click="refreshReconcileCandidateDetail"/)
  assert.doesNotMatch(page, /:disabled="!reconcilePreview \|\| reconcileBusy"/)
  assert.match(page, /getReconcileStatement\(statementId\)/)
  assert.match(page, /getReconcileStatementByNo/)
  assert.match(page, /查看单据链/)
  assert.match(page, /getReconcileStatementDetailDocumentChain/)
  assert.match(page, /getReconcileLedgerDocumentChain/)
  assert.match(page, /下载 Excel/)
  assert.match(page, /activeReconcileConversation/)
  assert.match(page, /reconcileConversationNavigationApi\.openStatementConversation/)
  assert.doesNotMatch(page, /conversationKind: 'reconcile_flow'/)
  assert.match(page, /isReconcileConversationSession\(state\)/)
  assert.match(page, /currentMode\.value = PAGE_MODE\.CHAT/)
  assert.match(api, /conversationKind: options\.conversationKind/)
  assert.match(api, /procurementContext: options\.procurementContext/)
  assert.match(api, /\/api\/reconcile\/statements/)
  assert.match(api, /archiveStatus: status === 'archived' \? 'archived' : 'in_progress'/)
  assert.doesNotMatch(api, /\/api\/procurement\/traces/)
})

test('采购主管新对话同步网页端提示词和快捷入口', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, /有什么我能帮你的吗？/)
  assert.match(page, /AI 可能会犯错，请核实重要信息。/)
  assert.match(page, /const purchaseManagerPromptGroups = \[/)
  assert.match(page, /项目全流程查询/)
  assert.match(page, /查询 M250238 项目总览/)
  assert.match(page, /采购状态查询/)
  assert.match(page, /查 M250238-P4 采购状态/)
  assert.match(page, /查看我负责的采购订单/)
  assert.match(page, /金额与费用查询/)
  assert.match(page, /查询 M250238 项目总金额/)
  assert.match(page, /查询 M250238-P4 采购费用/)
  assert.match(page, /查询 M250238-P4 U2-13 成本价/)
  assert.match(page, /查看 M250238-P4 U2-13 成本明细/)
  assert.match(page, /零件状态查询/)
  assert.match(page, /查 M250238-P4 U2-13 当前状态/)
  assert.match(page, /查 M250238-P4 U2-13 供应商及交期/)
  assert.match(page, /M250238-P4 U2-13 会不会延期？/)
  assert.match(page, /库存查询/)
  assert.match(page, /查看仓库列表/)
  assert.match(page, /查 M250238-P4 在哪些仓库，有多少库存/)
  assert.match(page, /查看物料库 M250238-P4 的零件明细/)
  assert.match(page, /@click="sendSuggestedPrompt\(prompt\)"/)
  assert.match(page, /function sendSuggestedPrompt\(prompt\)/)
  assert.match(page, /sendSuggestedPrompt\('异常上报'\)/)
  assert.match(page, /sendSuggestedPrompt\('库存查询'\)/)
  assert.doesNotMatch(page, /title: '项目对话'/)
  assert.doesNotMatch(page, /title: '通用对话'/)
  assert.doesNotMatch(page, /查询 M250238 设计订单、批次和采购订单金额/)
  assert.doesNotMatch(page, /查询 PO20260814001 采购订单金额/)
  assert.doesNotMatch(page, /查看 M250238-P4 未下单物料/)
  assert.doesNotMatch(page, /查看半成品库 M250238-P4 的库存明细/)
  assert.doesNotMatch(page, />异常跟进</)
  assert.doesNotMatch(page, />报价复核</)
})

test('设计人员移动端同步网页 AI 对话全部待办事项', () => {
  const page = read('pages/design/aiConversation/index.vue')
  const api = read('api/design/aiConversation.js')

  assert.match(api, /\/system\/repair\/quality\/pending\?limit=/)
  assert.match(page, /import \{ agentNotificationApi \} from '\.\.\/api\/common\/agentNotification'/)
  assert.match(page, /<text class="panel-title">品质分发待办<\/text>/)
  assert.match(page, /const expandedQualityDispatchItems = ref\(\{\}\)/)
  assert.match(page, /@click="toggleQualityDispatchItem\(item\)"/)
  assert.match(page, /v-if="qualityDispatchItemExpanded\(item\)" class="quality-dispatch-detail"/)
  assert.match(page, /<text>模号\/零件<\/text>/)
  assert.match(page, /<text>上报方<\/text>/)
  assert.match(page, /designAiConversationApi\.listPendingQualityDispatch\(50\)/)
  assert.match(page, /const DRAWING_ANOMALY_TOPIC = 'processor_drawing_anomaly_reported'/)
  assert.match(page, /<text class="panel-title">图纸型号异常待办<\/text>/)
  assert.match(page, /designAiConversationApi\.getResidentSession\(\)/)
  assert.match(page, /agentNotificationApi\.listUnread\(\{ roleResident: 'design_user', limit: 50 \}\)/)
  assert.match(page, /residentState\.role_notifications \|\| residentState\.roleNotifications/)
  assert.match(page, /normalizeDrawingAnomalyTodos\(\[\.\.\.roleNotifications, \.\.\.erpNotifications\]\)/)
  assert.match(page, /if \(notification\.__notificationSource === 'erp' && byOrder\.has\(mapKey\)\) return/)
  assert.match(page, /drawingAnomalyExpanded \? '收起' : '展开'/)
  assert.match(page, /v-if="drawingAnomalyCanOpen\(item\)"[^>]*@click="openDrawingAnomalyTodo\(item\)"/)
  assert.match(page, /<text v-else class="drawing-anomaly-status">待核对<\/text>/)
  assert.match(page, /if \(item\.__notificationSource !== 'erp'\) return null/)
  assert.match(page, /return agentNotificationActions\(item\)\[0\] \|\| null/)
  assert.match(page, /function openDrawingAnomalyTodo/)
  assert.match(page, /<text>暂无待办任务<\/text>/)
  assert.match(page, /Promise\.all\(\[loadQualityDispatchTodos\(\), loadDrawingAnomalyTodos\(\), loadRoleQueue\(\)\]\)/)
  assert.doesNotMatch(page, /<text class="panel-title">AI 业务待办<\/text>/)
  assert.doesNotMatch(page, /todo\.source === 'erp'/)
})

test('设计人员移动端同步网页新对话提示词和快捷入口', () => {
  const page = read('pages/design/aiConversation/index.vue')

  assert.match(page, /有什么我能帮你的吗？/)
  assert.match(page, /const designPromptGroups = \[/)
  assert.match(page, /项目对话/)
  assert.match(page, /问一下青岛韩跃 M250238-P4 这单接不接/)
  assert.match(page, /订单 PO20260716007 货发了吗？/)
  assert.match(page, /订单 PO20260716007 的物流单号是多少？/)
  assert.match(page, /通用对话/)
  assert.match(page, /我要拆单/)
  assert.match(page, /说明一下待接单和催单中的区别/)
  assert.match(page, /采购状态查询/)
  assert.match(page, /查一下 M250238-P4 的钢料采购状态/)
  assert.match(page, /查看 M250238-P4 的采购订单到货进度/)
  assert.match(page, /青岛韩跃当前有哪些未完成订单？/)
  assert.match(page, /查看我负责的待接单采购订单/)
  assert.match(page, /哪些钢料订单交期临近？/)
  assert.match(page, /@click="sendSuggestedPrompt\(prompt\)"/)
  assert.match(page, /function sendSuggestedPrompt\(prompt\)/)
  assert.match(page, /查看设计订单/)
  assert.match(page, /添加新材质/)
  assert.match(page, /修改图纸/)
})

test('移动端直接使用配置的 Agent 服务地址', () => {
  const appConfig = read('constants/app.js')

  assert.match(appConfig, /caigouApi: 8818/)
  assert.match(appConfig, /export const CAIGOU_API_URL = SERVICE_ENDPOINTS\.agent\[0\] \|\| ''/)
  assert.match(appConfig, /export const SERVICE_ENDPOINTS = Object\.freeze\(createServiceEndpoints\(activeConfig\)\)/)
  assert.doesNotMatch(appConfig, /h5ProxyUrl|\/agent-api/)
})

test('首页菜单将 AI 管理替换为 AI智能对话并新增追溯中心', () => {
  const index = read('pages/index/index.vue')
  const projectTracePage = read('pages/scheduling/planning/project/index.vue')

  assert.match(index, /key: 'aiManagement'[\s\S]*?title: 'AI智能对话'/)
  assert.doesNotMatch(index, /key: 'aiManagement'[\s\S]{0,120}title: 'AI 管理'/)
  assert.match(index, /normalizedTitle === 'AI 管理'[\s\S]*?return 'AI智能对话'/)
  assert.match(index, /key: 'traceCenter'[\s\S]*?title: '追溯中心'/)
  assert.match(index, /name: '零件状态查询'[\s\S]*?path: '\/pages\/part-status\/query\/index'/)
  assert.match(index, /name: '项目进度追溯'[\s\S]*?path: '\/pages\/scheduling\/planning\/project\/index'/)
  assert.doesNotMatch(index, /name: '排产项目进度'/)
  assert.match(index, /name: '工序流转追溯'[\s\S]*?badgeText: '建设中'[\s\S]*?disabled: true/)
  assert.match(index, /if \(item\.disabled && item\.alwaysShowInHome\)[\s\S]*?return true/)
  assert.match(index, /key: 'basicData'[\s\S]*?title: '基础资料'/)
  assert.match(index, /name: '物料管理'[\s\S]*?path: '\/pages\/warehouse\/material\/index'/)
  assert.match(index, /name: '客户'[\s\S]*?badgeText: '建设中'[\s\S]*?disabled: true/)
  assert.match(index, /name: '供应商'[\s\S]*?path: '\/pages\/master\/supplier\/index'/)
  assert.match(index, /name: '存储地点'[\s\S]*?badgeText: '建设中'[\s\S]*?disabled: true/)
  assert.match(index, /function ensureFixedStaticGroup\(groups = \[\], groupKey = ''\)/)
  assert.match(index, /function ensureTraceCenterGroup\(groups = \[\]\)/)
  assert.match(index, /function ensureBasicDataGroup\(groups = \[\]\)/)
  assert.match(index, /function ensurePurchaseManagementGroup\(groups = \[\]\)/)
  assert.match(index, /const items = source\.items\.map\(\(item, itemIndex\) =>/)
  assert.doesNotMatch(index, /source\.items\.forEach\(\(item, itemIndex\)[\s\S]*?pushUniqueItem\(items, seenKeys/)
  assert.match(index, /placeTraceCenterBetweenAiAndData[\s\S]*?\.\.\.pickedGroups/)
  assert.match(index, /ensureBasicDataGroup\(ensureTraceCenterGroup/)
  assert.match(index, /ensurePurchaseManagementGroup\(ensureBasicDataGroup/)
  assert.match(index, /navigateFromDrawerItem/)
  assert.match(index, /\.drawer-item\.disabled/)
  assert.match(projectTracePage, /<text class="breadcrumb">追溯中心 \/ 追溯查询<\/text>/)
  assert.match(projectTracePage, /<text class="page-title">项目进度追溯<\/text>/)
  assert.equal(pageConfig('pages/scheduling/planning/project/index')?.style?.navigationBarTitleText, '项目进度追溯')
})

test('移动端采购管理同步网页端功能导航', () => {
  const index = read('pages/index/index.vue')

  assert.match(index, /key: 'supplier'[\s\S]*?title: '采购管理'/)
  assert.match(index, /return item\.path \|\| `\$\{item\.sourceGroupKey \|\| ''\}:\$\{item\.parentName \|\| ''\}:\$\{item\.name \|\| ''\}`/)
  assert.match(index, /name: '拆单规则'[\s\S]*?parentName: '基础设置'[\s\S]*?path: '\/pages\/master\/splitRule\/index'/)
  assert.match(index, /name: '供应商分组配置'[\s\S]*?parentName: '基础设置'[\s\S]*?path: '\/pages\/master\/supplierSplitCategoryConfig\/index'/)
  assert.match(index, /name: '收货点'[\s\S]*?parentName: '基础设置'[\s\S]*?path: '\/pages\/purchase\/receiveSite\/index'/)
  assert.match(index, /name: '原材价目表'[\s\S]*?parentName: '价目表'[\s\S]*?path: '\/pages\/purchase\/steelPrice\/index'/)
  assert.match(index, /name: '五金价目表'[\s\S]*?parentName: '价目表'[\s\S]*?path: '\/pages\/purchase\/hardwarePrice\/index'/)
  assert.match(index, /name: '工序价目表'[\s\S]*?badgeText: '建设中'[\s\S]*?disabled: true/)
  assert.match(index, /name: '委外价目表'[\s\S]*?parentName: '价目表'[\s\S]*?path: '\/pages\/master\/reconcilePrice\/index\?type=outsource'/)
  assert.match(index, /name: '长条费规则'[\s\S]*?parentName: '价目表'[\s\S]*?path: '\/pages\/master\/steelLongFee\/index'/)
  assert.match(index, /name: '拆单分组'[\s\S]*?parentName: '钢料采购'[\s\S]*?path: '\/pages\/purchase\/splitGroup\/index'/)
  assert.match(index, /name: '采购申请'[\s\S]*?parentName: '钢料采购'[\s\S]*?path: '\/pages\/purchase\/request\/index'/)
  assert.match(index, /name: '关键词'[\s\S]*?parentName: '五金采购'[\s\S]*?path: '\/pages\/design\/keywordList\/index'/)
  assert.match(index, /name: '分组列表'[\s\S]*?parentName: '五金采购'[\s\S]*?path: '\/pages\/design\/groupList\/index'/)
  assert.match(index, /parentName: '钢料采购'[\s\S]*?name: '下单规则'[\s\S]*?routeKeys: \['钢料采购下单规则'\]/)
  assert.match(index, /parentName: '五金采购'[\s\S]*?name: '下单规则'[\s\S]*?routeKeys: \['五金采购下单规则'\]/)
  assert.match(index, /name: '采购审批'[\s\S]*?parentName: '采购执行'[\s\S]*?path: '\/pages\/purchase\/approval\/index'/)
  assert.match(index, /name: '采购决策'[\s\S]*?parentName: '采购执行'[\s\S]*?path: '\/pages\/purchase\/decision\/index'/)
  assert.match(index, /name: '采购订单'[\s\S]*?parentName: '采购执行'[\s\S]*?path: '\/pages\/purchase\/order\/index'/)
  assert.match(index, /name: '价格审批'[\s\S]*?parentName: '采购执行'[\s\S]*?path: '\/pages\/master\/reconcilePrice\/index\?type=approval'/)
  assert.match(index, /name: '委外工作台'[\s\S]*?parentName: '委外采购'[\s\S]*?path: '\/pages\/entrust\/workbench\/index'/)
  assert.match(index, /name: '委外项目'[\s\S]*?parentName: '委外采购'[\s\S]*?path: '\/pages\/entrust\/project\/index'/)
  assert.match(index, /name: '委外工单'[\s\S]*?parentName: '委外采购'[\s\S]*?path: '\/pages\/entrust\/myOrder\/index'/)
  assert.match(index, /name: '询价管理'[\s\S]*?parentName: '委外采购'[\s\S]*?path: '\/pages\/entrust\/inquiry\/index'/)
  assert.match(index, /name: '加工方管理'[\s\S]*?parentName: '委外采购'[\s\S]*?path: '\/pages\/entrust\/supplier\/index'/)
  assert.match(index, /name: '分类映射'[\s\S]*?parentName: '委外采购'[\s\S]*?path: '\/pages\/entrust\/categoryMapping\/index'/)
  assert.match(index, /name: '图纸查看'[\s\S]*?parentName: '委外采购'[\s\S]*?path: '\/pages\/processor\/drawing\/index'/)
  assert.match(index, /name: '生产进度'[\s\S]*?parentName: '委外采购'[\s\S]*?path: '\/pages\/entrust\/production\/index'/)
  assert.match(index, /name: '委外异常'[\s\S]*?parentName: '委外采购'[\s\S]*?path: '\/pages\/entrust\/exception\/index'/)
  assert.match(index, /name: '操作日志'[\s\S]*?parentName: '委外采购'[\s\S]*?path: '\/pages\/entrust\/operationLog\/index'/)
  assert.match(index, /name: '合同采购'[\s\S]*?badgeText: '建设中'[\s\S]*?disabled: true/)
  assert.match(index, /name: '委外到货确认'[\s\S]*?parentName: '收货单'[\s\S]*?path: '\/pages\/entrust\/arrivalConfirm\/index'/)
  assert.match(index, /name: '收货异常处理'[\s\S]*?parentName: '收货单'[\s\S]*?path: '\/pages\/purchase\/supplierDeliveryException\/index'/)
  assert.match(index, /name: '退货单'[\s\S]*?badgeText: '建设中'[\s\S]*?disabled: true/)
  assert.match(index, /name: '供应商对账配置'[\s\S]*?parentName: '对账规则'[\s\S]*?path: '\/pages\/master\/reconcilePrice\/index\?type=config'/)
  assert.match(index, /name: '采购人员AI对话'[\s\S]*?path: '\/pages\/purchase\/aiConversation\/index'[\s\S]*?exactRoles: \['purchase_user'\][\s\S]*?keepName: true[\s\S]*?alwaysShowInHome: true/)
  assert.match(index, /name: '采购主管AI页面'[\s\S]*?path: '\/pages\/purchase\/managerAiConversation\/index'[\s\S]*?exactRoles: \['purchase_manager'\][\s\S]*?keepName: true[\s\S]*?alwaysShowInHome: true/)
  assert.match(index, /function hasProcurementAiPageAccess\(item = \{\}\)/)
  assert.match(index, /item\.path === '\/pages\/purchase\/aiConversation\/index'[\s\S]*?hasAnyRole\(\['purchase_user'\]\)/)
  assert.match(index, /item\.path === '\/pages\/purchase\/managerAiConversation\/index'[\s\S]*?hasAnyRole\(\['purchase_manager'\]\)/)
})

test('审批流程和历史使用中文结构化展示', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, /workflowNodeTitle\(node\)/)
  assert.match(page, /workflowStatusLabel\(node\)/)
  assert.match(page, /approvalRecordTitle\(record\)/)
  assert.match(page, /approvalRecordComment\(record\)/)
  assert.doesNotMatch(page, /\{\{ rowText\(node\) \}\}/)
  assert.doesNotMatch(page, /\{\{ rowText\(record\) \}\}/)
})

test('审批详情通过独立弹框查看采购明细', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, />采购明细</)
  assert.match(page, /@click="openPurchaseDetails"/)
  assert.match(page, /ref="approvalMaterialPopup"/)
  assert.match(page, /approvalMaterialSections/)
  assert.match(page, /detailWidget/)
  assert.match(page, /const detailWidget = record\(nested\.detailWidget \|\| nested\.detail_widget\)/)
  assert.match(page, /Object\.keys\(detailWidget\)\.length \? \{ detailWidget \} : \{\}/)
  assert.match(page, /materialName/)
  assert.match(page, /purchaseContextSummaryEntries/)
  assert.match(page, /approvalPurchaseSummaryEntries/)
  assert.match(page, /materialSectionColumns/)
  assert.match(page, /materialDetailColumns/)
  assert.match(page, /materialCellDisplay/)
  assert.match(page, /section\.columns/)
  assert.match(page, /accountingUnitPrice|内部核算单价/)
  assert.match(page, /calculation|计算过程/)
  assert.match(page, /purchase-summary-grid/)
  assert.match(page, /material-meta-wide/)
  assert.match(page, /\.popup-head button\{flex:0 0 56rpx/)
  assert.match(page, /align-items:center;justify-content:center;overflow:visible/)
  assert.match(page, /const hidden = new Set\(\['seq', 'materialNo', 'materialName', 'statusLabel', 'supplierName'\]\)/)
  assert.doesNotMatch(page, /<text class="detail-section-title">业务明细<\/text>/)
})

test('审批操作必须使用 ERP taskId、按业务要求校验版本并携带幂等键', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  const adapter = read('api/purchase/managerAiConversationAdapter.js')

  assert.match(adapter, /hasStableApprovalIdentity/)
  assert.match(page, /approvalActions\(row\)\.length/)
  assert.match(page, /const taskId = firstText\(row\.taskId, row\.task_id\)/)
  assert.match(page, /taskId,/)
  assert.match(page, /instanceId: firstText\(/)
  assert.match(page, /businessType: firstText\(/)
  assert.match(page, /processCode: firstText\(/)
  assert.match(page, /approvalDetailValue\(approvalDetail\.value, 'businessType', 'business_type'\)/)
  assert.match(page, /version: approvalVersion\.value/)
  assert.match(page, /approvalVersionRequired\.value && !approvalVersion\.value/)
  assert.match(page, /approvalIdempotencyKeys/)
  assert.match(page, /再次提交将复用同一幂等键/)
  assert.match(page, /hasApprovalAction\('approve'\)/)
  assert.match(page, /hasApprovalAction\('reject'\)/)
})

test('订单中心使用稳定状态适配、分组、搜索、时间和详情', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  const adapter = read('api/purchase/orderCenterAdapter.js')

  assert.match(page, /orderGroupItems/)
  assert.match(page, /orderDateFrom/)
  assert.match(page, /orderDateTo/)
  assert.match(page, /designOrderNo/)
  assert.match(page, /orderDetailRows/)
  assert.match(page, /matchingApproval\(row\)/)
  assert.match(adapter, /purchaseOrderGroupKey/)
  assert.doesNotMatch(adapter, /待处理|跟单中|异常|已完成/)
})

test('订单稳定状态映射不依赖展示文案', async () => {
  const source = read('api/purchase/orderCenterAdapter.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

  assert.equal(adapter.purchaseOrderGroupKey({ status: 'shipping', statusLabel: '任意文案' }), 'tracking')
  assert.equal(adapter.purchaseOrderGroupKey({ status: 'completed', statusLabel: '任意文案' }), 'completed')
  assert.equal(adapter.purchaseOrderGroupKey({ status: 'route_failed', statusLabel: '任意文案' }), 'exception')
  assert.equal(adapter.purchaseOrderGroupKey({ status: 'quote_collecting', statusLabel: '任意文案' }), 'pending')
  assert.equal(adapter.purchaseOrderGroupKey({ status: 'quote_submitted_to_erp' }), 'tracking')
  assert.equal(adapter.purchaseOrderGroupKey({ status: 'delivery_exception_reported' }), 'exception')
  assert.equal(adapter.purchaseOrderGroupKey({ status: 'fully_received' }), 'completed')

  const row = {
    orderNo: 'PO-1001',
    moldNo: 'M-2001',
    supplierName: '供应商甲',
    updatedAt: '2026-07-16T08:00:00+08:00'
  }
  assert.equal(adapter.purchaseOrderMatchesQueryAndDates(row, { keyword: 'm-2001' }), true)
  assert.equal(adapter.purchaseOrderMatchesQueryAndDates(row, { keyword: '供应商乙' }), false)
  assert.equal(adapter.purchaseOrderMatchesQueryAndDates(row, { dateFrom: '2026-07-16', dateTo: '2026-07-16' }), true)
  assert.equal(adapter.purchaseOrderMatchesQueryAndDates(row, { dateFrom: '2026-07-17' }), false)
})

test('订单中心模号统计兼容流程记录的嵌套字段', async () => {
  const source = read('api/purchase/orderCenterAdapter.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

  const rows = [
    { payload: { moldNo: 'M250222-P4' } },
    { metadata: { mold_code: 'M250221-P4' } },
    { lines: [{ itemName: 'A' }, { mold_no: 'M250238-P4' }] },
    { title: 'M260025.P5 等待供应商报价' },
    { identifiers: { moldNo: 'M260024.P4' } },
    { events: [{ payload: { orderNo: '866' } }, { payload: { mold_no: 'M260022.P2' } }] },
    { moldNo: '' }
  ]

  assert.deepEqual(
    rows.map(adapter.purchaseOrderMoldNo),
    ['M250222-P4', 'M250221-P4', 'M250238-P4', 'M260025.P5', 'M260024.P4', 'M260022.P2', '']
  )
  assert.equal(new Set(rows.map(adapter.purchaseOrderMoldNo).filter(Boolean)).size, 6)
  assert.equal(adapter.purchaseOrderMatchesQueryAndDates(rows[0], { keyword: 'm250222' }), true)
})

test('仓库订单中心保留后端流程汇总用于模具数', () => {
  const api = read('api/warehouse/aiConversation.js')
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(api, /async listProcurementTraces/)
  assert.doesNotMatch(api, /listProcurementTraces[\s\S]{0,220}success\(normalizeList\(data\)\)/)
  assert.match(page, /const orderTraceSummary = ref\(\{\}\)/)
  assert.match(page, /summaryMoldCount \?\? molds\.size/)
  assert.match(page, /orderTraceSummary\.value = responseSummary\(res\.data\)/)
  assert.match(page, /orderTraceRows\.value = responseRows\(res\.data\)/)
})

test('仓库移动订单中心同步流程时间和完整标识字段', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /traceTime\(trace\)/)
  assert.match(page, /groupTraceRowsByParty/)
  assert.match(page, /currentTraceEvent\(trace = \{\}\)/)
  assert.match(page, /event\.occurred_at/)
  assert.match(page, /供应商：\{\{ party\.label \}\}/)
  assert.match(page, /订单.*申请.*零件.*供应商/s)
  assert.match(page, /当前节点/)
  assert.match(page, /最近记录/)
  assert.match(page, /处理说明/)
  assert.match(page, /发生时间/)
  assert.match(page, /quote_pending: '待报价'/)
  assert.match(page, /traceTimeline\(trace\)/)
  assert.match(page, /trace-timeline-row/)
  assert.match(page, /trace-web-row/)
  assert.match(page, /trace-web-doc/)
  assert.match(page, /trace-web-status/)
  assert.match(page, /trace-web-action/)
  assert.match(page, /trace-web-time/)
  assert.match(page, /compareTraceEntries/)
  assert.match(page, /sort\(\(left, right\) => right\.firstTimestamp - left\.firstTimestamp\)/)
  assert.match(page, /selectedTraceKey === traceKey\(trace\)/)
  assert.match(page, /expandedTraceGroupKey === group\.key/)
  assert.match(page, /toggleTraceGroup\(group\.key\)/)
  assert.match(page, /traceSupplierItems\(trace\)/)
  assert.match(page, /tracePartyRecord\(trace = \{\}\)/)
  assert.match(page, /supplier_info/)
  assert.match(page, /response\?\.results/)
  assert.match(page, /trace\.order/)
  assert.doesNotMatch(page, /role_resident: 'warehouse_user'/)
})

test('仓库人员移动端同步网页端待办事项角色队列', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')
  const api = read('api/warehouse/aiConversation.js')

  assert.match(api, /url: `\/api\/sessions\/role-queue\/\$\{encodeURIComponent\(role\.key\)\}\?itemLimit=200`/)
  assert.doesNotMatch(api, /listPendingQualityDispatch/)
  assert.doesNotMatch(api, /\/system\/repair\/quality\/pending/)
  assert.match(page, /<text class="view-title">仓库人员待办事项<\/text>/)
  assert.doesNotMatch(page, /<text class="panel-title">品质分发待办<\/text>/)
  assert.doesNotMatch(page, /qualityDispatchRows/)
  assert.doesNotMatch(page, /loadQualityDispatchTodos/)
  assert.match(page, /async function loadTodoPage\(\) \{\s*await loadRoleQueue\(\)\s*\}/)
  assert.match(page, /<agent-notification-bell role-resident="warehouse_user" \/>/)
  assert.match(page, /if \(currentMode\.value === 'todo'\) loadTodoPage\(\)/)
  assert.match(page, /const roleQueueItems = computed\(\(\) => dedupeRoleQueueTasks\(roleQueueRows\(roleQueueSummary\.value\)\.map\(normalizeWarehouseRoleTask\)\)\)/)
  assert.match(page, /const activeRoleQueueTasks = computed\(\(\) => roleQueueItems\.value\.filter/)
  assert.match(page, /const warehouseOutsourceSupplyTasks = computed\(\(\) => activeRoleQueueTasks\.value\.filter\(isOutsourceMaterialSupplyTask\)\)/)
  assert.match(page, /const primaryActiveTasks = computed\(\(\) => activeRoleQueueTasks\.value\.filter\(\(item\) => !isOutsourceMaterialSupplyTask\(item\)\)\)/)
  assert.match(page, /委外供料发货/)
  assert.match(page, /\{\{ warehouseOutsourceSupplyTasks\.length \}\} 项，展开后处理发货/)
  assert.match(page, /function roleQueueRows\(summary = \{\}\)/)
  assert.match(page, /getArray\(summary\?\.activeTasks\)/)
  assert.match(page, /function normalizeWarehouseRoleTask\(item = \{\}, index = 0\)/)
  assert.match(page, /item\.task_type, item\.taskType, item\.kind, payload\.notificationType/)
  assert.match(page, /function isOutsourceMaterialSupplyTask\(task = \{\}\)/)
  assert.match(page, /notificationType === 'outsource_material_supply_task'/)
  assert.match(page, /confirmOutsourceMaterialShipment/)
  assert.match(page, /function dedupeRoleQueueTasks\(tasks = \[\]\)/)
  assert.match(page, /function toggleWarehouseOutsourceGroup\(\)/)
  assert.match(page, /isOutsourceMaterialSupplyTask\(task\) \? 'paperplane' : 'checkbox'/)
})

test('仓库移动端新对话同步网页端快捷查询分类', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /const newChatSections = \[/)
  assert.match(page, /项目对话/)
  assert.match(page, /通用对话/)
  assert.match(page, /采购状态查询/)
  assert.match(page, /库存查询/)
  assert.match(page, /问一下青岛韩跃 M250238-P4 这单接不接/)
  assert.match(page, /sendSuggestion\(item\)/)
})

test('移动端物料流水同步网页端完整字段和筛选', () => {
  const page = read('pages/warehouse/material/index.vue')
  const api = read('api/warehouse/material.js')

  assert.match(api, /\/material\/stock-flow\/list/)
  assert.match(page, /activeTab === 'flow'/)
  assert.match(page, /flowQueryForm = reactive\(\{[\s\S]*?materialKeyword[\s\S]*?flowType[\s\S]*?outboundFlag[\s\S]*?sourceNo[\s\S]*?moldNo/)
  assert.match(page, /流水类型/)
  assert.match(page, /出库标志/)
  assert.match(page, /来源单号/)
  assert.match(page, /模具编号/)
  assert.match(page, /flowTypeLabel/)
  assert.match(page, /businessTypeLabel/)
  assert.match(page, /outboundFlagLabel/)
  assert.match(page, /flowMaterialText\(item\)/)
  assert.match(page, /规格\/模号/)
  assert.match(page, /委外单/)
  assert.match(page, /备注/)
  assert.match(page, /response\.data\?\.rows/)
})

test('仓库人员左侧抽屉历史记录支持独立上下滚动', () => {
  const page = read('pages/warehouse/aiConversation/index.vue')

  assert.match(page, /<scroll-view class="drawer-section" scroll-y/)
  assert.match(page, /<view class="drawer-head">[\s\S]*?<scroll-view class="drawer-section"/)
  assert.match(page, /groupedLocalSessions/)
})

test('供应商移动端同步网页端新对话快捷查询', () => {
  const page = read('pages/supplier/residentAiConversation/index.vue')

  assert.match(page, /const supplierPromptGroups = \[/)
  assert.match(page, /订单回复/)
  assert.match(page, /通用查询/)
  assert.match(page, /查看我需要回复的采购订单/)
  assert.match(page, /填写异常原因并提交/)
  assert.match(page, /sendPrompt\(prompt\)/)
  assert.match(page, /supplierResidentAiConversationApi\.sendMessage/)
})

test('加工方移动端同步网页端三模式和加工业务入口', () => {
  const page = read('pages/processor/aiConversation/index.vue')
  const api = read('api/processor/aiConversation.js')

  assert.match(page, /modeClass\('todo'\)/)
  assert.match(page, /modeClass\('orderCenter'\)/)
  assert.match(page, /modeClass\('chat'\)/)
  assert.match(page, /const processorPromptGroups = \[/)
  assert.match(page, /加工任务/)
  assert.match(page, /进度反馈/)
  assert.match(page, /processorOrderEntries/)
  assert.match(page, /sendPrompt\(prompt\)/)
  assert.match(page, /scroll-view class="drawer-section session-scroll" scroll-y/)
  assert.match(api, /roleContext: ROLE_CONTEXT/)
  assert.match(api, /sendMessage\(sessionId, content/)
})

test('供应商页面访问供应商接口前执行角色权限校验', () => {
  const page = read('pages/supplier/residentAiConversation/index.vue')

  assert.match(page, /import \{ authGuard \} from '\.\.\/router\/guard'/)
  assert.match(page, /const authorized = await authGuard\([\s\S]*?\['supplier'\]/)
  assert.match(page, /if \(!authorized\) return/)
  assert.match(page, /if \(initialized\.value\) return/)
})

test('供应商待办合并 Web 同源订单与角色队列并限制历史403重试', () => {
  const page = read('pages/supplier/residentAiConversation/index.vue')
  const api = read('api/supplier/residentAiConversation.js')
  const exceptionApi = api.slice(
    api.indexOf('async listSupplierExceptions'),
    api.indexOf('async listAgentTasks')
  )

  assert.match(page, /listSupplierTodoOrders\(\)/)
  assert.match(page, /getRoleQueueSummary\(\{\s*itemLimit:\s*200\s*\}\)/)
  assert.match(page, /normalizeList\(agentQueueRes\.data \|\| agentQueueRes\)\.filter\(isSupplierSupplyTask\)/)
  assert.match(page, /type === 'outsource_material_supply_task'/)
  assert.match(page, /<text>委外供料发货<\/text>/)
  assert.match(page, /确认发货并生成发货单/)
  assert.match(page, /confirmOutsourceMaterialShipment\(\{/)
  assert.doesNotMatch(page.slice(page.indexOf('async function loadRoleQueue'), page.indexOf('async function loadSupplierOrders')), /listSupplierOrders\(/)
  assert.match(api, /scope: 'todo'/)
  assert.match(api, /itemLimit: options\.itemLimit \|\| options\.limit/)
  assert.match(api, /\/entrust\/material-supply\/supplier-tasks\/confirm-shipped/)
  assert.match(api, /logistics_company: input\.logisticsCompany/)
  assert.match(api, /tracking_no: input\.trackingNo/)
  assert.match(api, /'x-erp-token'/)
  assert.match(api, /'x-erp-authorization'/)
  assert.match(exceptionApi, /http\.get\('\/api\/agent\/procurement\/actions\/production-exception-todos'\)/)
  assert.doesNotMatch(exceptionApi, /caigouRequest\(/)
  assert.match(page, /if \(historyRemoteUnavailable\.value \|\| historyLoading\) return/)
  assert.match(page, /isSupplierRoleApiCoolingDown/)
  assert.match(page, /if \(roleQueueLoading\.value\) return/)
  assert.match(page, /historyRemoteUnavailable\.value \|\| historyLoading/)
  assert.match(page, /if \(initializePromise\) return initializePromise/)
})

test('供应商移动对话兼容网页端完整会话和单条助手回复', () => {
  const page = read('pages/supplier/residentAiConversation/index.vue')

  assert.match(page, /const refreshed = await refreshCurrentSessionMessages\(targetSessionId, assistantCountBefore\)/)
  assert.match(page, /assistant_message, payload\.assistantMessage, payload\.reply, payload\.answer/)
  assert.match(page, /async function refreshCurrentSessionMessages\(sessionIdValue, minAssistantCount = 0\)/)
  assert.match(page, /supplierResidentAiConversationApi\.getSession\(sessionIdValue\)/)
})

test('AI blocked 待办不可操作且历史会话严格按角色隔离', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  const adapter = read('api/purchase/managerAiConversationAdapter.js')

  assert.match(adapter, /\['blocked', 'completed', 'cancelled'\]/)
  assert.match(adapter, /blockedBy\.type !== 'erp_approval'/)
  assert.match(page, /filter\(isPurchaseManagerSession\)/)
  assert.doesNotMatch(page, /!session\.roleKey \|\| session\.roleKey === 'purchase_manager'/)
})

test('聊天失败支持重试且业务状态不被聊天会话覆盖', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, /retrySendMessage/)
  assert.match(page, /lastFailedContent/)
  assert.doesNotMatch(page, /sessionState\.value = response\?\.state[\s\S]{0,300}approvalRows\.value/)
})

test('旧采购人员 URL 只向独立主管页面兼容跳转', () => {
  const legacy = read('pages/purchase/aiConversation/index.vue')

  assert.match(legacy, /requestedRole === 'purchase_manager'[\s\S]*?redirectTo\(\{ url: '\/pages\/purchase\/managerAiConversation\/index' \}\)/)
  assert.match(legacy, /redirectingToManager = true/)
  assert.match(legacy, /if \(redirectingToManager \|\| initialized\.value\) return/)
})

test('采购人员工作台已派发询价显示为已询价', () => {
  const legacy = read('pages/purchase/aiConversation/index.vue')
  const quotePendingIndex = legacy.indexOf("['quote_pending'")
  const requiresQuoteIndex = legacy.indexOf("['requires_quote'", quotePendingIndex)
  const quotePendingBlock = legacy.slice(quotePendingIndex, requiresQuoteIndex)

  assert.notEqual(quotePendingIndex, -1)
  assert.notEqual(requiresQuoteIndex, -1)
  assert.match(quotePendingBlock, /return \{ label: '已询价', tone: 'active' \}/)
  assert.doesNotMatch(quotePendingBlock, /return \{ label: '待询价', tone: 'active' \}/)
  assert.match(legacy, /active\.find\(\(item\) => item\.label === '已询价'\)/)
})

test('采购人员移动端同步网页新对话提示词和发送栏格式', () => {
  const page = read('pages/purchase/aiConversation/index.vue')

  assert.match(page, /有什么我能帮你的吗？/)
  assert.match(page, /const basePurchasePromptGroups = \[/)
  assert.match(page, /const outsourcePurchasePromptGroups = \[/)
  assert.match(page, /const purchasePromptGroups = computed\(/)
  assert.match(page, /项目全流程查询/)
  assert.match(page, /查询 M250238 项目总览/)
  assert.match(page, /采购状态查询/)
  assert.match(page, /查 M250238-P4 采购状态/)
  assert.match(page, /查看我负责的采购订单/)
  assert.match(page, /金额与费用查询/)
  assert.match(page, /查询 M250238 项目总金额/)
  assert.match(page, /零件状态查询/)
  assert.match(page, /查 M250238-P4 U2-13 当前状态/)
  assert.match(page, /查 M250238-P4 U2-13 供应商及交期/)
  assert.match(page, /M250238-P4 U2-13 会不会延期？/)
  assert.match(page, /库存查询/)
  assert.match(page, /查看仓库列表/)
  assert.match(page, /查看物料库 M250238-P4 的零件明细/)
  assert.doesNotMatch(page, /title: '项目对话'/)
  assert.doesNotMatch(page, /title: '通用对话'/)
  assert.doesNotMatch(page, /查询 M250238 设计订单、批次和采购订单金额/)
  assert.doesNotMatch(page, /查询 PO20260814001 采购订单金额/)
  assert.doesNotMatch(page, /查看 M250238-P4 未下单物料/)
  assert.doesNotMatch(page, /查看半成品库 M250238-P4 的库存明细/)
  assert.match(page, /@click="sendSuggestedPrompt\(prompt\)"/)
  assert.match(page, /function sendSuggestedPrompt\(prompt\)/)
  assert.match(page, /quick-action-row chat-quick-action-row/)
  assert.match(page, /class="round-send-btn chat-round-send" :disabled="!canSend" @click="sendMessage"/)
  assert.match(page, /\.input-bar \{[\s\S]*?position: fixed;[\s\S]*?border-radius: 18rpx;[\s\S]*?background: #fff/)
  assert.match(page, /\.chat-round-send \{[\s\S]*?right: 24rpx;[\s\S]*?bottom: 24rpx/)
  assert.match(page, /function formatTime\(value\) \{[\s\S]*?new Date\(text\)[\s\S]*?getHours\(\)[\s\S]*?getMinutes\(\)/)
})

test('采购人员移动端同步网页待办事项', () => {
  const page = read('pages/purchase/aiConversation/index.vue')
  const api = read('api/purchase/aiWorkbench.js')

  assert.match(api, /async listProductionExceptionTodos\(\)/)
  assert.match(api, /\/api\/agent\/procurement\/actions\/production-exception-todos/)
  assert.match(api, /async listPendingQualityDispatch\(limit = 50\)/)
  assert.match(api, /\/system\/repair\/quality\/pending\?limit=/)
  assert.match(api, /normalizeList\(data\?\.data\?\.rows \|\| data\?\.rows \|\| data\?\.data \|\| data\)/)
  assert.match(page, /import \{ agentNotificationApi \} from '\.\.\/api\/common\/agentNotification'/)
  assert.match(page, /<text class="panel-title">供应商\/加工方异常协同<\/text>/)
  assert.match(page, /<text class="panel-title">品质分发待办<\/text>/)
  assert.match(page, /<text class="panel-title">图纸型号异常待办<\/text>/)
  assert.match(page, /purchaseAiWorkbenchApi\.listProductionExceptionTodos\(\)/)
  assert.match(page, /purchaseAiWorkbenchApi\.listPendingQualityDispatch\(50\)/)
  assert.match(page, /supplierExceptionCardExpanded\(item\)/)
  assert.match(page, /toggleSupplierExceptionTodo\(item\)/)
  assert.match(page, /supplier-exception-card-head/)
  assert.match(page, /supplier-exception-card-body/)
  assert.match(page, /qualityDispatchCardExpanded\(item\)/)
  assert.match(page, /toggleQualityDispatchTodo\(item\)/)
  assert.match(page, /quality-dispatch-card-head/)
  assert.match(page, /quality-dispatch-card-content/)
  assert.match(page, /quality-dispatch-status-pill/)
  assert.match(page, /quality-dispatch-expand-pill/)
  assert.match(page, /v-if="qualityDispatchCardExpanded\(item\)" class="quality-dispatch-detail"/)
  assert.doesNotMatch(page, /supplierExceptionPopup/)
  assert.match(page, /const roleNotifications = ref\(\[\]\)/)
  assert.match(page, /const qualityDispatchSignalVisible = computed\(\(\) => roleNotifications\.value\.some\(isQualityDispatchNotification\)\)/)
  assert.match(page, /function isQualityDispatchNotification\(item = \{\}\) \{[\s\S]*quality_dispatch[\s\S]*quality_exception/)
  assert.match(page, /function clearQualityDispatchTodos\(\) \{[\s\S]*qualityDispatchRows\.value = \[\][\s\S]*qualityDispatchError\.value = ''[\s\S]*qualityDispatchLoading\.value = false[\s\S]*\}/)
  assert.match(page, /if \(!qualityDispatchSignalVisible\.value\) \{[\s\S]*clearQualityDispatchTodos\(\)[\s\S]*return \[\][\s\S]*\}/)
  assert.match(page, /const rows = qualityDispatchVisibleRows\(res\.data\?\.data\?\.rows \|\| res\.data\?\.rows \|\| res\.data\)[\s\S]*qualityDispatchRows\.value = rows/)
  assert.match(page, /function qualityDispatchVisibleRows\(rows = \[\]\)/)
  assert.match(page, /agentNotificationApi\.listUnread\(\{ roleResident: roleKey\.value, limit: 30 \}\)/)
  assert.match(page, /sessionState\.value\.role_notifications \|\| sessionState\.value\.roleNotifications/)
  assert.match(page, /roleNotifications\.value = \[[\s\S]*\.\.\.normalizeList\(sessionState\.value\.role_notifications \|\| sessionState\.value\.roleNotifications\),[\s\S]*\.\.\.normalizeList\(res\.data\)[\s\S]*\]/)
  assert.match(page, /drawingAnomalyRows\.value = drawingAnomalyRowsFromNotifications\(\[[\s\S]*\.\.\.roleNotifications\.value[\s\S]*\]\)/)
  assert.match(page, /if \(qualityDispatchSignalVisible\.value\) \{[\s\S]*void loadQualityDispatchTodos\(\)[\s\S]*\} else \{[\s\S]*clearQualityDispatchTodos\(\)/)
  assert.match(page, /if \(source === 'erp' && byOrder\.has\(key\)\) return/)
  assert.match(page, /notificationType\(item\) === 'processor_drawing_anomaly_reported'/)
  assert.match(page, /Promise\.all\(\[[\s\S]*loadPurchaseWorkbenchRows\(\),[\s\S]*loadSupplierExceptionTodos\(\),[\s\S]*loadQualityDispatchTodos\(\),[\s\S]*loadDrawingAnomalyTodos\(\)/)
  assert.match(page, /PURCHASE_WORKBENCH_LIST_PARAMS/)
  assert.match(page, /pageSize:\s*100/)
  assert.doesNotMatch(page, /enrichSplitDetails:/)
  assert.doesNotMatch(page, /enrichDrawings:/)
  assert.match(page, /const params = \{ \.\.\.PURCHASE_WORKBENCH_LIST_PARAMS \}/)
  assert.match(page, /if \(workbenchMoldNoSearch\.value\) params\.moldNo = workbenchMoldNoSearch\.value/)
  assert.match(page, /purchaseAiWorkbenchApi\.listPurchaseOrders\(\s*params,[\s\S]*timeout: PURCHASE_WORKBENCH_REQUEST_TIMEOUT/)
  assert.doesNotMatch(page, /erpTodoRows\.value = rows\.filter\(\(item\) => item\.todoVisible !== false\)\.slice\(0, 80\)/)
  assert.match(page, /<text class="panel-title">\{\{ workbenchPanelTitle \}\}<\/text>/)
  assert.match(page, /<text class="panel-subtitle">\{\{ workbenchPanelSubtitle \}\}<\/text>/)
  assert.match(page, /const workbenchRequestCount = computed\(\(\) => workbenchGroups\.value\.reduce\(\(sum, group\) => sum \+ group\.rows\.length, 0\)\)/)
  assert.match(page, /const workbenchMaterialGroupCount = computed\(\(\) => workbenchGroups\.value\.reduce\(\(sum, group\) => sum \+ group\.visibleGroupCount, 0\)\)/)
  assert.match(page, /function workbenchVisibleGroupCount\(row = \{\}\)/)
  assert.doesNotMatch(page, /function purchaseWorkbenchRowVisible\(row = \{\}\)/)
  assert.doesNotMatch(page, /M250238\[-\.\]P7/)
  assert.match(page, /function isPurchaseOrderFollowupRow\(row = \{\}\)/)
  assert.match(page, /actions\.push\(\{ value: 'followup', label: '跟单' \}\)/)
  assert.match(page, /actions\.push\(\{ value: 'exception', label: '异常上报' \}\)/)
  assert.match(page, /if \(action === 'followup' \|\| action === 'exception'\)/)
  assert.match(page, /await openPurchaseWorkbenchAction\(todo, action\)/)
  assert.match(page, /if \(action\) await sendMessage\(\)/)
  assert.match(page, /function purchaseWorkbenchDetailInboundComplete\(detail = \{\}\)/)
  assert.match(page, /fully_received/)
  assert.match(page, /warehouseStatusLabel/)
  assert.match(page, /supplierExceptionRows/)
  assert.match(page, /qualityDispatchRows/)
  assert.match(page, /function viewerCanSeeQualityDispatch\(item = \{\}\)/)
  assert.match(page, /normalizeList\(rows\)\.filter\(viewerCanSeeQualityDispatch\)/)
  assert.match(page, /drawingAnomalyRows/)
  assert.doesNotMatch(page, /<text class="panel-title">当前待办任务<\/text>/)
  assert.doesNotMatch(page, /loadRoleQueue\(\)/)
  assert.match(page, /supplierExceptionCardExpanded\(item\) \? '收起' : '展开'/)
  assert.match(page, /drawingAnomalyExpanded \? '收起' : '展开'/)
  assert.match(page, /const PURCHASE_WORKBENCH_REFRESH_INTERVAL = 5000/)
  assert.match(page, /setInterval\(\(\) => \{[\s\S]*refreshPurchaseWorkbench\(\)[\s\S]*\}, PURCHASE_WORKBENCH_REFRESH_INTERVAL\)/)
  assert.match(page, /\.todo-sync-panel \{/)
  assert.match(page, /\.synced-todo-card \{/)
})

test('采购拆单分组同步网页端名称、价格状态和单行摘要', async () => {
  const source = read('api/purchase/splitGroupDisplayAdapter.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const component = read('components/purchase-agent-split-workbench/purchase-agent-split-workbench.vue')
  const adjustment = read('components/purchase-agent-split-adjustment/purchase-agent-split-adjustment.vue')
  const api = read('api/purchase/aiWorkbench.js')
  const page = read('pages/purchase/aiConversation/index.vue')
  const splitGroup = read('pages/purchase/splitGroup/index.vue')
  const supplierPage = read('pages/supplier/residentAiConversation/index.vue')

  assert.equal(adapter.splitGroupDisplayName({ groupName: 'hardware_standard' }), '标准五金')
  assert.equal(adapter.splitGroupDisplayName({
    categoryName: '五金',
    candidateSuppliers: [
      { supplierName: '青岛琛达' },
      { supplierName: '宁波山本' },
      { supplierName: '上海淞盛' }
    ]
  }), '青岛琛达 / 宁波山本 / 上海淞盛')
  assert.equal(adapter.splitGroupDisplayName({
    originType: 'manual_temporary',
    groupName: '临时加急组'
  }), '临时加急组')
  assert.deepEqual(adapter.splitGroupPriceStatus({ priceStatus: 'unpriced' }), {
    key: 'unpriced',
    label: '未定价'
  })
  assert.match(component, /group-price-status/)
  assert.match(component, /group-detail-count/)
  assert.match(component, /class="group-chevron"/)
  assert.match(component, /\.group-chevron \{ flex:none; \}/)
  assert.match(component, /\.group-head \{[\s\S]*?flex-wrap:nowrap/)
  assert.match(component, /\.group-head \{[\s\S]*?min-height:116rpx[\s\S]*?flex-direction:column/)
  assert.match(component, /\.site-options \{[\s\S]*?justify-content:flex-end/)
  assert.match(component, /\.group-name \{[\s\S]*?text-overflow:ellipsis/)
  assert.match(component, /维护临时分组/)
  assert.match(component, /确认执行已保存分组/)
  assert.match(component, /savedAdjustmentReady/)
  assert.match(component, /adjustmentBlocksSystemConfirm/)
  assert.match(component, /splitAdjustmentId/)
  assert.match(component, /\$emit\('submit', \{ savedAdjustmentReady, splitAdjustmentId \}\)/)
  assert.match(component, /\$emit\('maintain'\)/)
  assert.doesNotMatch(component, />\s*刷新拆单\s*</)
  assert.match(adjustment, /临时拆单分组维护/)
  assert.match(adjustment, /维护本次采购申请的临时分组/)
  assert.match(adjustment, /为调整后仍存在的系统分组选择 ERP 收货点/)
  assert.match(adjustment, /填写调整数量、目标组和原因/)
  assert.match(adjustment, /receiveSiteAssignments/)
  assert.match(adjustment, /requiredGroups/)
  assert.match(adjustment, /targetOptions/)
  assert.match(adjustment, /saveAdjustmentPlan/)
  assert.match(adjustment, /保存拆单分组/)
  assert.match(adjustment, /保存后返回拆单处理/)
  assert.match(adjustment, /emit\('saved', \{ preview \}\)/)
  assert.match(adjustment, /saveSplitTemporaryGroup/)
  assert.match(adjustment, /previewSplitAdjustment/)
  assert.doesNotMatch(adjustment, /uni\.showModal/)
  assert.doesNotMatch(adjustment, /confirmSavedAdjustmentPlan/)
  assert.doesNotMatch(adjustment, /submitSplitAdjustment/)
  assert.doesNotMatch(adjustment, /expectedAdjustmentId: preview\.adjustmentId/)
  assert.doesNotMatch(adjustment, /splitModeConfirmationPayload/)
  assert.doesNotMatch(adjustment, /createIdempotencyKey/)
  assert.match(adjustment, /@tap\.stop="editDraft\(draft\)"/)
  assert.match(adjustment, /form\.clientGroupKey === draft\.clientGroupKey/)
  assert.match(adjustment, /class="adjustment-close"[^>]*aria-label="关闭临时拆单分组维护"/)
  assert.match(adjustment, /\.adjustment-close \{[^}]*flex:0 0 60rpx[^}]*min-width:60rpx/)
  assert.match(adjustment, /toggleSelector\('group-site', group\.groupKey\)/)
  assert.match(adjustment, /selectGroupSite\(group\.groupKey, option\)/)
  assert.match(adjustment, /toggleSelector\('target', row\.detail\.requestDetailId\)/)
  assert.match(adjustment, /selectTarget\(row, option\)/)
  assert.match(adjustment, /上传识别或分类不准确/)
  assert.match(adjustment, /原供应商本次无法生产/)
  assert.match(adjustment, /采购数量需要重新分配/)
  assert.match(adjustment, /其他业务原因/)
  assert.match(adjustment, /toggleSelector\('assignment-reason', row\.detail\.requestDetailId\)/)
  assert.match(adjustment, /selectorOpen\('assignment-reason', row\.detail\.requestDetailId\)/)
  assert.doesNotMatch(adjustment, /uni\.showActionSheet/)
  assert.match(adjustment, /selectAssignmentReason\(row, option\)/)
  assert.match(adjustment, /reasonOptionActive\(row, option\)/)
  assert.match(adjustment, /inferPlanReasonType\(\) \|\| 'other'/)
  assert.match(adjustment, /function assignmentPayload\(item = \{\}\)/)
  assert.match(adjustment, /assignments: assignments\.value\.map\(assignmentPayload\)/)
  assert.doesNotMatch(adjustment, /assignments: assignments\.value\.map\(\(item\) => \(\{ \.\.\.item, reasonType/)
  assert.doesNotMatch(adjustment, /reasonType:\s*'other',\s*\n\s*reason:/)
  assert.match(adjustment, /applicableDetailIds:\s*\[\]/)
  assert.match(adjustment, /selectedDetailIds/)
  assert.match(adjustment, /selectedTemporaryDetails/)
  assert.match(adjustment, /selectAllCompatibleDetails/)
  assert.match(adjustment, /clearSelectedDetails/)
  assert.match(adjustment, /toggleDetail\(option\)/)
  assert.match(adjustment, /同一个临时分组只能选择相同业务类型的物料明细/)
  assert.match(adjustment, /supplierCoversDetails\(candidate,\s*details\)/)
  assert.match(adjustment, /applicableDetailIds,/)
  assert.doesNotMatch(adjustment, /form\.requestDetailId/)
  assert.doesNotMatch(adjustment, /applicableDetailIds:\s*\[detail\.requestDetailId\]/)
  assert.doesNotMatch(adjustment, /<picker\b/)
  assert.match(splitGroup, /isHardwareBizType\(group\.bizType\)/)
  assert.match(splitGroup, /收货点（ERP 自动带出）/)
  assert.match(splitGroup, /五金订单会沿用该收货点告知供应商/)
  assert.match(splitGroup, /receiveAddressSnapshot/)
  assert.match(splitGroup, /applyDefaultReceiveSites\(\)/)
  assert.match(splitGroup, /applyReceiveSiteToGroup\(group, group\.receiveSiteId \|\| site\.id\)/)
  assert.match(splitGroup, /normalizeBizType/)
  assert.match(splitGroup, /read-only-block/)
  assert.match(supplierPage, /goBack\(\)/)
  assert.match(supplierPage, /icon-btn back-btn/)
  assert.match(supplierPage, /\.back-btn\s*\{[\s\S]*position:\s*fixed/)
  assert.match(supplierPage, /uni\.reLaunch\(\{ url: '\/pages\/index\/index' \}\)/)
  assert.match(api, /\/api\/procurement\/split-adjustments\/context\//)
  assert.match(api, /\/api\/procurement\/split-adjustments\/preview/)
  assert.match(api, /\/api\/procurement\/split-adjustments\/\$\{encodeURIComponent\(adjustmentId\)\}\/submit/)
  assert.match(api, /\/api\/procurement\/split-adjustments\?requestId=\$\{encodeURIComponent\(requestId\)\}/)
  assert.match(api, /'Idempotency-Key'/)
  assert.match(api, /const readyAdjustmentId = payload\.expectedAdjustmentId \?\? undefined/)
  assert.match(api, /expectedAdjustmentId: readyAdjustmentId/)
  assert.match(api, /assignments: splitMode === 'no_split' \|\| readyAdjustmentId \? \[\] : buyerSplitConfirmAssignments\(payload\.groups\)/)
  assert.match(api, /header\['x-agent-role-resident'\] = String\(activeRoleKey\)\.trim\(\)\.toLowerCase\(\)/)
  assert.match(api, /activeRoleKey: 'purchase_user'/)
  assert.match(api, /getSplitDetail\(requestIdOrNo\)/)
  assert.match(api, /\/purchase\/workbench\/split\/list/)
  assert.match(api, /\/purchase\/workbench\/split\/\$\{encodeURIComponent\(requestId\)\}/)
  assert.match(page, /split-group-price-status/)
  assert.match(page, /@maintain="openSplitAdjustment/)
  assert.match(page, /PurchaseAgentSplitAdjustment/)
  assert.match(page, /:split-adjustment-id="splitAdjustmentId"/)
  assert.match(page, /:saved-adjustment-ready="savedAdjustmentReady"/)
  assert.match(page, /:adjustment-blocks-system-confirm="splitAdjustmentBlocksSystemConfirm"/)
  assert.match(page, /function refreshSplitAdjustmentState\(requestId\)/)
  assert.match(page, /purchaseAiWorkbenchApi\.listSplitAdjustments\(requestId\)/)
  assert.match(page, /const readyAdjustmentId = savedAdjustmentReady\.value \? splitAdjustmentId\.value : ''/)
  assert.match(page, /expectedAdjustmentId: readyAdjustmentId \|\| undefined/)
  assert.match(page, /expectedAdjustmentId: extra\.expectedAdjustmentId \?\? undefined/)
  assert.match(page, /readyAdjustmentId \? \[\] : publishInquiryGroups\.value/)
  assert.match(page, /:split-mode="splitAdjustmentTarget\.splitMode"/)
  assert.match(page, /:expected-split-mode-version="splitAdjustmentTarget\.expectedSplitModeVersion"/)
  assert.match(page, /splitMode: publishInquiryIsSteel\.value \? steelSplitMode\.value : ''/)
  assert.match(page, /expectedSplitModeVersion: publishInquiryIsSteel\.value \? splitDetailModeVersion\(publishSplitDetail\.value\) : null/)
  assert.match(page, /publishInquiryPopup\.value\?\.close\?\.\(\)[\s\S]*?setTimeout\(\(\) => \{[\s\S]*?splitAdjustmentTarget\.value/)
  assert.match(page, /function closeSplitAdjustment\(\)[\s\S]*?publishInquiryPopup\.value\?\.open\?\.\(\)/)
  assert.match(page, /function publishSplitDetailLookupValue\(/)
  assert.match(page, /function splitGroupsFromSplitWorkbenchDetail\(/)
  assert.match(page, /async function syncPublishSplitDetailFromErp\(/)
  assert.match(page, /await syncPublishSplitDetailFromErp\(todo, \{ preferRemote: true, force: true \}\)/)
  assert.match(component, /function submitDisabled\(\)/)
  assert.match(component, /return !props\.groups\.length/)
  assert.match(page, /\.split-group-head-row \{[\s\S]*?flex-wrap: nowrap/)
  assert.match(page, /function toggleTodoDetailGroup\(/)
  assert.match(page, /function todoDetailGroupExpanded\(/)
  assert.match(page, /class="detail-group-chevron"/)
  assert.match(page, /v-if="todoDetailGroupExpanded\(row, group, groupIndex\)"/)
  assert.match(page, /\.detail-group-chevron,[\s\S]*?flex: none/)
})

test('采购人员移动端先领取 ERP 采购申请再开放拆单处理', () => {
  const component = read('components/purchase-agent-split-workbench/purchase-agent-split-workbench.vue')
  const api = read('api/purchase/aiWorkbench.js')
  const page = read('pages/purchase/aiConversation/index.vue')

  assert.match(api, /async claimPurchaseRequest\(requestId, expectedVersion = 0\)/)
  assert.match(api, /import \{[^}]*API_CODE_SUCCESS[^}]*\} from '\.\.\/\.\.\/constants\/app'/)
  assert.match(api, /\/purchase\/workbench\/requests\/\$\{encodeURIComponent\(requestId\)\}\/claim/)
  assert.match(api, /expectedVersion: Number\(expectedVersion\) \|\| 0/)
  assert.match(page, /function todoClaimStatus\(todo = \{\}\)/)
  assert.match(page, /return \{ label: '待领单', tone: 'pending' \}/)
  assert.match(page, /\['split', 'pending_split', 'split_pending', 'pending_receive_site', 'split_grouped'\]/)
  assert.match(page, /label: todoClaimStatus\(todo\) === 'pending' \? '领取处理' : '拆单处理'/)
  assert.match(page, /const shouldLoadRemoteSplitDetail = canProcess && Boolean\(publishSplitDetailLookupValue\(todo\)\)/)
  assert.match(page, /async function claimPublishInquiryRequest\(\)[\s\S]*?claimPurchaseRequest\(requestId, todoClaimVersion\(todo\)\)[\s\S]*?closePublishInquiryPopup\(\)[\s\S]*?await loadTodoPage\(\)/)
  assert.match(page, /if \(!publishInquiryCanProcess\.value\) \{[\s\S]*?请先领取采购申请，领取成功后再维护临时分组/)
  assert.match(component, /v-if="pendingClaim && canClaim"/)
  assert.match(component, /\$emit\('claim'\)/)
  assert.match(component, /v-else-if="canProcess"/)
  assert.match(component, /:disabled="!canProcess"/)
  assert.match(component, /detail\.drawingSnapshot/)
  assert.match(component, /detail\.drawing_snapshot/)
  assert.match(component, /'previewUrl'/)
  assert.match(component, /'downloadUrl'/)
  assert.match(page, /'drawingSnapshot', 'drawing_snapshot'/)
  assert.match(page, /function drawingDownloadResponseHeader\(response = \{\}, headerName = ''\)/)
  assert.match(page, /contentType\.startsWith\('image\/'\)/)
  assert.match(page, /todoDetailDrawingIsImage\(detail, url, res\)/)
  assert.match(page, /function saveDownloadedDrawingInBrowser\(filePath = '', fileName = ''\)/)
  assert.match(page, /link\.download = firstText\(fileName, 'drawing-file'\)/)
  assert.match(page, /saveDownloadedDrawingInBrowser\(filePath, fileName\)/)
})

test('手机端报价详情同步网页端全部供应商询价状态', () => {
  const page = read('pages/purchase/aiConversation/index.vue')
  const component = read('components/purchase-agent-quote-status/purchase-agent-quote-status.vue')
  const api = read('api/purchase/aiWorkbench.js')

  assert.match(page, /'candidateSuppliers'/)
  assert.match(page, /'supplierQueue'/)
  assert.match(page, /'dispatches'/)
  assert.match(page, /const progressCandidates =/)
  assert.match(page, /statusLabel = hasQuote[\s\S]*?'已报价'[\s\S]*?'已询价'/)
  assert.match(page, /displayLines: lines\.length \? quoteDisplayLines/)
  assert.equal((page.match(/<purchase-agent-quote-status/g) || []).length, 2)
  assert.match(component, /供应商询价状态/)
  assert.match(component, /\{\{ quotedCount \}\}\/\{\{ candidates\.length \}\} 已完成/)
  assert.match(component, /优先级/)
  assert.match(component, /尚未返回逐项报价/)
  assert.match(component, /提交时间/)
  assert.match(component, /总报价/)
  assert.match(component, /报价口径/)
  assert.match(component, /candidate\.remark/)
  assert.match(component, /截单比价并下单/)
  assert.match(component, /提交价格审批/)
  assert.match(component, /approvalRequired/)
  assert.match(component, /primaryActionLabel/)
  assert.match(component, /emit\('compare', candidate\)/)
  assert.match(component, /quote-compare-trigger/)
  assert.equal((page.match(/@compare="openPriceApprovalPopup/g) || []).length, 2)
  assert.match(page, /openPriceApprovalPopup\(purchaseOrder, \$event\)/)
  assert.match(page, /openPriceApprovalPopup\(row, \$event, row\)/)
  assert.match(page, /actions\.push\(\{ value: 'submit_quotes', label: '比价' \}\)/)
  assert.match(page, /function todoHasQuotedCandidate\(todo = \{\}\)/)
  assert.match(page, /todoQuoteCandidates\(todo\)\.some\(\(candidate\) => candidate\.hasQuote\)/)
  assert.match(page, /function todoHasQuoteReplySummary\(todo = \{\}\)/)
  assert.match(page, /'quotedCount'/)
  assert.match(page, /'quoteReplySummary'/)
  assert.match(page, /function todoInQuoteCompareStage\(todo = \{\}\)/)
  assert.match(page, /'quote_collecting'/)
  assert.match(page, /'awaiting_backend_order'/)
  assert.match(page, /value\.includes\('待报价'\)/)
  assert.match(page, /return todoInQuoteCompareStage\(todo\) && \(todoHasQuotedCandidate\(todo\) \|\| todoHasQuoteReplySummary\(todo\)\)/)
  assert.match(page, /function workbenchActionValues\(todo = \{\}\)/)
  assert.match(page, /actions\.includes\('submit_price_approval'\)/)
  assert.match(page, /actions\.push\(\{ value: 'price_approval', label: '提交审批' \}\)/)
  assert.match(page, /:approval-required="todoNeedsPriceApprovalSubmission\(purchaseOrder\)"/)
  assert.match(page, /:approval-required="todoNeedsPriceApprovalSubmission\(row\)"/)
  assert.match(page, /if \(action === 'submit_quotes'\) \{\s*openPriceApprovalPopup\(todo\)/)
  assert.match(page, /多供应商价格对比/)
  assert.match(page, /buildLowestPriceApprovalFormLines/)
  assert.match(page, /priceApprovalApproverId/)
  assert.match(page, /approverId: numberValue\(priceApprovalApproverId\.value\)/)
  assert.match(page, /getQuoteApprovalPreview\(groupId\)/)
  assert.match(page, /quoteCandidatesFromApprovalPreview/)
  assert.match(page, /priceApprovalLineQuotes\(line\)/)
  assert.match(page, /purchaseAiWorkbenchApi\.getPurchaseOrder\(purchaseOrderId\)/)
  assert.match(page, /buildPriceApprovalFormLinesFromPreview\(priceApprovalPreview\.value, priceApprovalOrder\.value\)/)
  assert.match(page, /function firstPurchaseOrderId\(\.\.\.values\)/)
  assert.match(page, /\^\(price-approval\|order-compare\|supplier\|dispatch\):/)
  assert.doesNotMatch(page, /\^\(group\|price-approval\|order-compare\|supplier\|dispatch\):/)
  assert.match(page, /\^\[1-9\]\\d\*\$/)
  assert.match(page, /erp\[-_:\]\?purchase\[-_:\]\?order\|purchase\[-_:\]\?order\|erp\|order/)
  assert.match(page, /if \(match\) return text/)
  const todoPurchaseOrderIdStart = page.indexOf('function todoPurchaseOrderId')
  const todoPurchaseOrderIdEnd = page.indexOf('function todoRequestId', todoPurchaseOrderIdStart)
  assert.notEqual(todoPurchaseOrderIdStart, -1)
  assert.notEqual(todoPurchaseOrderIdEnd, -1)
  const todoPurchaseOrderIdSource = page.slice(todoPurchaseOrderIdStart, todoPurchaseOrderIdEnd)
  assert.match(todoPurchaseOrderIdSource, /return firstPurchaseOrderId/)
  assert.match(todoPurchaseOrderIdSource, /const splitGroupKey = todoGroupId\(todo\)/)
  assert.match(todoPurchaseOrderIdSource, /splitGroupKey \? `group:\$\{splitGroupKey\}` : ''/)
  assert.doesNotMatch(todoPurchaseOrderIdSource, /itemKey/)
  assert.doesNotMatch(todoPurchaseOrderIdSource, /todo\.id/)
  assert.match(page, /const priceApprovalSubmissionGroupId = computed\(\(\) => priceApprovalGroupIdForSubmission\(/)
  assert.match(page, /todoGroupId\(priceApprovalTarget\.value \|\| \{\}\)/)
  assert.match(page, /const priceApprovalSubmissionPurchaseOrderId = computed\(\(\) => priceApprovalExecutionItemKey\(/)
  assert.match(page, /function priceApprovalGroupExecutionKey\(todo = \{\}, owner = \{\}, preview = \{\}\)/)
  assert.match(page, /return \/\^group:\/i\.test\(groupId\) \? groupId : `group:\$\{groupId\}`/)
  assert.match(page, /function priceApprovalExplicitOrderKey\(source = \{\}\)/)
  assert.match(page, /function priceApprovalExecutionItemKey\(todo = \{\}, owner = \{\}, preview = \{\}\)/)
  assert.match(page, /function priceApprovalGroupIdForSubmission\(value\)/)
  assert.match(page, /numericIdFromItemKey\(groupId, 'group'\) \|\| groupId/)
  assert.match(page, /function priceApprovalPurchaseOrderIdForSubmission\(\)/)
  assert.match(page, /const groupKey = priceApprovalGroupExecutionKey\(todo, owner, preview\)/)
  assert.match(page, /if \(groupKey\) return groupKey/)
  assert.match(page, /priceApprovalSubmissionGroupId\.value &&[\s\S]*?priceApprovalSubmissionPurchaseOrderId\.value[\s\S]*?priceApprovalApproverId\.value/)
  const priceApprovalCanSubmitStart = page.indexOf('const priceApprovalCanSubmit = computed')
  const priceApprovalCanSubmitEnd = page.indexOf('const publishRefreshTaskId', priceApprovalCanSubmitStart)
  assert.notEqual(priceApprovalCanSubmitStart, -1)
  assert.notEqual(priceApprovalCanSubmitEnd, -1)
  const priceApprovalCanSubmitSource = page.slice(priceApprovalCanSubmitStart, priceApprovalCanSubmitEnd)
  assert.match(priceApprovalCanSubmitSource, /priceApprovalSubmissionGroupId\.value/)
  assert.match(priceApprovalCanSubmitSource, /priceApprovalSubmissionPurchaseOrderId\.value/)
  assert.match(priceApprovalCanSubmitSource, /priceApprovalOrder\.value/)
  assert.match(page, /const groupId = priceApprovalSubmissionGroupId\.value/)
  assert.match(page, /const purchaseOrderId = priceApprovalPurchaseOrderIdForSubmission\(\)/)
  assert.match(page, /let purchaseOrderId = priceApprovalExecutionItemKey\(todo, owner \|\| \{\}\)/)
  assert.match(page, /const previewPurchaseOrderId = priceApprovalExecutionItemKey\(todo, owner \|\| \{\}, priceApprovalPreview\.value\)/)
  assert.match(page, /缺少拆单组 ID，无法提交价格审批。/)
  assert.match(page, /缺少采购单 ID，无法提交价格审批。/)
  assert.match(page, /purchaseAiWorkbenchApi\.submitPriceApproval\(purchaseOrderId, payload\)/)
  assert.doesNotMatch(page, /purchaseAiWorkbenchApi\.submitGroupPriceApproval\(groupId, payload\)/)
  assert.match(page, /todoDetailDrawingCanPreview\(line\)/)
  assert.match(page, /todoDetailDrawingCanDownload\(line\)/)
  assert.match(page, /priceApprovalPreviewCanSubmit\(priceApprovalPreview\.value\)/)
  assert.match(page, /const payload = buildPriceApprovalPayload\(todo\)/)
  assert.doesNotMatch(page, /v-model="line\.unitPriceText"/)
  assert.doesNotMatch(page, /lines: priceApprovalFormLines\.value\.map/)
  assert.doesNotMatch(page, /supplierId: selectedCandidate\?\.supplierId \|\| todoSupplierId\(todo\)/)
  assert.match(api, /function caigouErrorMessage\(value\)/)
  assert.doesNotMatch(api, /new Error\(String\(message\)\)/)
  assert.match(api, /async getPurchaseOrder\(purchaseOrderId\)/)
  assert.match(api, /url: `\/api\/procurement\/purchase-orders\/\$\{encodeURIComponent\(purchaseOrderId\)\}`,[\s\S]*?activeRoleKey: 'purchase_user'/)
  assert.match(api, /quote-approval-preview/)
  assert.doesNotMatch(api, /async submitGroupPriceApproval\(groupId, payload = \{\}\)/)
  assert.doesNotMatch(api, /\/purchase\/decision\/\$\{encodeURIComponent\(groupId\)\}\/hardware-quote/)
  assert.match(api, /async submitPriceApproval\(purchaseOrderId, payload = \{\}\)/)
  assert.match(api, /\/api\/procurement\/purchase-orders\/\$\{encodeURIComponent\(purchaseOrderId\)\}\/price-approval/)
  assert.match(api, /url: `\/api\/procurement\/purchase-orders\/\$\{encodeURIComponent\(purchaseOrderId\)\}\/price-approval`,[\s\S]*?activeRoleKey: 'purchase_user'/)
  assert.match(api, /erpApiUrl\('\/purchase\/price-approval\/approvers'\)/)
  assert.doesNotMatch(api, /\/api\/procurement\/price-approval\/approvers/)
})

test('审批、AI 待办和会话适配器执行稳定业务契约', async () => {
  const source = read('api/purchase/managerAiConversationAdapter.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const approval = {
    taskId: 'task-1',
    processInstanceId: 'instance-1',
    businessKey: 'PR-1',
    status: 'pending',
    actions: ['approve', 'unknown']
  }

  assert.equal(adapter.canOpenApproval(approval), true)
  assert.deepEqual(adapter.approvalActions(approval), ['approve'])
  assert.equal(adapter.canOpenApproval({ ...approval, taskId: '' }), false)
  assert.equal(adapter.canOpenApproval({ ...approval, status: 'completed' }), false)
  const workflowApprovalWithoutActions = {
    taskId: 'task-2',
    instanceId: 'instance-2',
    businessNo: 'PR-2',
    sourceMode: 'workflow',
    status: 'pending'
  }
  assert.deepEqual(adapter.approvalActions(workflowApprovalWithoutActions), ['approve', 'reject'])
  assert.equal(adapter.canOpenApproval(workflowApprovalWithoutActions), true)
  assert.deepEqual(adapter.approvalActions({ ...workflowApprovalWithoutActions, actions: [] }), [])
  assert.equal(adapter.canOpenApproval({ ...workflowApprovalWithoutActions, actions: [] }), false)
  assert.deepEqual(adapter.approvalActions({
    ...workflowApprovalWithoutActions,
    interaction: {
      schema: [{
        name: 'action',
        options: [{ label: '通过', value: 'approve' }, { label: '驳回', value: 'reject' }]
      }]
    }
  }), ['approve', 'reject'])
  assert.equal(adapter.approvalRequiresVersion(workflowApprovalWithoutActions), false)
  assert.equal(adapter.approvalRequiresVersion({
    ...workflowApprovalWithoutActions,
    request: { designOrderType: 'purchase_manual_dispatch' }
  }), true)
  assert.throws(
    () => adapter.authoritativeApprovalRows({ source: 'erp_workflow', total: 1, rows: [] }),
    (error) => error.code === 'ERP_APPROVAL_CONTRACT_INVALID'
  )
  assert.deepEqual(
    adapter.authoritativeApprovalRows({ source: 'erp_workflow', total: 1, rows: [approval] }),
    [approval]
  )

  const aiTodo = {
    todoId: 'ai-1',
    todoType: 'supplier_quote_exception',
    title: '报价异常',
    status: 'pending',
    actionType: 'manual_confirm',
    source: 'agent',
    createdBy: 'agent',
    createdAt: '2026-07-16T08:00:00Z',
    updatedAt: '2026-07-16T08:01:00Z'
  }
  assert.deepEqual(adapter.authoritativeAiTodos({ items: [aiTodo] }), [aiTodo])
  assert.equal(adapter.aiTodoActionable(aiTodo), true)
  assert.equal(adapter.aiTodoActionable({ ...aiTodo, status: 'blocked' }), false)
  assert.equal(
    adapter.aiTodoActionable({ ...aiTodo, status: 'blocked', statusLabel: '待处理' }),
    false
  )
  assert.throws(
    () => adapter.authoritativeAiTodos({ items: [{ ...aiTodo, todoType: 'approval' }] }),
    (error) => error.code === 'AI_TODO_CONTRACT_INVALID'
  )
  assert.throws(
    () => adapter.authoritativeAiTodos({ items: [{ ...aiTodo, updatedAt: '' }] }),
    (error) => error.code === 'AI_TODO_CONTRACT_INVALID'
  )

  const managerSession = adapter.normalizeManagerSession({
    sessionId: 'session-1',
    roleContextKey: 'purchase_manager'
  })
  assert.equal(adapter.isPurchaseManagerSession(managerSession), true)
  assert.equal(
    adapter.isPurchaseManagerSession(adapter.normalizeManagerSession({
      sessionId: 'session-2',
      roleContextKey: 'purchase_user'
    })),
    false
  )
})

test('设计主管移动端同步网页品质分发待办事项', () => {
  const page = read('pages/design/managerAiConversation/index.vue')
  const api = read('api/design/managerAiConversation.js')

  assert.match(api, /async listPendingQualityDispatch\(limit = 50\)/)
  assert.match(api, /\/system\/repair\/quality\/pending\?limit=/)
  assert.match(page, /<text class="panel-title">品质分发待办<\/text>/)
  assert.match(page, /qualityDispatchRows/)
  assert.match(page, /const expandedQualityDispatchItems = ref\(\{\}\)/)
  assert.match(page, /@click="toggleQualityDispatchItem\(item\)"/)
  assert.match(page, /v-if="qualityDispatchItemExpanded\(item\)" class="quality-dispatch-detail"/)
  assert.match(page, /<text>模号\/零件<\/text>/)
  assert.match(page, /<text>上报方<\/text>/)
  assert.match(page, /designManagerAiConversationApi\.listPendingQualityDispatch\(50\)/)
  assert.match(page, /qualityDispatchRows\.value = qualityDispatchVisibleRows\(res\.data\)/)
  assert.match(page, /function qualityDispatchVisibleRows\(rows = \[\]\)/)
  assert.doesNotMatch(page, /qualityDispatchVisibleToDesignManager/)
  assert.doesNotMatch(page, /qualityDispatchResponsibleUserIds/)
  assert.match(page, /pending_parallel_processing/)
  assert.match(page, /Promise\.all\(\[loadQualityDispatchTodos\(\), loadErpRoleTodos\(\), loadApprovalInbox\(\)\]\)/)
  assert.match(page, /if \(todoLoadPromise\) return todoLoadPromise/)
  assert.match(page, /@click="loadErpRoleTodos"/)
  assert.match(page, /if \(currentMode\.value === 'todo'\) loadTodoPage\(\)/)
  assert.match(page, /function qualityDispatchTimeline\(item\)/)
  assert.match(page, /async function openQualityDispatchTodo\(item\)/)
})

test('设计主管待办将审批工具置于第一序列', () => {
  const page = read('pages/design/managerAiConversation/index.vue')
  const approvalIndex = page.indexOf('class="approval-panel approval-panel-primary"')
  const qualityIndex = page.indexOf('class="quality-dispatch-panel"')
  const erpIndex = page.indexOf('class="erp-panel"')
  const taskIndex = page.indexOf('class="task-panel"')

  assert.ok(approvalIndex >= 0)
  assert.ok(approvalIndex < qualityIndex)
  assert.ok(approvalIndex < erpIndex)
  assert.ok(approvalIndex < taskIndex)
})

test('设计主管审批使用正式 ERP 任务并通过独立弹框展示物料明细', () => {
  const page = read('pages/design/managerAiConversation/index.vue')
  const api = read('api/design/managerAiConversation.js')

  assert.doesNotMatch(api, /\/api\/erp-approvals\//)
  assert.match(api, /\/procurement\/approval\/bootstrap/)
  assert.match(api, /\/procurement\/approval\/detail/)
  assert.match(api, /\/procurement\/approval\/action/)
  assert.match(page, /designManagerAiConversationApi\.bootstrapApproval\(id\)/)
  assert.match(page, /designManagerAiConversationApi\.openApprovalDetail\(id, approvalDetailPayload\(resolvedRow\)\)/)
  assert.match(page, /designManagerAiConversationApi\.submitApprovalAction\(id,/)
  assert.doesNotMatch(page, /designManagerAiConversationApi\.listErpApprovals/)
  assert.doesNotMatch(page, /designManagerAiConversationApi\.getErpApprovalDetail/)
  assert.doesNotMatch(page, /designManagerAiConversationApi\.submitErpApprovalAction/)
  assert.match(page, /function approvalBusinessVersionFromSource\(row = \{\}\)/)
  assert.match(page, /findFirstDeep\(record\(row\), \['approvalVersion', 'approval_version'\], 6\)/)
  assert.match(page, /approvalBusinessVersionFromSource\(values\)/)
  assert.match(page, /submitApprovalAction\(id, \{\s+\.\.\.values,/)
  assert.doesNotMatch(page, /物料明细版本缺失/)
  assert.match(page, /\{ approvalVersion: businessVersion \}/)
  assert.match(page, /idempotencyKey: `design-manager-approval-/)
  assert.match(page, /const approvalRecordRows = computed/)
  assert.match(page, /const approvalMaterialSections = computed/)
  assert.match(page, /approvalMaterialPopup\.value\?\.open\('bottom'\)/)
  assert.doesNotMatch(page, /approvalLabels\.businessDetails/)
  assert.match(page, /v-for="\(recordRow, index\) in approvalRecordRows"/)
  assert.match(page, /const isDirectErpDetail = \['request', 'task', 'nodes', 'records', 'details', 'items', 'workflow', 'progress'\]/)
})

test('设计主管移动端同步网页新对话提示词和库存快捷入口', () => {
  const page = read('pages/design/managerAiConversation/index.vue')

  assert.match(page, /有什么我能帮你的吗？/)
  assert.match(page, /const designManagerPromptGroups = \[/)
  assert.match(page, /项目对话/)
  assert.match(page, /问一下青岛韩跃 M250238-P4 这单接不接/)
  assert.match(page, /订单 PO20260716007 货发了吗？/)
  assert.match(page, /订单 PO20260716007 的物流单号是多少？/)
  assert.match(page, /通用对话/)
  assert.match(page, /我要拆单/)
  assert.match(page, /说明一下待接单和催单中的区别/)
  assert.match(page, /采购状态查询/)
  assert.match(page, /查一下 M250238-P4 的钢料采购状态/)
  assert.match(page, /查看 M250238-P4 的采购订单到货进度/)
  assert.match(page, /青岛韩跃当前有哪些未完成订单？/)
  assert.match(page, /查看我负责的待接单采购订单/)
  assert.match(page, /哪些钢料订单交期临近？/)
  assert.match(page, /库存查询/)
  assert.match(page, /查看仓库列表/)
  assert.match(page, /查 M250238-P4 在哪些仓库，有多少库存/)
  assert.match(page, /查看物料库 M250238-P4 的零件明细/)
  assert.match(page, /查看半成品库 M250238-P4 的库存明细/)
  assert.match(page, /@click="sendSuggestedPrompt\(prompt\)"/)
  assert.match(page, /function sendSuggestedPrompt\(prompt\)/)
  assert.match(page, /sendSuggestedPrompt\('库存查询'\)/)
})

test('品质人员移动端同步网页品质待办和新对话提示词', () => {
  const page = read('pages/quality/aiConversation/index.vue')
  const api = read('api/quality/aiConversation.js')

  assert.match(api, /async listPendingQualityDispatch\(limit = 50\)/)
  assert.match(api, /\/system\/repair\/quality\/pending\?limit=/)
  assert.match(page, /<text class="panel-title">当前待办任务<\/text>/)
  assert.match(page, /没有需要处理的任务卡/)
  assert.match(page, /class="todo-empty"/)
  assert.match(page, /async function loadTodoPage\(\) \{\s*await loadRoleQueue\(\)[\s\S]*?ensureReconcileTaskDetail/)
  assert.match(page, /const qualityReconcileTasks = computed/)
  assert.match(page, /<text>对账待处理<\/text>/)
  assert.doesNotMatch(page, /<text class="panel-title">品质分发待办<\/text>/)
  assert.doesNotMatch(page, /qualityDispatchRows/)
  assert.doesNotMatch(page, /qualityAiConversationApi\.listPendingQualityDispatch\(50\)/)
  assert.doesNotMatch(page, /loadQualityDispatchTodos/)
  assert.doesNotMatch(page, /todo-summary-card/)
  assert.match(page, /const qualityPromptGroups = \[/)
  const promptGroups = page.match(/const qualityPromptGroups = \[[\s\S]*?\n\]/)?.[0] || ''
  assert.match(promptGroups, /项目对话/)
  assert.match(promptGroups, /通用对话/)
  assert.match(promptGroups, /采购状态查询/)
  assert.match(promptGroups, /问一下青岛韩跃 M250238-P4 这单接不接/)
  assert.match(promptGroups, /订单 PO20260716007 货发了吗？/)
  assert.match(promptGroups, /订单 PO20260716007 的物流单号是多少？/)
  assert.match(promptGroups, /我要拆单/)
  assert.match(promptGroups, /说明一下待接单和催单中的区别/)
  assert.match(promptGroups, /查一下 M250238-P4 的钢料采购状态/)
  assert.match(promptGroups, /查看 M250238-P4 的采购订单到货进度/)
  assert.match(promptGroups, /青岛韩跃当前有哪些未完成订单？/)
  assert.match(promptGroups, /查看我负责的待接单采购订单/)
  assert.match(promptGroups, /哪些钢料订单交期临近？/)
  assert.doesNotMatch(promptGroups, /质检待办/)
  assert.doesNotMatch(promptGroups, /质量异常/)
  assert.doesNotMatch(promptGroups, /库存查询/)
  assert.doesNotMatch(promptGroups, /查看品质分发待办/)
  assert.doesNotMatch(promptGroups, /查看仓库列表/)
  assert.match(page, /@click="sendPrompt\(prompt\)"/)
  assert.match(page, /async function sendPrompt\(prompt\)/)
})

test('设计主管移动端聊天态保留固定发送按钮', () => {
  const page = read('pages/design/managerAiConversation/index.vue')

  assert.match(page, /<view v-if="currentMode === 'chat' && messages\.length" class="input-bar">/)
  assert.match(page, /quick-action-row chat-quick-action-row/)
  assert.match(page, /legacy-chat-tools-row/)
  assert.match(page, /class="round-send-btn chat-round-send" :disabled="!canSend" @click="sendMessage"/)
  assert.match(page, /\.input-bar \{ position:fixed;[\s\S]*?border-radius:18rpx;[\s\S]*?background:#fff/)
  assert.match(page, /\.chat-quick-action-row \{ order:1; \}/)
  assert.match(page, /\.chat-input-row \{ order:2; \}/)
  assert.match(page, /\.legacy-chat-tools-row \{ order:3; width:100%;/)
  assert.match(page, /\.attach-btn\.compact \{ margin-left:auto;/)
  assert.match(page, /\.chat-round-send \{ flex:0 0 auto; margin-left:0; \}/)
  assert.match(page, /\.send-btn \{ display:none; \}/)
  assert.match(page, /\.chat-page \{ padding-bottom:calc\(360rpx \+ env\(safe-area-inset-bottom\)\)/)
  assert.match(page, /function formatTime\(value\) \{[\s\S]*?new Date\(text\)[\s\S]*?getHours\(\)[\s\S]*?getMinutes\(\)/)
})

test('采购人员与采购主管页面初始化前执行角色权限双校验', () => {
  const buyer = read('pages/purchase/aiConversation/index.vue')
  const manager = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(buyer, /authGuard\([\s\S]*?\['ai:procurementConversation:purchaseUser'\][\s\S]*?\['purchase_user'\]/)
  assert.match(manager, /authGuard\([\s\S]*?\['ai:procurementConversation:purchaseManager'\][\s\S]*?\['purchase_manager'\]/)
  assert.match(manager, /if \(!authorized\) return false/)
})
