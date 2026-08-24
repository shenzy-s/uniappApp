import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const aiWorkbenchApi = readFileSync(resolve('api/purchase/aiWorkbench.js'), 'utf8')
const splitGroupApi = readFileSync(resolve('api/purchase/splitGroup.js'), 'utf8')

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
