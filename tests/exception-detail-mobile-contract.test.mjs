import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const source = readFileSync(resolve(root, 'pages/exception/detail.vue'), 'utf8')

test('exception detail consumes Web detail facts across camel and snake case', () => {
  for (const field of [
    'issueTags',
    'counterpartyName',
    'repairOrderNo',
    'purchaseOrderId',
    'handlingResult',
    'impactAmount',
    'deductionAmount',
    'settlementImpactStatus',
    'settlementAmount'
  ]) {
    assert.match(source, new RegExp(field))
  }
  assert.match(source, /row\.handlingResult \?\? row\.handling_result/)
  assert.match(source, /row\.counterpartyName \?\? row\.counterparty_name/)
  assert.match(source, /row\.repairOrderNo \?\? row\.repair_order_no/)
})

test('exception detail renders server history, attachments, and quality navigation', () => {
  assert.match(source, /record\.history\.length/)
  assert.match(source, /item\.eventName \|\| item\.actionLabel/)
  assert.match(source, /parseAttachmentList/)
  assert.match(source, /JSON\.parse\(value\)/)
  assert.match(source, /uni\.downloadFile/)
  assert.match(source, /uni\.previewImage/)
  assert.match(source, /uni\.openDocument/)
  assert.match(source, /resolveRepairMobilePath/)
  assert.match(source, /REPAIR_ENTRY_TYPE\.QUALITY/)
})
