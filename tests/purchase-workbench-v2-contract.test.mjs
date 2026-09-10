import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

async function loadModule(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
}

const contract = await loadModule('../utils/purchase/purchaseWorkbenchContract.js')
const state = await loadModule('../utils/purchase/purchaseWorkbenchState.js')
const { createPurchaseWorkbenchCache } = await loadModule('../utils/purchase/purchaseWorkbenchCache.js')

test('V2 summary normalizes named metrics and strips malformed projects', () => {
  const result = contract.normalizeSummaryResponse({
    summary: { moldProjectCount: '2', purchaseOrderCount: 8, riskCount: -1 },
    projects: [{ projectKey: 'mold:M1', statusSummary: { urgentNextAction: { code: 'manual_required', count: 2 } } }, {}],
    page: { pageNum: 1, pageSize: 20, total: 2, hasMore: true },
    version: 'v1'
  })
  assert.equal(result.summary.moldProjectCount, 2)
  assert.equal(result.summary.riskCount, 0)
  assert.equal(result.projects.length, 1)
  assert.equal(result.projects[0].statusSummary.urgentNextAction.count, 2)
})

test('resource request sequence ignores stale responses', () => {
  let resource = state.createNodeResource()
  resource = state.beginResourceRequest(resource)
  const firstId = resource.requestId
  resource = state.beginResourceRequest(resource)
  const secondId = resource.requestId
  resource = state.resolveResourceRequest(resource, firstId, { stale: true })
  assert.equal(resource.loaded, false)
  resource = state.resolveResourceRequest(resource, secondId, { current: true })
  assert.deepEqual(resource.data, { current: true })
})

test('project summary polling merges by stable project key without reordering', () => {
  const merged = state.mergeProjects(
    [{ projectKey: 'mold:A', value: 1 }, { projectKey: 'mold:B', value: 2 }],
    [{ projectKey: 'mold:B', value: 3 }, { projectKey: 'mold:C', value: 4 }],
    true
  )
  assert.deepEqual(merged.map((item) => item.projectKey), ['mold:A', 'mold:B', 'mold:C'])
  assert.equal(merged[1].value, 3)
})

test('detail cache enforces TTL, LRU size and releases large tabs', () => {
  const cache = createPurchaseWorkbenchCache({ maxEntries: 2, ttl: 1000 })
  cache.ensure('1', 0)
  cache.ensure('2', 0)
  cache.ensure('3', 0)
  assert.equal(cache.size(), 2)
  assert.equal(cache.get('1', 1), null)
  const active = cache.ensure('3', 2)
  cache.ensure('2', 2)
  active.details.loaded = true
  active.details.data = [{ id: 1 }]
  cache.releaseLargeData('2')
  assert.equal(active.details.loaded, false)
  assert.equal(cache.get('3', 50)?.orderId, '3')
  assert.equal(cache.get('3', 1201), null)
})
