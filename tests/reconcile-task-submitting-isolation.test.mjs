import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8')

test('purchase manager reconciliation submit state is isolated by statement task', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, /const reconcileWorkflowSubmittingState = ref\(\{\}\)/)
  assert.match(page, /reconcileWorkflowSubmittingState\.value\[reconcileWorkflowTaskStateKey\(task\)\]/)
  assert.match(page, /reconcileWorkflowTaskSubmitting\(task\) \|\| reconcileWorkflowTaskLoading\(task\)/)
  assert.match(page, /reconcileWorkflowTaskSubmitting\(task, 'approve'\)/)
  assert.doesNotMatch(page, /Boolean\(reconcileWorkflowSubmitting\) \|\| reconcileWorkflowTaskLoading\(task\)/)
})

test('internal reconciliation roles do not disable sibling task cards while one task submits', () => {
  const rolePages = [
    ['pages/warehouse/aiConversation/index.vue', 'reconcileSubmittingState', 'reconcileTaskSubmitting(task)'],
    ['pages/quality/aiConversation/index.vue', 'reconcileSubmittingState', 'reconcileTaskSubmitting(task)'],
    ['pages/finance/aiConversation/index.vue', 'financeReconcileSubmittingState', 'financeReconcileTaskSubmitting(task)'],
    ['pages/generalManager/aiConversation/index.vue', 'generalManagerReconcileSubmittingState', 'generalManagerReconcileTaskBusy(task)']
  ]

  for (const [relativePath, stateName, taskGuard] of rolePages) {
    const page = read(relativePath)
    assert.match(page, new RegExp(`const ${stateName} = ref\\(\\{\\}\\)`), relativePath)
    assert.ok(page.includes(taskGuard), relativePath)
  }
})

test('supplier and processor external reconciliation actions isolate busy state by task', () => {
  const supplier = read('pages/supplier/residentAiConversation/index.vue')
  const processor = read('components/external-reconcile-task-panel/external-reconcile-task-panel.vue')

  assert.match(supplier, /const reconcileSubmittingState = ref\(\{\}\)/)
  assert.match(supplier, /supplierReconcileTaskBusy\(task\)/)
  assert.match(supplier, /setSupplierReconcileTaskSubmitting\(task, true\)/)
  assert.doesNotMatch(supplier, /activeReconcileLoading \|\| reconcileSubmitting/)

  assert.match(processor, /const submittingState = ref\(\{\}\)/)
  assert.match(processor, /taskBusy\(task\)/)
  assert.match(processor, /setTaskSubmitting\(task, true\)/)
  assert.doesNotMatch(processor, /detailLoading \|\| submitting \|\| draftCount\(task\)/)
})

test('task-keyed state changes only the clicked reconciliation card', () => {
  const state = {}
  const setSubmitting = (taskKey, action = '') => {
    if (action) state[taskKey] = action
    else delete state[taskKey]
  }
  const isSubmitting = (taskKey) => Boolean(state[taskKey])

  setSubmitting('PRS2026030001', 'approve')

  assert.equal(isSubmitting('PRS2026030001'), true)
  assert.equal(isSubmitting('PRS2026030002'), false)
  assert.equal(isSubmitting('PRS2026030003'), false)
})
