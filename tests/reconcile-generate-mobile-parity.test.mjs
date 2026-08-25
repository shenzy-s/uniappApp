import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync(new URL('../pages/reconcile/statement/index.vue', import.meta.url), 'utf8')
const api = fs.readFileSync(new URL('../api/reconcile/statement.js', import.meta.url), 'utf8')

test('mobile statement generation loads the same approval workflow as web', () => {
  assert.match(page, /purchase_reconcile_internal_approval/)
  assert.match(page, /reconcileStatementApi\.launchConfig\(RECONCILE_WORKFLOW_PROCESS_CODE\)/)
  assert.match(api, /\/workflow\/process\/\$\{encodeURIComponent\(processCode \|\| ''\)\}\/launchConfig/)
  assert.match(page, /approvalParallelLaunchNodes[\s\S]*?isReconcileParallelStartNode/)
  assert.match(page, /function isReconcileParallelStartNode[\s\S]*?nodeOrder/)
  assert.match(page, /并行确认后进入下一步/)
  assert.match(page, /<template v-if="approvalLaunchVisible">/)
  assert.match(page, /async function toggleLaunchApprovalFlow\(\)[\s\S]*?await loadApprovalLaunchConfig\(\)/)
  assert.match(page, /await Promise\.all\(\[loadLaunchBootstrap\(\), loadMoldOptions\(\)\]\)/)
  assert.doesNotMatch(page, /await Promise\.all\(\[loadApprovalLaunchConfig\(\)/)
})

test('mobile statement generation follows central workflow authority', () => {
  assert.match(page, /内部审批流程/)
  assert.match(page, /由 ERP 流程定义自动分配/)
  assert.doesNotMatch(page, /approvalOverrideForm|buildApproverOverrides|validateApprovalOverrides/)
  assert.doesNotMatch(page, /approverPreference|saveApproverPreference|approverOverrides/)
  assert.doesNotMatch(api, /\/reconcile\/statement\/approval-preference/)
  assert.match(page, /moldId: isMoldBatch \? Number\(candidateFilters\.moldId\) : null/)
  assert.match(page, /assemblyId: isMoldBatch && showCandidateAssemblyFields\.value \? Number\(candidateFilters\.assemblyId\) : null/)
  assert.doesNotMatch(page, /function buildGeneratePayload\(\)[\s\S]*?assemblyStatus:/)
  assert.match(page, /remark: generateForm\.remark \?\? null/)
  assert.match(page, /:disabled="previewLoading \|\| !selectedCandidateRows\.length"/)
  assert.match(page, /预览并确认生成/)
  assert.match(page, /确认生成/)
})
