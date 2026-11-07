import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const chatSource = readFileSync(new URL('../agent/pages/chat/chat.vue', import.meta.url), 'utf8')
const pickerSource = readFileSync(new URL('../agent/components/LineCheckinPicker.vue', import.meta.url), 'utf8')
const apiSource = readFileSync(new URL('../agent/api/agentback.js', import.meta.url), 'utf8')

test('employee chat provides line switching through tabs and natural wording', () => {
  assert.match(chatSource, /attendance_switch_line/)
  assert.match(chatSource, /function parseDirectLineSwitchRequest/)
  assert.match(chatSource, /openLineCheckinPicker\('switch'\)/)
  assert.match(chatSource, /await confirmLineCheckin\(lineSwitchRequest\.lineCode\)/)
})

test('line switching calls the current-user endpoint and prevents selecting the current line', () => {
  assert.match(apiSource, /\/people\/self\/attendance\/switch-line/)
  assert.match(pickerSource, /mode === 'switch' && currentLine === line/)
})
