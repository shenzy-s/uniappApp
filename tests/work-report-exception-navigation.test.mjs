import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const quickSource = readFileSync(resolve(root, 'pages/work-report/quick.vue'), 'utf8')
const exceptionSource = readFileSync(resolve(root, 'pages/scheduling/planning/exception/index.vue'), 'utf8')

test('work-report exception action passes the selected operation context', () => {
  const openAction = quickSource.match(/function openWorkException\(\) \{[\s\S]*?\n\}/)?.[0] || ''

  assert.match(openAction, /operation: form\.orderRef/)
  assert.match(openAction, /order: form\.workOrderNo/)
  assert.match(openAction, /part: form\.partCode/)
  assert.match(openAction, /device: form\.scheduledResource \|\| form\.resource/)
  assert.match(openAction, /\/pages\/scheduling\/planning\/exception\/index\?/) 
})

test('work-report exception mode requires login without scheduling management permission', () => {
  assert.match(exceptionSource, /const reportOnly = computed\(\(\) => Boolean\(reportContext\.value\?\.operation_reference\)\)/)
  assert.match(exceptionSource, /const REPORT_PERMISSIONS = \[\]/)
  assert.match(exceptionSource, /authGuard\(reportOnly\.value \? REPORT_PERMISSIONS : MANAGEMENT_PERMISSIONS\)/)
  assert.match(exceptionSource, /const MANAGEMENT_PERMISSIONS = \['scheduling:exception:list', 'scheduling:smart:list', 'scheduling:preplan:query'\]/)
})

test('work-report exception mode does not load the management list or expose management handling controls', () => {
  assert.match(exceptionSource, /<z-paging\s+v-if="!reportOnly"/)
  assert.match(exceptionSource, /function reloadList\(\) \{\s+if \(reportOnly\.value\) return/)
  assert.match(exceptionSource, /<view v-if="reportOnly" class="top-panel">/)
  assert.match(exceptionSource, /<view v-if="!reportOnly" class="handle-tabs">/)
})

test('successful work-report exception stays on the report flow instead of reloading management data', () => {
  const submitAction = exceptionSource.match(/async function submitException\(\) \{[\s\S]*?\n\}/)?.[0] || ''

  assert.match(submitAction, /if \(reportOnly\.value\) \{\s+reportSubmitted\.value = true\s+return/)
  assert.match(exceptionSource, /uni\.navigateBack\(\{ fail: \(\) => uni\.redirectTo\(\{ url: '\/pages\/work-report\/quick' \}\) \}\)/)
})
