import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const aiWorkbenchApi = readFileSync(resolve('api/purchase/aiWorkbench.js'), 'utf8')
const splitGroupApi = readFileSync(resolve('api/purchase/splitGroup.js'), 'utf8')

test('mobile split confirmation uses the H5 ERP proxy URL helper', () => {
  for (const source of [aiWorkbenchApi, splitGroupApi]) {
    assert.match(source, /import\s*\{[^}]*erpApiUrl[^}]*\}\s*from\s*['"]\.\.\/request['"]/)
    assert.match(
      source,
      /http\.post\(erpApiUrl\(['"]\/purchase\/workbench\/split\/confirm['"]\)/,
    )
    assert.doesNotMatch(
      source,
      /http\.post\(['"]\/purchase\/workbench\/split\/confirm['"]/,
    )
  }
})
