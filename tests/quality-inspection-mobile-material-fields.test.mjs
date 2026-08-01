import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const mobilePage = readFileSync(
  new URL('../pages/quality/inspectionTask/index.vue', import.meta.url),
  'utf8'
)
test('mobile quality cards and detail show material code and material name separately', () => {
  assert.match(mobilePage, /class="task-material-list"/)
  assert.match(mobilePage, />物料编码<\/text>/)
  assert.match(mobilePage, /\{\{ displayText\(material\.materialNo\) \}\}/)
  assert.match(mobilePage, />物料名称<\/text>/)
  assert.match(mobilePage, /\{\{ displayText\(material\.materialName\) \}\}/)
  assert.match(mobilePage, /\{\{ displayText\(item\.materialNo\) \}\}/)
  assert.match(mobilePage, /\{\{ displayText\(item\.materialName\) \}\}/)
  assert.doesNotMatch(mobilePage, /displayText\(item\.materialName \|\| item\.materialNo/)
})

test('mobile quality list loads task details without changing the list API contract', () => {
  assert.match(mobilePage, /async function hydrateTaskDetails/)
  assert.match(mobilePage, /inspectionApi\.detail\(task\.id\)/)
  assert.match(mobilePage, /const hydratedPageRows = await Promise\.all\(pageRows\.map\(hydrateTaskDetails\)\)/)
})

test('mobile quality submission follows the web quantity validation contract', () => {
  assert.match(mobilePage, /payload\.result === 'qualified' && \(qualified !== inbound \|\| unqualified !== 0\)/)
  assert.match(mobilePage, /payload\.result === 'unqualified' && \(qualified !== 0 \|\| unqualified !== inbound\)/)
  assert.match(mobilePage, /payload\.result === 'unqualified' && totalQualified > 0/)
  assert.match(mobilePage, /inboundDetailId: row\.inboundDetailId/)
})
