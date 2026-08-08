import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pageSource = readFileSync(new URL('../pages/design/aiConversation/index.vue', import.meta.url), 'utf8')

test('design AI upload preview resolves authenticated drawing resources on every client', () => {
  assert.match(pageSource, /function designImportDrawingReference\(row = \{\}\)/)
  assert.match(pageSource, /data\.resourceId[\s\S]*?raw\.drawingResourceId[\s\S]*?raw\.drawing_resource_id/)
  assert.match(pageSource, /`\/purchase\/drawing\/resource\/\$\{encodeURIComponent\(resourceId\)\}\/preview`/)
  assert.match(pageSource, /designImportDrawingResourceId\(row\),[\s\S]*?designImportDrawingRequestPath\(row\)/)
  assert.match(pageSource, /data\.previewKind[\s\S]*?=== 'image'/)
  assert.match(pageSource, /await previewDrawingFile\(url, \{ isImageByUrl:/)
  assert.match(pageSource, /Authorization:\s*`Bearer \$\{token\}`/)
})
