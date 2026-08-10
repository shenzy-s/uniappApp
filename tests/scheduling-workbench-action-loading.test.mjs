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
  assert.match(page, /:disabled="isOrderActionDisabled\(item\.raw, action\.value\)"/)
  assert.match(page, /\{\{ action\.label \}\}/)
  assert.doesNotMatch(page, /isOrderActionLoading\(item\.raw, action\.value\) \? ['"][^'"]+['"] : action\.label/)
  assert.match(page, /function isOrderActionLoading\(record = \{\}, action = ''\) \{[\s\S]*?return actionLoading\.value\[getOrderActionReference\(record\)\] === action[\s\S]*?\}/)
  assert.match(page, /function isOrderActionDisabled\(record = \{\}, action = ''\) \{[\s\S]*?return isOrderRowActionBusy\(record\) \|\| !canOrderAction\(record, action\)[\s\S]*?\}/)
})

test('scheduling workbench order action always clears row loading state', () => {
  assert.match(page, /async function handleAction\(record, action\) \{[\s\S]*?if \(!reference \|\| isOrderRowActionBusy\(record\) \|\| !canOrderAction\(record, action\)\) return/)
  assert.match(page, /actionLoading\.value = \{ \.\.\.actionLoading\.value, \[reference\]: action \}[\s\S]*?try \{[\s\S]*?await schedulingWorkbenchApi\.orderAction\(\{ reference, action \}\)[\s\S]*?\} finally \{[\s\S]*?actionLoading\.value = \{ \.\.\.actionLoading\.value, \[reference\]: '' \}/)
})

test('scheduling workbench order action patches the current row instead of refreshing the list', () => {
  assert.match(page, /function applyOrderActionResult\(record = \{\}, action = '', data = \{\}\) \{[\s\S]*?const updated = patchOrderListRecord\(reference, buildOrderActionPatch\(record, action, data\)\)[\s\S]*?return updated[\s\S]*?\}/)
  assert.match(page, /function patchOrderListRecord\(reference = '', patch = \{\}\) \{[\s\S]*?orderList\.value = orderList\.value\.map\(\(item, index\) => \{[\s\S]*?return normalizeOrder\(updatedRaw, index\)[\s\S]*?\}/)
  assert.match(handleActionSource, /applyOrderActionResult\(record, action, res\.data \|\| \{\}\)/)
  assert.match(handleActionSource, /await loadOverview\(\)/)
  assert.doesNotMatch(handleActionSource, /refreshCurrentList\(/)
  assert.doesNotMatch(handleActionSource, /restorePagingScroll\(/)
})

test('scheduling workbench finish action unblocks the next operation start button locally', () => {
  assert.match(page, /function unblockNextOrderStartAfterFinish\(record = \{\}\) \{[\s\S]*?sameOutsourcePart\(raw, currentRaw\)[\s\S]*?sequence > currentSequence[\s\S]*?patchOrderListRecord\(getOrderActionReference\(next\), \{[\s\S]*?start_blocked: false,[\s\S]*?startBlocked: false,[\s\S]*?start_block_reason: '',[\s\S]*?predecessor_completed: true/)
  assert.match(page, /if \(action === 'finish'\) unblockNextOrderStartAfterFinish\(updated \|\| record\)/)
})
