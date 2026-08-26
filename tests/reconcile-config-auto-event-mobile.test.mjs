import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/master/reconcilePrice/index.vue', import.meta.url), 'utf8')
const rootApi = readFileSync(new URL('../api/master/reconcilePrice.js', import.meta.url), 'utf8')
const packageApi = readFileSync(new URL('../pages/master/api/master/reconcilePrice.js', import.meta.url), 'utf8')

test('mobile reconcile config exposes the assembly auto-event detail and retry contract', () => {
  assert.equal(packageApi, rootApi)
  assert.match(rootApi, /getAutoReconcileEvent\(id\)[\s\S]*?auto-event\/\$\{encodeURIComponent\(id\)\}/)
  assert.match(rootApi, /retryAutoReconcileEvent\(id\)[\s\S]*?auto-event\/\$\{encodeURIComponent\(id\)\}\/retry/)
  assert.match(page, /autoEventId/)
  assert.match(page, /autoEventStatusText\(autoEvent\.status\)/)
  assert.match(page, /hasAnyRole\(\['purchase_manager', 'admin'\]\)/)
  assert.match(page, /api\.retryAutoReconcileEvent\(eventId\)/)
})
