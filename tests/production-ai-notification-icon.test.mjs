import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')

test('production AI conversation keeps every toast notification icon-free', () => {
  assert.match(page, /toast\.error = \(title, duration\) => toast\.showToast\(title, 'none', duration\)/)
  assert.doesNotMatch(page, /icon:\s*'success'/)
  assert.doesNotMatch(page, /icon:\s*'error'/)
  assert.doesNotMatch(page, /icon:\s*status === [^\n]*'success'/)
})
