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
