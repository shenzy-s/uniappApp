import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('采购移动端待接单采购订单展示供应商接单队列', () => {
  const page = read('pages/purchase/aiConversation/index.vue')

  assert.match(page, /function isAcceptanceQueueWorkbenchRow\(row = \{\}\)/)
  assert.match(page, /workbenchRowTone\(row\) === 'accepting' \|\| hasPendingAcceptanceEvidence\(row\)/)
  assert.match(page, /function isSupplierAcceptanceResponseText\(value = ''\)/)
  assert.match(page, /function hasSupplierAcceptanceStatusEvidence\(row = \{\}, matcher = isSupplierAcceptanceResponseText\)/)
  assert.match(page, /'supplier_order_accepted'/)
  assert.match(page, /'supplier_order_followup_active'/)
  assert.match(page, /已接单\|接单成功\|确认接单\|跟单中\|接单/)
  assert.match(page, /function hasPendingAcceptanceEvidence\(row = \{\}\)/)
  assert.match(page, /function todoAcceptanceQueueCandidates\(todo = \{\}\)/)
  assert.match(page, /function todoAcceptanceQueueProgress\(todo = \{\}\)/)
  assert.match(page, /function acceptanceQueueStatus\(candidate = \{\}\)/)
  assert.match(page, /function acceptanceQueueAmountValue\(candidate = \{\}\)/)
  assert.match(page, /function acceptanceQueueTimeLabel\(candidate = \{\}, tone = 'pending'\)/)
  assert.match(page, /function acceptanceQueueDeliveryLabel\(candidate = \{\}\)/)
  assert.match(page, /const authoritativeOrder = cachedAuthoritativePurchaseOrder\(source\)/)
  assert.match(page, /authoritativeOrder \? todoQuoteCandidateSources\(authoritativeOrder\) : \[\]/)
  assert.match(page, /candidate\.supplierName/)
  assert.match(page, /candidate\.amountLabel/)
  assert.match(page, /candidate\.deliveryLabel/)
  assert.match(page, /status\.tone === 'accepting'[\s\S]{0,220}workbenchProgressLabel\(completed, total \|\| workbenchDetailCount\(row\), status\.tone\)/)
  assert.match(page, /if \(!isAcceptanceQueueWorkbenchRow\(todo\)\) \{[\s\S]{0,140}actions\.push\(\{ value: 'detail'/)
  assert.doesNotMatch(page, /label: isAcceptanceQueueWorkbenchRow\(todo\) \? '接单状态'/)
  assert.doesNotMatch(page, /接单状态/)
  assert.match(page, /class="purchase-acceptance-queue"/)
  assert.match(page, /供应商接单队列/)
  assert.match(page, /todoAcceptanceQueueCandidates\(purchaseOrder\)/)
  assert.match(page, /todoAcceptanceQueueProgress\(purchaseOrder\)/)
  assert.match(page, /todoAcceptanceQueueCandidates\(row\)/)
  assert.match(page, /todoAcceptanceQueueProgress\(row\)/)

  const detailPanelStart = page.indexOf('todoDetailExpanded(purchaseOrder)')
  const splitWorkbenchStart = page.indexOf('<purchase-agent-split-workbench', detailPanelStart)
  const purchaseOrderDetailPanel = page.slice(detailPanelStart, splitWorkbenchStart)
  assert.ok(
    purchaseOrderDetailPanel.indexOf('isAcceptanceQueueWorkbenchRow(purchaseOrder)') <
      purchaseOrderDetailPanel.indexOf('workbenchDetailRows(purchaseOrder).length'),
    '待接单采购订单必须先命中接单队列分支，不能先展示物料发货明细'
  )

  const rowDetailPanelStart = page.indexOf('todoDetailExpanded(row)')
  const rowSplitWorkbenchStart = page.indexOf('<purchase-agent-split-workbench', rowDetailPanelStart)
  const rowDetailPanel = page.slice(rowDetailPanelStart, rowSplitWorkbenchStart)
  assert.ok(
    rowDetailPanel.indexOf('isAcceptanceQueueWorkbenchRow(row)') <
      rowDetailPanel.indexOf('todoDetailGroups(row).length'),
    '待接单采购申请父级也必须先命中接单队列分支，不能展示采购明细'
  )
})
