import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const helper = await import(`data:text/javascript;base64,${Buffer.from(read('pages/design/utils/designApprovalPresentation.js')).toString('base64')}`)
const page = read('pages/design/managerAiConversation/index.vue')
const approval = await import(`data:text/javascript;base64,${Buffer.from(read('pages/design/utils/designApproval.js')).toString('base64')}`)
const slice = (start, end) => page.slice(page.indexOf(start), page.indexOf(end, page.indexOf(start)))
const firstText = (...values) => values.filter(value => value !== undefined && value !== null).map(String).find(value => value.trim()) || ''
const dependencies = {
  ...helper,
  designApprovalStatusLabel: approval.designApprovalStatusLabel,
  designStatusLabel: approval.designStatusLabel,
  firstText,
  displayValue: (value, fallback = '-') => firstText(value) || fallback,
  record: value => value && typeof value === 'object' && !Array.isArray(value) ? value : {},
  normalizeList: value => Array.isArray(value) ? value : [],
  formatDateTime: value => value,
  approvalMaterialSections: { value: [{}] },
  activeApprovalInteraction: { value: null },
  activeApprovalWidget: { value: null },
  sessionState: { value: {} },
  activeApprovalStateKey: () => 'design_order_transfer',
  approvalStateFromState: state => state.design_order_transfer || state.approvalState || state.approval_state || {},
  nonEmptyRecord: value => value && typeof value === 'object' && Object.keys(value).length ? value : null,
  payloadOf: row => row.payload || {},
  approvalRequestNo: row => row.requestNo || '',
  approvalNodeLabel: row => row.nodeName || '',
  approvalTitle: row => row.title || ''
}
const presentation = new Function(...Object.keys(dependencies), [
  slice('function zh(', 'function approvalMeta('),
  slice('function approvalDetailFromState(', 'function approvalRowsFromSection('),
  slice('function approvalRowsFromSection(', 'function approvalIdentity('),
  slice('function buildApprovalSummary(', 'function resetAuthoritativeApprovalPurchaseDetail('),
  slice('function extractApprovalDetailResponse(', 'function approvalActionResult('),
  'return { normalizeWorkflowRows, normalizeApprovalRecords, buildApprovalSummary, extractApprovalDetailResponse }'
].join('\n'))(...Object.values(dependencies))

test('page summary uses ERP instance fields even when the inbox has stale values', () => {
  const detail = { instance: { businessNo: 'DO-42', processName: '新模采购审批', currentNodeName: '设计主管审批', initiatorName: '设计员甲', startTime: '2026-09-07 10:00:00', status: 'pending' } }
  const rows = presentation.normalizeWorkflowRows(detail)
  const summary = presentation.buildApprovalSummary(detail, {}, rows, { requestNo: 'OLD-42', title: '旧标题' })
  assert.equal(summary.requestNo, 'DO-42')
  assert.deepEqual(summary.meta.map(item => item.value), ['新模采购审批', '设计主管审批', '设计员甲', '2026-09-07 10:00:00'])
  assert.equal(summary.statusLabel, '审批中')
  assert.deepEqual(presentation.normalizeWorkflowRows({}), [])
  assert.equal(presentation.buildApprovalSummary({}).meta[2].value, '-')
})

test('approval business dates render without raw ISO suffixes', () => {
  const formatApprovalDate = new Function(
    'firstText', 'displayValue',
    [
      slice('function formatDateTime(', 'function approvalBusinessDateValue('),
      slice('function approvalBusinessDateValue(', 'function formatDialogDate('),
      'return approvalBusinessDateValue'
    ].join('\n')
  )(firstText, dependencies.displayValue)

  assert.equal(formatApprovalDate('2026-09-10T08:39:31.359248'), '2026-09-10 08:39')
  assert.equal(formatApprovalDate('2026-09-12T00:00:00', true), '2026-09-12')
})

