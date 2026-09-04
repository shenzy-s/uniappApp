import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(
  new URL('../pages/scheduling/production/device-work-report/index.vue', import.meta.url),
  'utf8',
)

test('device work report exposes the web query, warning and summary contract', () => {
  assert.match(page, /v-model="reportDate" type="date"/)
  assert.match(page, /v-model="selectedResourceId" :localdata="resourceOptions"/)
  assert.match(page, /v-model="queryDate" type="date"/)
  assert.match(page, /querySelectedReport/)
  assert.doesNotMatch(page, /v-model="statusFilter"/)
  assert.doesNotMatch(page, /v-model="workerFilter"/)
  assert.match(page, /errorText/) 
  assert.match(page, /当前设备在所选日期没有采集数据/)
  assert.match(page, /completed_operation_quantity/)
  assert.match(page, /completed_operation_count/)
  assert.match(page, /completed_part_count/)
  assert.match(page, /runtime_hours/)
})

test('device work report renders all web detail sections on mobile', () => {
  assert.match(page, />班次负责人</)
  assert.match(page, /worker_warning_summary/)
  assert.match(page, />设备运行明细</)
  assert.match(page, /runtime_segments/)
  assert.match(page, />工序报工汇总</)
  assert.match(page, /operation_summaries/)
  assert.match(page, /coverage_segments/)
  assert.match(page, /expandedOperation/)
  assert.match(page, /openDashboardOrder\(row\)/)
  assert.match(page, /\/pages\/scheduling\/workbench\/index\?\$\{query\.join\('\&'\)\}/)
  assert.match(page, />当日报工明细</)
})

test('device work report maps backend report fields and report types', () => {
  assert.match(page, /row\.completed_qty \?\? row\.quantity_completed/)
  assert.match(page, /row\.operation_id \|\| row\.order_ref/)
  assert.match(page, /reportTypeText\(row\.report_type\)/)
  assert.match(page, /reportTypeClass\(row\.report_type\)/)
  assert.match(page, /reportTypeClass\(nestedReport\.report_type\)/)
  assert.match(page, /complete: '完工'/)
  assert.match(page, /quality: '质检'/)
  assert.match(page, /item\.has_telemetry === false/)
})

test('device work report preserves existing rows when resource loading fails', () => {
  assert.match(page, /if \(response\.code !== API_CODE_SUCCESS\) \{[\s\S]*errorText\.value = response\.msg[\s\S]*return/)
  assert.doesNotMatch(page, /async function reloadData\(\) \{[\s\S]*resources\.value = \[\]/)
})
