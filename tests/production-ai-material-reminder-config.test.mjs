import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../pages/production/api/production/plannerAiConversation.js', import.meta.url), 'utf8')

test('production AI opens approval scheduling without waiting for the material reminder request', () => {
  const dialog = page.slice(page.indexOf('async function openPreplanDialog'), page.indexOf('function closePreplanDialog'))
  assert.match(dialog, /await nextTick\(\)[\s\S]*?preplanDialog\.value\?\.open\?\.\(\)/)
  assert.match(dialog, /void loadPreplanMaterialReminderTime\(\)/)
  assert.doesNotMatch(dialog, /await loadPreplanMaterialReminderTime\(\)/)
  assert.ok(
    dialog.indexOf('preplanDialog.value?.open?.()') < dialog.indexOf('void loadPreplanMaterialReminderTime()'),
    'the popup must measure its mounted footer before starting the non-blocking reminder request'
  )
})

test('production AI subpackage exports material reminder configuration methods', () => {
  assert.match(api, /async getMaterialHandoffReminderConfig\(\)/)
  assert.match(api, /async updateMaterialHandoffReminderConfig\(reminderTime\)/)
})
