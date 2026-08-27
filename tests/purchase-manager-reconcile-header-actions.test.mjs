import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/purchase/managerAiConversation/index.vue', import.meta.url), 'utf8')

test('purchase manager reconcile header actions keep horizontal text without icons', () => {
  const actions = page.match(/<view class="reconcile-head-actions">[\s\S]*?<\/view>\s*<\/view>/)?.[0] || ''
  assert.match(actions, /@click="refreshReconcilePanel"><text>刷新<\/text><\/button>/)
  assert.doesNotMatch(actions, /reconcileExpanded|收起|展开/)
  assert.doesNotMatch(actions, /<uni-icons/)
  assert.match(page, /\.reconcile-head-actions\{flex:0 0 auto;/)
  assert.match(page, /\.reconcile-head-actions \.small-outline-btn\{flex:0 0 auto;white-space:nowrap\}/)
  assert.match(page, /reconcileDateFrom/)
  assert.match(page, /reconcileDateTo/)
  assert.match(page, /reconcile-date-range/)
})
