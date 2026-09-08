import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const modelSource = readFileSync(new URL('../pages/purchase/utils/approvalHistoryDetail.js', import.meta.url), 'utf8')
const { historyInstanceId, historyStatus, normalizeHistoryDetail } = await import(`data:text/javascript;base64,${Buffer.from(modelSource).toString('base64')}`)
const component = readFileSync(new URL('../components/purchase-approval-history-detail/purchase-approval-history-detail.vue', import.meta.url), 'utf8')
const script = component.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '')
const progress = {
  instance: { id: 12, businessId: 80, businessType: 'design_order', businessNo: 'PR2026090701', title: '设计新模审批', initiatorName: '申请人', startTime: '2026-09-07T17:02:00', status: 'approved', payload: '{"moldNo":"M260144-P3"}' },
  nodes: [
    { nodeId: 1, nodeType: 'start', nodeName: '采购申请提交', status: 'approved' },
    { nodeId: 2, nodeCode: 'PURCHASE_MANAGER_APPROVAL', nodeName: '采购主管审批', status: 'approved' },
  ],
  records: [{ id: 22, nodeId: 2, nodeName: '采购主管审批', action: 'approve', approverName: '王群', comment: '同意采购', actionTime: '2026-09-08T08:32:18' }],
  pendingTasks: [{ id: 999, actions: ['approve'] }],
}

test('已处理记录仅使用流程实例编号，不能误用历史记录 ID', () => {
  assert.equal(historyInstanceId({ id: 10 }), '')
  assert.equal(historyInstanceId({ instanceId: 0 }), '')
  assert.equal(historyInstanceId({ instance_id: '12' }), '12')
  assert.equal(historyInstanceId({ instanceId: '12/records' }), '')
})

test('详情展示完整流程、参与人、处理时间与意见，并保持只读', () => {
  const detail = normalizeHistoryDetail(progress)
  assert.equal(detail.title, '设计新模审批')
  assert.equal(detail.label, '已通过')
  assert.equal(detail.nodes[0].people[0], '申请人')
  assert.equal(detail.nodes[1].people[0], '王群')
  assert.equal(detail.nodes[1].time, '2026-09-08 08:32:18')
  assert.equal(detail.nodes[1].comment, '同意采购')
  assert.equal(detail.nodes[1].purchaseNode, true)
  assert.equal(detail.records[0].label, '已通过')
  assert.equal(detail.canViewMaterials, true)
  assert.equal(detail.approvalDetail.payload.moldNo, 'M260144-P3')
  assert.equal(detail.approvalDetail.task, undefined)
  assert.equal(detail.approvalDetail.actions, undefined)
})

test('兼容空流程、蛇形字段、并行审批人、零金额明细和未知状态', () => {
  const detail = normalizeHistoryDetail({
    instance: { business_type: 'purchase_request', business_id: 3, status: 'pending' },
    business_data: { details: [{ quantity: 0, amount: 0 }] },
    nodes: [{ status: 'pending', pending_users: [{ nick_name: '甲' }, { user_name: '乙' }] }],
  })
  assert.deepEqual(detail.nodes[0].people, ['甲', '乙'])
  assert.equal(detail.approvalDetail.details[0].amount, 0)
  assert.equal(detail.records.length, 0)
  assert.equal(historyStatus('rejected').label, '已驳回')
  assert.equal(historyStatus('cancelled').label, '已撤回')
  assert.equal(historyStatus('new_state').label, '状态同步中')
  assert.deepEqual(normalizeHistoryDetail().nodes, [])
})

function harness(api = {}) {
  const emitted = []
  const factory = new Function('deps', `
    const { workflowTodoApi, purchaseApprovalApi, entrustInquiryApi, normalizeHistoryDetail, historyInstanceId } = deps;
    const ref = value => ({ value });
    const computed = getter => ({ get value() { return getter() } });
    const onBeforeUnmount = () => {};
    const defineExpose = () => {};
    const defineEmits = () => (...args) => deps.emitted.push(args);
    ${script}
    return { open, close, load, openMaterials, selected, detail, error, loading, materialError };
  `)
  return { emitted, ...factory({
    emitted, normalizeHistoryDetail, historyInstanceId,
    workflowTodoApi: { detail: async () => ({ code: 200, data: progress }) },
    purchaseApprovalApi: { requestDetail: async () => ({ code: 200, data: { details: [{ materialName: '钢材', quantity: 2 }] } }) },
    entrustInquiryApi: {}, ...api,
  }) }
}

test('已完成任务可读取详情，采购明细独立加载，无需有效待办 taskId', async () => {
  const view = harness()
  view.selected.value = { instanceId: 12, action: 'approve' }
  await view.load()
  assert.equal(view.detail.value.title, '设计新模审批')
  await view.openMaterials()
  assert.equal(view.emitted[0][0], 'materials')
  assert.equal(view.emitted[0][1].detail.details[0].materialName, '钢材')
})

test('缺少实例编号、网络失败均有明确错误，重试可恢复', async () => {
  let calls = 0
  const view = harness({ workflowTodoApi: { detail: async () => { if (++calls === 1) throw new Error('网络异常'); return { data: progress } } } })
  await view.load()
  assert.equal(calls, 0)
  assert.match(view.error.value, /缺少有效流程实例/)
  view.selected.value = { instanceId: 12 }
  await view.load()
  assert.equal(view.error.value, '网络异常')
  await view.load()
  assert.equal(view.error.value, '')
  assert.ok(view.detail.value)
})

test('快速切换记录或关闭弹层时，旧请求不能覆盖当前详情', async () => {
  let resolveOld
  const view = harness({ workflowTodoApi: { detail: id => id === '12' ? new Promise(resolve => { resolveOld = resolve }) : Promise.resolve({ data: { ...progress, instance: { ...progress.instance, id: 13, title: '新的审批' } } }) } })
  view.selected.value = { instanceId: 12 }
  const old = view.load()
  view.selected.value = { instanceId: 13 }
  await view.load()
  resolveOld({ data: progress })
  await old
  assert.equal(view.detail.value.title, '新的审批')
  view.selected.value = { instanceId: 12 }
  const closing = view.load()
  view.close()
  resolveOld({ data: progress })
  await closing
  assert.equal(view.detail.value, null)
})

test('采购明细读取失败保留流程，并允许重试', async () => {
  const view = harness({ purchaseApprovalApi: { requestDetail: async () => ({ code: 403, message: '无权查看采购明细' }) } })
  view.selected.value = { instanceId: 12 }
  await view.load()
  await view.openMaterials()
  assert.equal(view.materialError.value, '无权查看采购明细')
  assert.equal(view.detail.value.nodes.length, 2)
  assert.equal(view.emitted.length, 0)
})
