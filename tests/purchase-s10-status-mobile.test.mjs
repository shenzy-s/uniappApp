import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
}

const purchaseUserPage = read('pages/purchase/aiConversation/index.vue')
const purchaseManagerPage = read('pages/purchase/managerAiConversation/index.vue')
const s10Popup = read('components/ai/ProcurementS10StatusPopup.vue')

test('purchase mobile AI pages render S10 procurement status widgets as details', () => {
  for (const source of [purchaseUserPage, purchaseManagerPage]) {
    assert.match(source, /ProcurementS10StatusPopup/)
    assert.match(source, /<procurement-s10-status-popup ref="s10StatusPopup" \/>/)
    assert.match(source, /function isProcurementS10StatusWidget\(widget = \{\}\)/)
    assert.match(source, /procurement\.s10\.status/)
    assert.match(source, /isProcurementS10StatusWidget\(widget\)[\s\S]*?return '查看明细'/)
    assert.match(source, /if \(isProcurementS10StatusWidget\(widget\)\) \{[\s\S]*?s10StatusPopup\.value\?\.open\(widget\)/)
  }
})

test('S10 procurement status popup reads the backend widget contract', () => {
  assert.match(s10Popup, /selectedWidget\.value\.stats/)
  assert.match(s10Popup, /selectedWidget\.value\.sections/)
  assert.match(s10Popup, /采购进度明细/)
  assert.match(s10Popup, /拆单组/)
  assert.match(s10Popup, /采购订单/)
  assert.match(s10Popup, /风险/)
})
