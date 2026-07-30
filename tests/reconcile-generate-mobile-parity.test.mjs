import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync(new URL('../pages/reconcile/statement/index.vue', import.meta.url), 'utf8')
const api = fs.readFileSync(new URL('../api/reconcile/statement.js', import.meta.url), 'utf8')

test('mobile statement generation loads the same approval workflow as web', () => {
  assert.match(page, /purchase_reconcile_internal_approval/)
  assert.match(page, /reconcileStatementApi\.launchConfig\(RECONCILE_WORKFLOW_PROCESS_CODE\)/)
  assert.match(api, /\/workflow\/process\/\$\{encodeURIComponent\(processCode \|\| ''\)\}\/launchConfig/)
  assert.match(page, /QUALITY_CONFIRM[\s\S]*WAREHOUSE_CONFIRM/)
  assert.match(page, /并行确认后进入下一步/)
})

test('mobile statement generation requires every approver and submits overrides', () => {
  assert.match(page, /function validateApprovalOverrides\(\)/)
  assert.match(page, /请选择\$\{launchNodeName\(missingNode\)\}审批人/)
  assert.match(page, /approverOverrides:\s*buildApproverOverrides\(\)/)
  assert.match(page, /nodeCode:\s*launchNodeCode\(node\),\s*roleIds:\s*\[\],\s*userIds:/)
  assert.match(page, /预览并确认生成/)
  assert.match(page, /确认生成/)
})
