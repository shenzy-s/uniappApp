import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/scheduling/workbench/index.vue', import.meta.url), 'utf8')
const handleActionStart = page.indexOf('async function handleAction(record, action)')
const handleActionEnd = page.indexOf('function start()', handleActionStart)
const handleActionSource = handleActionStart >= 0 && handleActionEnd > handleActionStart
  ? page.slice(handleActionStart, handleActionEnd)
  : ''

test('scheduling workbench action buttons render native loading without replacing button text', () => {
  assert.match(page, /:loading="isOrderActionLoading\(item\.raw, action\.value\)"/)
  assert.match(page, /:disabled="shouldDisableOrderAction\(item\.raw, action\.value\)"/)
  assert.match(page, /\{\{ action\.label \}\}/)
  assert.doesNotMatch(page, /isOrderActionLoading\(item\.raw, action\.value\) \? ['"][^'"]+['"] : action\.label/)
  assert.match(page, /function isOrderActionLoading\(record = \{\}, action = ''\) \{[\s\S]*?return actionLoading\.value\[getOrderActionReference\(record\)\] === action[\s\S]*?\}/)
  assert.match(page, /function isOrderActionDisabled\(record = \{\}, action = ''\) \{[\s\S]*?return isOrderRowActionBusy\(record\) \|\| !canOrderAction\(record, action\)[\s\S]*?\}/)
})

test('scheduling workbench order action always clears row loading state', () => {
  assert.match(page, /async function handleAction\(record, action\) \{[\s\S]*?if \(isOrderRowActionBusy\(record\)\) return[\s\S]*?if \(!reference \|\| !canOrderAction\(record, action\)\) return/)
  assert.match(page, /actionLoading\.value = \{ \.\.\.actionLoading\.value, \[reference\]: action \}[\s\S]*?try \{[\s\S]*?await schedulingWorkbenchApi\.orderAction\(\{ reference, action \}\)[\s\S]*?\} finally \{[\s\S]*?actionLoading\.value = \{ \.\.\.actionLoading\.value, \[reference\]: '' \}/)
})

test('scheduling workbench order action patches the current row and refreshes the list', () => {
  assert.match(page, /function applyOrderActionResult\(record = \{\}, action = '', data = \{\}\) \{[\s\S]*?const updated = patchOrderListRecord\(reference, buildOrderActionPatch\(record, action, data\)\)[\s\S]*?return updated[\s\S]*?\}/)
  assert.match(page, /function patchOrderListRecord\(reference = '', patch = \{\}\) \{[\s\S]*?orderList\.value = orderList\.value\.map\(\(item, index\) => \{[\s\S]*?return normalizeOrder\(updatedRaw, index\)[\s\S]*?\}/)
  assert.match(handleActionSource, /applyOrderActionResult\(record, action, res\.data \|\| \{\}\)/)
  assert.match(handleActionSource, /await refreshCurrentList\(\)/)
  assert.doesNotMatch(handleActionSource, /restorePagingScroll\(/)
})

test('scheduling workbench finish action unblocks the next operation start button locally', () => {
  assert.match(page, /function unblockNextOrderStartAfterFinish\(record = \{\}\) \{[\s\S]*?sameOutsourcePart\(raw, currentRaw\)[\s\S]*?sequence > currentSequence[\s\S]*?patchOrderListRecord\(getOrderActionReference\(next\), \{[\s\S]*?start_blocked: false,[\s\S]*?startBlocked: false,[\s\S]*?start_block_reason: '',[\s\S]*?predecessor_completed: true/)
  assert.match(page, /if \(action === 'finish'\) unblockNextOrderStartAfterFinish\(updated \|\| record\)/)
})

test('scheduling workbench child status labels match the web workbench contract', () => {
  assert.match(page, /function statusText\(record\) \{[\s\S]*?readiness_incomplete: '未齐套',[\s\S]*?nc_not_ready: 'NC未齐套',[\s\S]*?pending_quality: '待质检',[\s\S]*?approved: '已排未开工',[\s\S]*?scheduled: '已排未开工',[\s\S]*?material_not_arrived: '未到料',[\s\S]*?material_not_picked: '未领料'/)
  assert.match(page, /outsource_failed: '委外触发失败'/)
  assert.match(page, /explicitLabel[\s\S]*status_text[\s\S]*return explicitLabel/)
  assert.match(page, /function statusClass\(record\) \{[\s\S]*?\['scheduled', 'approved', 'confirmed', 'running', 'started', 'in_progress'\]\.includes\(status\)\) return 'primary'/)
  assert.match(page, /readiness_incomplete[\s\S]*nc_not_ready[\s\S]*material_not_arrived/)
})

test('scheduling workbench shows the blocked-start reason when the disabled start button is tapped', () => {
  assert.match(page, /function startActionTip\(record = \{\}\) \{[\s\S]*?\['start_block_reason', 'startBlockReason'\][\s\S]*?请先进行 APS 排产[\s\S]*?previous_operation_name[\s\S]*?当前工序已委外，不能开始/)
  assert.match(page, /:disabled="shouldDisableOrderAction\(item\.raw, action\.value\)"/)
  assert.match(page, /action\.value === 'start' && startActionTip\(item\.raw\) \? 'disabled-with-tip' : ''/)
  assert.match(page, /function shouldDisableOrderAction\(record = \{\}, action = ''\) \{[\s\S]*?action !== 'start' \|\| isOrderRowActionBusy\(record\) \|\| !startActionTip\(record\)/)
  assert.match(page, /return \{[\s\S]*?shouldDisableOrderAction,[\s\S]*?startActionTip,[\s\S]*?refreshCurrentList,/)
  assert.match(handleActionSource, /if \(action === 'start'\) \{[\s\S]*?const tip = startActionTip\(record\)[\s\S]*?toast\.showToast\(tip\)[\s\S]*?return/)
})