test('approval inbox and detail identify hardware and steel material types', () => {
  const materialType = new Function(
    'record', 'payloadOf', 'detailItems', 'approvalPresentationValue', 'firstText',
    slice('function approvalMaterialKind(', 'function approvalKey(') + '\nreturn { approvalMaterialKind, approvalMaterialType }'
  )(
    dependencies.record,
    dependencies.payloadOf,
    detail => Array.isArray(detail?.items) ? detail.items : [],
    (detail, ...keys) => keys.map(key => detail?.[key] ?? detail?.businessData?.[key]).find(value => String(value ?? '').trim()) || '',
    firstText
  )

  assert.equal(materialType.approvalMaterialType({ sheetType: 'hardware' }), '五金')
  assert.equal(materialType.approvalMaterialType({ businessType: 'design_order' }), '')
  assert.equal(materialType.approvalMaterialKind({ businessType: 'design_order' }, { businessData: { materialCategory: 'steel_plate' } }), 'steel')
  assert.match(page, /approvalMaterialType\(row\)/)
  assert.match(page, /hydrateApprovalInboxMaterialTypes\(id, inbox\.rows\)/)
  assert.match(page, /label: '物料类型'/)
})

test('direct ERP instance and business-data responses reach the popup without a detail wrapper', () => {
  const response = { data: { instance: { processName: '新模审批', initiatorName: '设计员甲' }, businessData: { finalExpectedDate: '2026-09-15' }, ccTasks: [{ ccUserName: '采购员甲' }] } }
  const parsed = presentation.extractApprovalDetailResponse(response, { requestNo: 'fallback' })
  assert.deepEqual(parsed.detail, response.data)
  assert.equal(helper.approvalInstanceInfo(parsed.detail).processName, '新模审批')
  assert.equal(helper.approvalPresentationValue(parsed.detail, 'finalExpectedDate'), '2026-09-15')
  assert.deepEqual(helper.approvalCcNames(parsed.detail), ['采购员甲'])
})

test('history approval response unwraps approvalState.detail and reports business errors', () => {
  const detail = { request: { requestId: '42' }, instance: { id: 7, status: 'approved' }, records: [{ action: 'approve' }] }
  for (const key of ['approvalState', 'approval_state']) {
    const response = { data: { [key]: { status: 'detail_loaded', detail }, detailWidget: { title: '历史详情' }, interaction: null } }
    const parsed = presentation.extractApprovalDetailResponse(response)
    assert.deepEqual(parsed.detail, detail)
    assert.equal(parsed.widget.title, '历史详情')
    assert.equal(parsed.interaction, null)
  }
  assert.throws(() => presentation.extractApprovalDetailResponse({ data: { decision: 'design_manager_approval.detail_failed', assistant_message: '记录不存在' } }), /记录不存在/)
})

test('history routes use business and instance IDs without treating record IDs as pending task IDs', () => {
  const row = helper.buildApprovalHistoryDetailRow({ id: 901, taskId: 902, business_id: 42, instance_id: 7, business_no: 'DO-42', business_type: 'design_order', action: 'approve' })
  assert.deepEqual(row, { requestId: '42', businessId: '42', requestNo: 'DO-42', instanceId: '7', businessType: 'design_order', sourceMode: 'workflow', readOnly: true, historyMode: true, historyAction: 'approve', focusSection: 'approval_history', title: '', nodeName: '' })
  assert.equal(row.taskId, undefined)
  assert.equal(helper.buildApprovalHistoryDetailRow({ id: 901, instanceId: 7 }), null)
  assert.equal(helper.buildApprovalHistoryDetailRow(null), null)
  assert.equal(helper.buildApprovalHistoryDetailRow({ payload: { businessId: 42 } }).requestId, '42')
})

