import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pages = [
  'pages/generalManager/aiConversation/index.vue',
  'pages/purchase/aiConversation/index.vue',
  'pages/purchase/managerAiConversation/index.vue',
]

test('wechat-facing AI pages do not emit unsupported WXSS selectors', () => {
  for (const relativePath of pages) {
    const source = readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /:deep\(|:global\(|::v-deep/, `${relativePath} contains a deep selector unsupported by WXSS`)
    assert.doesNotMatch(source, />\s*\*/, `${relativePath} contains a wildcard child selector unsupported by WXSS`)
    assert.doesNotMatch(source, /:not\(/, `${relativePath} contains a :not selector unsupported by WXSS`)
  }
})
