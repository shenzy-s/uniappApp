import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../pages/production/api/production/plannerAiConversation.js', import.meta.url), 'utf8')

test('production AI loads the saved material reminder before opening approval scheduling', () => {
  assert.match(page, /async function openPreplanDialog\(section = \{\}\)/)
  assert.match(page, /if \(section\.variant === 'approval'\) \{[\s\S]*?await loadPreplanMaterialReminderTime\(\)[\s\S]*?preplanDialog\.value\?\.open\?\.\(\)/)
})

test('production AI subpackage exports material reminder configuration methods', () => {
  assert.match(api, /async getMaterialHandoffReminderConfig\(\)/)
  assert.match(api, /async updateMaterialHandoffReminderConfig\(reminderTime\)/)
})