test('history detail entry and retry retain read-only behavior and skip the current inbox', async () => {
  const value = initial => ({ value: initial })
  const selected = helper.buildApprovalHistoryDetailRow({ businessId: 42, instanceId: 7, businessType: 'design_order' })
  const detail = { requestId: '42', instance: { id: 7, status: 'approved' } }
  const readonly = value(false)
  const activeDetail = value(null)
  let requestedRow
  const deps = {
    ...dependencies,
    approvalReadOnly: readonly,
    resolveCurrentApprovalRow: () => { throw new Error('History must not resolve a pending task') },
    isAttachedOrderCostingTask: () => false,
    approvalIdentity: row => ({ requestId: row.requestId, requestNo: '' }),
    approvalTaskIdFromSource: () => '',
    activeApprovalDetail: activeDetail,
    activeApprovalSelected: value(null), activeApprovalWidget: value(null), activeApprovalInteraction: value(null),
    approvalComment: value(''), approvalExpectedDate: value(''), approvalDetailError: value(''),
    approvalPurchaseDetailRequired: value(false), approvalDetailLoading: value(false),
    approvalWidgetMaterialFallbackTrusted: value(false),
    isDesignManagerPurchaseApproval: () => false,
    resetAuthoritativeApprovalPurchaseDetail: () => {}, approvalPopup: value({ open: () => {} }),
    ensureResidentSession: async () => 'session-1',
    designManagerAiConversationApi: { openApprovalDetail: async (id, row) => { requestedRow = row; return { code: 200 } } },
    approvalDetailPayload: row => row,
    API_CODE_SUCCESS: 200, approvalLabels: { detailOpenFailed: 'failed' },
    extractApprovalDetailResponse: () => ({ detail, interaction: { action: 'approve' }, widget: {}, state: {} }),
    sameApprovalIdentity: () => true, syncApprovalFormValues: () => {},
    toast: { showErrorToast: message => { throw new Error(message) } }
  }
  const open = new Function(...Object.keys(deps), slice('async function openApprovalDetail(', 'async function submitApproval(') + '\nreturn openApprovalDetail')(...Object.values(deps))
  await open(selected, { readOnly: true })
  assert.equal(readonly.value, true)
  assert.equal(requestedRow.instanceId, '7')
  assert.equal(requestedRow.historyMode, true)
  assert.equal(deps.activeApprovalInteraction.value, null)
  assert.deepEqual(activeDetail.value.instance, detail.instance)
  assert.match(page, /@click="openApprovalHistoryDetail\(item\)"/)
  assert.match(page, /await openApprovalDetail\(row, \{ readOnly: true \}\)/)
  assert.match(page, /readOnly: approvalReadOnly.value/)
  assert.match(page, /<view v-else class="approval-detail-content">/)
  assert.match(page, /<view v-if="!approvalReadOnly && !approvalDetailLoading" class="approval-actions">/)
})

test('page timeline retains multiple people, completion time and parallel comments', () => {
  const detail = {
    instance: { initiatorName: '设计员甲', startTime: '2026-09-07 10:00:00' },
    nodes: [{
      nodeName: '主管会签', status: 'pending', approverUsers: [{ nickName: '主管甲' }, { nickName: '主管乙' }],
      started_at: '2026-09-07 10:10:00',
      parallel_nodes: [{ node_name: '设计主管审批', status: 'approved', action_user_name: '主管甲', completed_at: '2026-09-07 10:20:00', action_comment: '同意采购' }]
    }],
    records: [{ action: 'submit', approverName: '设计员甲' }, { action: 'approve', approverName: '主管甲' }]
  }
  const rows = presentation.normalizeWorkflowRows(detail)
  assert.equal(rows[0].people, '设计员甲')
  assert.equal(rows[0].assigneeStatus, '已提交')
  assert.deepEqual(rows[1].peopleList, ['主管甲', '主管乙'])
  assert.equal(rows[1].time, '2026-09-07 10:10:00')
  assert.equal(rows[1].parallelNodes[0].time, '2026-09-07 10:20:00')
  assert.equal(rows[1].parallelNodes[0].comment, '同意采购')
  assert.equal(presentation.normalizeApprovalRecords(detail).length, 1)
  const recordsWithSubmit = presentation.normalizeApprovalRecords(detail, { includeSubmit: true })
  assert.equal(recordsWithSubmit.length, 2)
  assert.equal(recordsWithSubmit[0].title, '发起')
  assert.equal(recordsWithSubmit[0].action, '已提交')
})

test('ERP workflow users retain nicknames, multiple assignees and completed actors', () => {
  const node = {
    status: 'pending',
    approver_users: [{ nick_name: '张主管', user_name: 'zhang' }, { assignee_name: '李主管' }],
    pending_users: [{ nick_name: '候选人' }]
  }
  assert.deepEqual(helper.approvalNodePeople(node), ['张主管', '李主管'])
  assert.deepEqual(helper.approvalNodePeople({ ...node, status: 'approved', action_user_name: '王主管' }), ['王主管'])
  assert.deepEqual(helper.approvalNodePeople({ pendingUsers: [{ userName: 'li' }, { userName: 'li' }] }), ['li'])
  assert.deepEqual(helper.approvalNodePeople({ approvers: [{ nickName: '张主管' }] }), ['张主管'])
  assert.deepEqual(helper.approvalNodePeople({ nodeType: 'end', status: 'completed' }), ['系统'])
  assert.deepEqual(helper.approvalNodePeople({}), [])
})

