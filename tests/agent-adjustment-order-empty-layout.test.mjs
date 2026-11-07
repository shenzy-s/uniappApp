import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const pageSource = readFileSync(
  new URL('../agent/pages/adjustment-order/adjustment-order.vue', import.meta.url),
  'utf8'
)

test('adjustment page uses a fixed mobile card layout without horizontal table scrolling', () => {
  assert.match(pageSource, /class="product-list"/)
  assert.match(pageSource, /class="saved-list"/)
  assert.doesNotMatch(pageSource, /<scroll-view[^>]*scroll-x/)
  assert.doesNotMatch(pageSource, /table-scroll|pending-table|saved-table/)
  assert.match(pageSource, /class="product-card"/)
  assert.match(pageSource, /class="saved-card"/)
})

test('adjustment page supports choosing a work date and locks historical adjustments', () => {
  assert.match(pageSource, /picker mode="date" :value="selectedDate" @change="onDateChange"/)
  assert.match(pageSource, /getBackendProductionAdjustmentOptions\(selectedLine\.value\.id, selectedDate\.value\)/)
  assert.match(pageSource, /v-if="locked && !loading" class="readonly-box"/)
  assert.match(pageSource, /row\.adjusted && !locked/)
  assert.match(pageSource, /v-if="!locked" class="card-actions"/)
  assert.match(pageSource, /function onDateChange\(event\)/)
})

test('unassigned production selects a registered product instead of accepting free text', () => {
  assert.match(pageSource, /getBackendProducts/)
  assert.match(pageSource, /<picker v-if="productOptions\.length" mode="selector"/)
  assert.match(pageSource, /function onProductOptionChange\(event\)/)
  assert.match(pageSource, /function confirmUnassignedProductCode\(\)/)
  assert.match(pageSource, /productOptions\.value\[selectedProductOptionIndex\.value\]/)
  assert.doesNotMatch(pageSource, /editable:\s*true/)
  assert.doesNotMatch(pageSource, /placeholderText:\s*['"]请输入产品编号/)
})
