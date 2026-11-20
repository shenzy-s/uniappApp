import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('purchase manager reconciliation render helpers accept a null active task', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, /function roleTaskPayload\(task = \{\}\) \{\s*return record\(record\(task\)\.payload\)\s*\}/)
  assert.match(page, /function reconcileWorkflowTaskStateKey\(task = \{\}\) \{\s*const row = record\(task\)\s*if \(!Object\.keys\(row\)\.length\) return ''/)
  assert.match(page, /function reconcileWorkflowIsDispute\(task = \{\}\) \{\s*if \(!task \|\| typeof task !== 'object' \|\| Array\.isArray\(task\)\) return false/)
  assert.match(page, /function reconcileWorkflowSubmittingAction\(task = \{\}\) \{\s*if \(!reconcileWorkflowTaskStateKey\(task\)\) return ''/)
})

test('similar task payload helpers normalize null records before reading payload', () => {
  const sources = [
    read('pages/purchase/managerAiConversation/index.vue'),
    read('pages/processor/components/processor-order-dialog/processor-order-dialog.vue'),
    read('components/processor-material-receipt-dialog/processor-material-receipt-dialog.vue'),
    read('pages/processor/components/external-reconcile-task-panel/external-reconcile-task-panel.vue'),
    read('pages/design/managerAiConversation/index.vue'),
    read('pages/design/aiConversation/index.vue')
  ]

  for (const source of sources) {
    assert.match(source, /record\(record\([^)]+\)\.payload\)/)
  }
})

test('supplier and processor reconciliation panel accepts an empty active task', () => {
  const panel = read('pages/processor/components/external-reconcile-task-panel/external-reconcile-task-panel.vue')

  assert.match(panel, /function taskKey\(task = \{\}\) \{\s*const row = record\(task\)/)
  assert.match(panel, /function statementOf\(task = \{\}\) \{\s*const row = record\(task\)/)
  assert.match(panel, /function statementNo\(value = \{\}\) \{\s*const row = record\(value\)/)
})
