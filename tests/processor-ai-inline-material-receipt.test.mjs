import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const pageSource = readFileSync(new URL('../pages/processor/aiConversation/index.vue', import.meta.url), 'utf8')
const dialogSource = readFileSync(new URL('../components/processor-material-receipt-dialog/processor-material-receipt-dialog.vue', import.meta.url), 'utf8')
const apiSource = readFileSync(new URL('../api/processor/processor.js', import.meta.url), 'utf8')

test('processor material-receipt todo opens an inline dialog instead of the ERP page', () => {
  assert.match(
    pageSource,
    /<processor-material-receipt-dialog[\s\S]*v-if="materialReceiptDialogVisible"[\s\S]*:todo="activeMaterialReceiptTodo"/
  )
  assert.match(
    pageSource,
    /if \(todo\.todoType === 'material_receipt_confirm'\) \{[\s\S]*materialReceiptDialogVisible\.value = true[\s\S]*return/
  )
  const todoHandler = pageSource.slice(
    pageSource.indexOf('async function openProcessorTodo'),
    pageSource.indexOf('async function handleQuoteHandled')
  )
  assert.doesNotMatch(
    todoHandler,
    /material_receipt_confirm:\s*'\/pages\/processor\/material-receipt\/index'/
  )
})

test('inline material-receipt dialog reuses the ERP shipment read and receipt APIs', () => {
  assert.match(dialogSource, /processorApi\.listMaterialShipments\(order\.id\)/)
  assert.match(dialogSource, /targetShipmentId\(todo = \{\}\)/)
  assert.match(dialogSource, /processorApi\.confirmMaterialReceipt\(currentShipment\.value\.id,\s*\{ lines: linePayload \}\)/)
  assert.match(apiSource, /\/entrust\/fulfillment\/material-shipment\/list/)
  assert.match(apiSource, /\/entrust\/fulfillment\/material-shipment\/\$\{shipmentId\}\/confirm-receipt/)
})

test('inline material-receipt dialog confirms the full shipment with actual quantities and receipt states', () => {
  assert.match(dialogSource, /本次将确认整张发货单的待收物料/)
  assert.match(dialogSource, /const selectedLines = computed\(\(\) => pendingLines\.value\)/)
  assert.match(dialogSource, /本次实收数量/)
  assert.match(dialogSource, /全部收到/)
  assert.match(dialogSource, /部分收货/)
  assert.match(dialogSource, /有异常/)
  assert.match(dialogSource, /problem_note:/)
  assert.match(dialogSource, /实收数量不能超过发货数量/)
  assert.match(pageSource, /@received="handleMaterialReceiptHandled"/)
})