test('nested instance metadata, CC users and business fields match Web payloads', () => {
  const detail = {
    nodes: [],
    workflow: {
      instance: { process_name: '新模采购审批', initiator_name: '设计员甲', start_time: '2026-09-07 10:00:00' },
      nodes: [{ nodeName: '设计主管审批' }],
      cc_tasks: [{ cc_user_name: '采购员甲' }, { ccUserName: '采购员甲' }, { ccUserName: '采购员乙' }]
    },
    businessData: { design_expected_date: '2026-09-12', remark: '长备注\n第二行' }
  }
  assert.equal(helper.approvalInstanceInfo(detail).initiator_name, '设计员甲')
  assert.equal(helper.approvalPresentationValue(detail, 'processName', 'process_name'), '新模采购审批')
  assert.equal(helper.approvalPresentationValue(detail, 'designExpectedDate', 'design_expected_date'), '2026-09-12')
  assert.equal(helper.approvalPresentationValue(detail, 'remark'), '长备注\n第二行')
  assert.equal(helper.approvalPresentationList(detail, 'nodes').length, 1)
  assert.deepEqual(helper.approvalCcNames(detail), ['采购员甲', '采购员乙'])
  assert.deepEqual(helper.approvalCcNames(null), [])
})

test('approval status honors the instance and never mistakes one completed node for overall approval', () => {
  const rows = [{ tone: 'done' }, { tone: 'waiting' }]
  assert.equal(helper.approvalPresentationStatus({}, rows).statusLabel, '待审批')
  assert.equal(helper.approvalPresentationStatus({ instance: { status: 'pending' } }, rows).statusLabel, '审批中')
  assert.equal(helper.approvalPresentationStatus({ instance: { status: 'cancelled' } }, [{ tone: 'active' }]).statusLabel, '已撤销')
  assert.equal(helper.approvalPresentationStatus({}, [{ tone: 'done' }, { tone: 'reject' }]).statusLabel, '已驳回')
  assert.equal(helper.approvalPresentationStatus({ approval_status: 'approved' }).statusLabel, '已通过')
  assert.equal(helper.approvalPresentationStatus({}, []).statusTone, 'waiting')
})

test('loading authoritative purchase rows preserves approval nodes, records and current version', () => {
  const workflow = {
    instance: { status: 'pending' },
    nodes: [{ nodeName: '设计主管审批', status: 'pending', approverUsers: [{ nickName: '主管甲' }] }],
    records: [{ action: 'submit' }],
    ccTasks: [{ ccUserName: '采购甲' }]
  }
  const purchase = { nodes: [{ code: 'place_order', label: '下单', status: 'completed' }], items: [{ id: 12 }], approvalVersion: 'v12', expectedDate: '2026-09-12' }
  const merged = helper.mergeApprovalPurchasePresentation(workflow, purchase)
  assert.deepEqual(merged.nodes, workflow.nodes)
  assert.deepEqual(merged.records, workflow.records)
  assert.deepEqual(merged.ccTasks, workflow.ccTasks)
  assert.deepEqual(merged.items, purchase.items)
  assert.equal(merged.approvalVersion, 'v12')
  assert.equal(merged.expectedDate, '2026-09-12')
  assert.equal(helper.mergeApprovalPurchasePresentation({}, purchase).nodes, undefined)
  assert.deepEqual(purchase.nodes, [{ code: 'place_order', label: '下单', status: 'completed' }])
})

test('approval popup renders business data, parallel branches and CC independently of assignee availability', () => {
  assert.match(page, /v-for="person in node.peopleList"/)
  assert.match(page, /v-if="node.parallelNodes.length"/)
  assert.match(page, /v-if="approvalCopyNames.length"/)
  assert.match(page, /v-if="approvalBusinessMeta.length"/)
  assert.match(page, /<view v-if="node.materialButton" class="approval-node-material">/)
  assert.match(page, /mergeApprovalPurchasePresentation\(activeApprovalDetail.value, detail\)/)
  assert.match(page, /row.completedAt, row.completed_at/)
  assert.match(page, /instance.processName, instance.process_name/)
  assert.match(page, /\.approval-detail-grid text:last-child \{[^}]*white-space:pre-wrap/)
})
