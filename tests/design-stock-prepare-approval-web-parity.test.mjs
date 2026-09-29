import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// 对齐网页端 agent/frontend DesignApprovalLaunchDrawer：备料不展示新模/改模选择，
// 业务类型显示「备料清单」，审批流程名取 ERP launchConfig，模具主管/总经理或签节点合并并补「结束」
function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
}

const helperSource = read('pages/design/utils/designApproval.js')
const helper = await import(`data:text/javascript;base64,${Buffer.from(helperSource).toString('base64')}`)
const pages = {
  设计员: read('pages/design/aiConversation/index.vue'),
  设计主管: read('pages/design/managerAiConversation/index.vue')
}

// sql/20260914_design_stock_prepare_workflow.sql：复用修改模节点，模具主管与总经理同为 node_order=3 的或签
const stockPrepareLaunchConfig = {
  data: {
    process: { processCode: 'design_stock_prepare_approval', processName: '设计备料审批' },
    nodes: [
      { nodeCode: 'START', nodeName: '开始', nodeType: 'start', nodeOrder: 1 },
      { nodeCode: 'PURCHASE_MANAGER_APPROVAL', nodeName: '采购主管审批', nodeType: 'approval', nodeOrder: 4 },
      { nodeCode: 'GENERAL_MANAGER_APPROVAL', nodeName: '总经理审批', nodeType: 'approval', nodeOrder: 3 },
      { nodeCode: 'MOLD_MANAGER_APPROVAL', nodeName: '模具主管审批', nodeType: 'approval', nodeOrder: 3 },
      { nodeCode: 'DESIGN_MANAGER_APPROVAL', nodeName: '设计主管审批', nodeType: 'approval', nodeOrder: 2 },
      { nodeCode: 'END', nodeName: '结束', nodeType: 'end', nodeOrder: 5 }
    ]
  }
}

test('备料审批节点按网页端合并模具主管/总经理并以结束收尾', () => {
  const nodes = helper.normalizeDesignApprovalNodes(stockPrepareLaunchConfig)
  const rendered = helper.designApprovalRenderNodes(nodes)
  assert.deepEqual(rendered.map((item) => item.name), ['设计主管审批', '模具主管/总经理审批', '采购主管审批', '结束'])
  assert.equal(rendered[1].groupedNodes.length, 2)
  assert.equal(rendered.at(-1).terminal, true)
  assert.equal(new Set(rendered.map((item) => item.key)).size, rendered.length, '渲染 key 不能重复')
  assert.deepEqual(helper.designApprovalRenderNodes([]), [])
})

test('新模流程没有或签节点时不合并，只追加结束', () => {
  const nodes = helper.normalizeDesignApprovalNodes({
    nodes: [
      { nodeCode: 'DESIGN_MANAGER_APPROVAL', nodeName: '设计主管审批', nodeType: 'approval', nodeOrder: 2 },
      { nodeCode: 'PURCHASE_MANAGER_APPROVAL', nodeName: '采购主管审批', nodeType: 'approval', nodeOrder: 3 }
    ]
  })
  assert.deepEqual(helper.designApprovalRenderNodes(nodes).map((item) => item.name), ['设计主管审批', '采购主管审批', '结束'])
})

test('审批流程名优先取 ERP 配置，缺失时回退网页端默认名', () => {
  assert.equal(helper.designApprovalProcessName(stockPrepareLaunchConfig, '兜底'), '设计备料审批')
  assert.equal(helper.designApprovalProcessName({ process: { process_name: '下划线流程' } }, '兜底'), '下划线流程')
  assert.equal(helper.designApprovalProcessName({ nodes: [] }, '设计备料审批'), '设计备料审批')
})

for (const [role, page] of Object.entries(pages)) {
  test(`${role}配置审批流时不展示新模/改模选择，业务类型取上传结果（备料为备料清单）`, () => {
    assert.doesNotMatch(page, /design-import-type-group|approval-type-group|designApprovalTypeOptions/)
    assert.match(page, /<text>\{\{ designImportApprovalSummaryLabel\(activeDesignImportInteraction\) \}\}<\/text><text>业务类型<\/text>/)
    assert.match(page, /function designImportApprovalSummaryLabel\(interaction\) \{ return designApprovalBusinessLabel\(activeDesignApprovalType\.value, isStockPrepareSheetType\(designImportSheetType\(interaction\)\)\) \}/)
    assert.match(page, /修模改模必须选择请购原因，并同步提交到采购申请。/)
    assert.doesNotMatch(page, /请确认新模、(?:返修|修模)或改模/)
  })

  test(`${role}审批流程区使用网页端的流程名与节点分组`, () => {
    assert.match(page, /const approvalRenderNodes = computed\(\(\) => designApprovalRenderNodes\(approvalNodes\.value\)\)/)
    assert.match(page, /const approvalProcessTitle = computed\(\(\) => designApprovalProcessName\(activeApprovalConfig\.value, designApprovalProcessCodeLabel\(/)
    assert.match(page, /<text>审批流程<\/text>\s*<text>\{\{ approvalProcessTitle \}\}<\/text>/)
    assert.match(page, /v-for="item in approvalRenderNodes" :key="item\.key"/)
    assert.doesNotMatch(page, /v-for="node in approvalNodes"/)
    assert.match(page, /return designApprovalErpType\(type\) === 'new_model' \? '设计新模审批' : '设计修改模审批'/)
  })
}

const moldManagerPage = read('pages/design/moldManagerAiConversation/index.vue')

test('模具主管配置审批流与网页端一致：固定业务类型、流程名取配置、节点合并', () => {
  assert.doesNotMatch(moldManagerPage, /design-import-type-group|designApprovalTypeOptions|changeDesignApprovalType/)
  assert.match(moldManagerPage, /<text>\{\{ designApprovalBusinessLabel\(activeDesignApprovalType\) \}\}<\/text><text>业务类型<\/text>/)
  assert.match(moldManagerPage, /const approvalProcessTitle = computed\(\(\) => designApprovalProcessName\(activeApprovalConfig\.value, designApprovalProcessCodeLabel\(activeDesignApprovalType\.value\)\)\)/)
  assert.match(moldManagerPage, /v-for="item in approvalRenderNodes" :key="item\.key"/)
  assert.match(moldManagerPage, /'设计新模审批' : '设计修改模审批'/)
})

// 网页端审批详情 ApprovalToolDrawer（设计主管、模具主管共用）没有「请购信息」区块
for (const [role, page] of [['设计主管', pages.设计主管], ['模具主管', moldManagerPage]]) {
  test(`${role}审批详情不再展示请购信息`, () => {
    assert.doesNotMatch(page, /请购信息/)
    assert.doesNotMatch(page, /approvalBusinessMeta/)
    assert.match(page, /<text class="popup-title">审批详情<\/text>/)
  })
}
