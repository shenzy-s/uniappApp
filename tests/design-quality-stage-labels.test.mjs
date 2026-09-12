import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
}

const pages = [
  read('pages/design/aiConversation/index.vue'),
  read('pages/design/managerAiConversation/index.vue'),
  read('pages/quality/aiConversation/index.vue'),
]
const popup = read('pages/design/components/QualityDispatchActionPopup.vue')

const expectedLabels = [
  ['pending_procurement_review', '待采购发起'],
  ['pending_supplier_collaboration', '待采购发起'],
  ['pending_supplier_reply', '待供应商回复'],
  ['pending_buyer_confirmation', '待采购确认'],
  ['pending_supplier_ack', '待供应商确认'],
  ['pending_procurement_archive', '待采购归档'],
]

test('quality dispatch stages never expose internal supplier node codes', () => {
  for (const source of [...pages, popup]) {
    for (const [stage, label] of expectedLabels) {
      assert.match(source, new RegExp(`${stage}: '${label}'`))
    }
  }
})
