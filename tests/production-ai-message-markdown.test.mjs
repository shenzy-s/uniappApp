import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')

test('production AI replies render markdown links as clickable labels', () => {
  const messageTemplate = source.slice(source.indexOf('class="message-content"'), source.indexOf('class="mold-zip-progress-card"'))
  assert.match(messageTemplate, /messageContentBlocks\(message\.content\)/)
  assert.match(messageTemplate, /class="message-link" @click="handleMessageLink\(part\.href\)"/)
  assert.ok(source.includes("|\\[[^\\]]+\\]\\([^)]+\\)"), 'inline parser should recognize markdown links')
})

test('production AI API links resolve against the Agent endpoint and use authenticated download', () => {
  assert.match(source, /function resolveMessageLinkUrl\(href = ''\)/)
  assert.ok(source.includes("const base = String(CAIGOU_API_URL || '').replace(/\\/$/, '')"))
  assert.match(source, /'x-procurement-token': `Bearer \$\{token\}`/)
  assert.match(source, /uni\.openDocument\(\{[\s\S]*filePath: result\.tempFilePath/)
})
