import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
}

const helperSource = read('pages/design/utils/designApproval.js')
const helper = await import(`data:text/javascript;base64,${Buffer.from(helperSource).toString('base64')}`)
const uploadPage = read('pages/design/upload/index.vue')
const designerPage = read('pages/design/aiConversation/index.vue')
const managerPage = read('pages/design/managerAiConversation/index.vue')
const orderPage = read('pages/design/order/index.vue')

test('design approval users match the Web nickname and metadata contract', () => {
  const node = {
    nodeCode: 'DESIGN_MANAGER_APPROVAL',
    nodeName: '设计主管审批',
    nodeType: 'approval',
    selectionMode: 'role_user_select',
    candidateUsers: [
      { userId: 7 },
      { userId: 8, userName: 'account8' }
    ],
    roles: [{
      roleName: '设计主管',
      candidateUsers: [
        { userId: 7, nickName: '张主管', deptName: '设计部', postNames: ['主管'] },
        { userId: 8, nickName: '李主管', deptName: '设计部', postNames: ['主管'] }
      ]
    }]
  }

  const candidates = helper.designApprovalNodeCandidates(node)
  assert.deepEqual(candidates.map((user) => user.label), ['张主管', '李主管'])
  assert.equal(candidates[0].roleName, '设计主管')
  assert.equal(helper.designApprovalUserMeta(candidates[0]), '设计部 / 主管 / 设计主管')
  assert.equal(helper.designApprovalNodeName({ nodeCode: 'GENERAL_MANAGER_APPROVAL', nodeType: 'approval' }), '总经理审批')
})

test('fixed approver ids resolve through candidate and resolved-assignee names', () => {
  const node = {
    node_type: 'approval',
    approver_user_ids: [11, 12],
    candidate_users: [{ user_id: 11, nick_name: '王经理' }],
    resolved_assignee_users: [{ user_id: 12, user_name: 'zhaozong', nick_name: '赵总' }]
  }

  assert.deepEqual(helper.designApprovalFixedUsers(node).map((user) => user.label), ['王经理', '赵总'])
  assert.equal(helper.designApprovalFixedUserText(node), '王经理、赵总')
  assert.equal(helper.normalizeDesignApprovalUser({ userId: 13 }).label, '姓名未返回')
})

test('approval config unwraps nested ERP responses and sorts approval nodes', () => {
  const response = {
    code: 200,
    data: {
      data: {
        process: { processName: '设计审批' },
        nodes: [
          { nodeCode: 'END', nodeType: 'end', nodeOrder: 3 },
          { nodeCode: 'GENERAL_MANAGER_APPROVAL', nodeType: 'approval', nodeOrder: 2 },
          { nodeCode: 'DESIGN_MANAGER_APPROVAL', nodeType: 'approval', nodeOrder: 1 }
        ]
      }
    }
  }
  const config = helper.normalizeDesignApprovalConfig(response)
  assert.equal(config.process.processName, '设计审批')
  assert.deepEqual(helper.normalizeDesignApprovalNodes(config).map(helper.designApprovalNodeCode), [
    'DESIGN_MANAGER_APPROVAL',
    'GENERAL_MANAGER_APPROVAL'
  ])
})

test('known design codes are Chinese and unknown machine codes are not exposed', () => {
  assert.equal(helper.designStatusLabel('pending_supplier_collaboration'), '待采购发起')
  assert.equal(helper.designStatusLabel('drawing_processing'), '图纸处理中')
  assert.equal(helper.designDrawingStatusLabel('has_drawing'), '有图')
  assert.equal(helper.designBusinessTypeLabel('repair_other'), '修模改模')
  assert.equal(helper.designStatusLabel('future_internal_state'), '未知状态')
  assert.equal(helper.designCodeLabel('future_internal_state'), '-')
  assert.equal(helper.designStatusLabel('等待设计主管审批'), '等待设计主管审批')
  assert.equal(helper.designStatusLabel('approve'), '通过')
  assert.equal(helper.designApprovalStatusLabel('approved'), '已通过')
  assert.equal(helper.designStatusLabel('approved'), '已下单 / 待供应商接单')
  assert.equal(helper.designCodeLabel('supplier_price'), '供应商价格')
})

test('all mobile design approval entry points use the shared Web-compatible adapter', () => {
  for (const page of [uploadPage, designerPage, managerPage]) {
    assert.match(page, /from '\.\.\/utils\/designApproval'/)
    assert.match(page, /designApprovalNodeCandidates/)
    assert.match(page, /normalizeDesignApprovalConfig/)
  }
  for (const page of [designerPage, managerPage]) {
    assert.match(page, /if \(!uploadSessionId && approvalConfigs\.value\[configKey\]\) return/)
    assert.match(page, /range-key="displayLabel"/)
    assert.match(page, /displayLabel: meta \? `\$\{user\.label\} · \$\{meta\}`/)
    assert.match(page, /approvalNodeAutoLabel\(node\)/)
  }
  assert.doesNotMatch(designerPage, /return map\[key\] \|\| key/)
  assert.match(orderPage, /orderStatusLabel\(item\.statusLabel\)/)
  assert.match(orderPage, /orderTypeLabel\(item\.typeLabel\)/)
  assert.match(orderPage, /orderSourceLabel\(item\.sourceLabel\)/)
  assert.match(managerPage, /workflowStatus\(row = \{\}\) \{ return designApprovalStatusLabel/)
  assert.match(uploadPage, /designCodeLabel\(rowValue\(item, 'final_price_source'/)
})
