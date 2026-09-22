import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const aiWorkbenchApi = readFileSync(resolve('api/purchase/aiWorkbench.js'), 'utf8')
const splitGroupApi = readFileSync(resolve('api/purchase/splitGroup.js'), 'utf8')
const mobileSplitGroupApi = readFileSync(resolve('pages/purchase/api/purchase/splitGroup.js'), 'utf8')

function methodBlock(source, methodName) {
  const start = source.indexOf(`async ${methodName}`)
  assert.notEqual(start, -1)
  const next = source.indexOf('\n  async ', start + 1)
  return source.slice(start, next === -1 ? source.length : next)
}

test('mobile split confirmation uses the shared ERP backend directly', () => {
  for (const source of [methodBlock(aiWorkbenchApi, 'publishInquiry'), splitGroupApi]) {
    assert.match(
      source,
      /http\.post\(['"]\/purchase\/workbench\/split\/confirm['"]/,
    )
    assert.doesNotMatch(source, /erpApiUrl|\/erp-api/)
  }
})

test('mobile split workbench exposes the Web claim-before-process contract', () => {
  const page = readFileSync(resolve('pages/purchase/splitGroup/index.vue'), 'utf8')
  for (const source of [splitGroupApi, mobileSplitGroupApi]) {
    assert.match(source, /purchase\/workbench\/requests\/\$\{encodeURIComponent\(requestId\)\}\/claim/)
    assert.match(source, /expectedVersion: Number\(expectedVersion\) \|\| 0/)
  }
  assert.match(page, /canClaim: Boolean\(item\.canClaim \?\? item\.can_claim \?\? false\)/)
  assert.match(page, /v-if="item\.canClaim"[\s\S]*?领取任务/)
  assert.match(page, /v-if="item\.canProcess"[\s\S]*?拆单处理/)
  assert.match(page, /purchaseSplitGroupApi\.claim\(row\.requestId, row\.claimVersion\)/)
})
