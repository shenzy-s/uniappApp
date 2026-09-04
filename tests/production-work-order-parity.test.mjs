import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(
  new URL('../pages/production/workOrder/index.vue', import.meta.url),
  'utf8',
)
const dao = readFileSync(
  new URL('../../management-system/ruoyi-fastapi-backend/module_admin/dao/work_order_dao.py', import.meta.url),
  'utf8',
)
const workOrderApi = readFileSync(
  new URL('../pages/production/api/work/workOrder.js', import.meta.url),
  'utf8',
)

test('production work order mobile page exposes the web status and list actions', () => {
  assert.doesNotMatch(page, /summary-refresh/)
  assert.match(page, /\{ text: '已关闭', value: 4 \}/)
  assert.match(page, /执行详情/)
  assert.match(page, /电子工单/)
  assert.match(page, /发起整修/)
  assert.match(page, /重排申请/)
  assert.match(page, /删除/)
  assert.match(page, /selectedIds/)
  assert.match(page, /toggleSelection/)
  assert.match(page, /batchDelete/)
  assert.match(page, /batch-toolbar/)
})

test('production work order list accepts wrapped pagination responses and maps web fields', () => {
  assert.match(page, /function pageOf\(response\)/)
  assert.match(page, /function rowsOf\(response\)/)
  assert.match(page, /const serverRows = rowsOf\(response\)\.map\(normalizeOrder\)/)
  assert.match(page, /operationNo: row\.operationNo \?\? row\.operation_no/)
  assert.match(page, /sourceType: row\.sourceType \?\? row\.source_type/)
  assert.match(page, /designChangeImpactFlag: row\.designChangeImpactFlag \?\? row\.design_change_impact_flag/)
})

test('production work order backend searches the same business fields as the web keyword input', () => {
  assert.match(dao, /keyword_condition = \(/)
  assert.match(dao, /WorkOrder\.project_no\.ilike\(f'%\{keyword\}%'/)
  assert.match(dao, /WorkOrder\.mold_no\.ilike\(f'%\{keyword\}%'/)
  assert.match(dao, /WorkOrder\.part_no\.ilike\(f'%\{keyword\}%'/)
  assert.match(dao, /WorkOrder\.operation_name\.ilike\(f'%\{keyword\}%'/)
  assert.match(dao, /Mold\.mold_type\.ilike\(f'%\{query_object\.mold_type\}%'/)
})

test('execution detail mirrors the web execution sections and nested payload', () => {
  assert.match(page, /payload\.workOrder \|\| payload\.order/)
  assert.match(page, /nodeSummary: Array\.isArray\(payload\.nodeSummary\)/)
  assert.match(page, /materialActionSummary: payload\.materialActionSummary/)
  assert.match(page, /workReports: Array\.isArray\(payload\.workReports\)/)
  assert.match(page, /1\. 主流程节点/)
  assert.match(page, /2\. 辅助物料动作/)
  assert.match(page, /3\. 异常 \/ 整修 \/ 重排/)
  assert.match(page, /4\. 历史与追溯/)
  assert.match(page, /openExecutionAction\('reschedule'\)/)
  assert.match(page, /executionActionDisabled\(item\.key\)/)
  assert.match(page, /execution-quick-actions button\.disabled/)
  assert.match(workOrderApi, /async archive\(data\)/)
})

test('work order edit form follows the web editable field contract', () => {
  assert.match(page, /<text class="label">工艺名称<\/text><uni-easyinput v-model="form\.processName" disabled/)
  assert.match(page, /<text class="label">实际开始<\/text><uni-easyinput :model-value="dateText\(form\.actualStartTime\)" disabled/)
  assert.match(page, /v-model="form\.planHours" type="digit"/)
  assert.match(page, /v-model="form\.reserveHours" type="digit"/)
  assert.doesNotMatch(page, /<text class="label">状态<\/text>\s*\n\s*<uni-data-checkbox v-model="form\.status"/)
})

test('work order report opens the Web-compatible execution form', () => {
  assert.match(page, /<text class="popup-title">工单执行<\/text>/)
  assert.match(page, /v-model="reportForm\.reportType"/)
  assert.match(page, /执行类型/)
  assert.match(page, /workOrderReportApi\.create\(/)
  assert.match(page, /reportQuantityPlaceholder\(\)/)
})
