import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const chatSource = readFileSync(new URL('../agent/pages/chat/chat.vue', import.meta.url), 'utf8')
const messageSource = readFileSync(new URL('../agent/components/MessageItem.vue', import.meta.url), 'utf8')
const defectsSource = readFileSync(new URL('../agent/pages/defects/defects.vue', import.meta.url), 'utf8')
const apiSource = readFileSync(new URL('../agent/api/agentback.js', import.meta.url), 'utf8')
const chatApiSource = readFileSync(new URL('../agent/api/agent.js', import.meta.url), 'utf8')

test('fixed tabs keep deterministic report rendering while free text reaches the Agent', () => {
  assert.match(chatSource, /function sendFixedPrompt\(prompt, requestSource = 'chat_tab'/)
  assert.match(chatSource, /const fixedReportRequest = agentOptions\.fixedReport === true/)
  assert.match(chatSource, /fixedReportRequest && !agentOptions\.resumeTaskId/)
  assert.match(chatSource, /sendFixedPrompt\(prompt, 'chat_tab', id\)/)
  assert.match(chatSource, /const reply = await sendAgentMessage\(requestText, taskOptions\)/)
  assert.match(chatSource, /import \{ sendAgentMessage \} from '\.\.\/\.\.\/api\/agent'/)
  assert.match(chatApiSource, /export async function sendAgentMessage\(text, options = \{\}\)/)
  assert.match(chatApiSource, /sendBackendAgentMessage\(String\(text \|\| ''\)\.trim\(\), options\)/)
  assert.doesNotMatch(apiSource, /export async function sendAgentMessage\(/)
})

test('defect tabs retain the original page, table and confirmed write-off flow', () => {
  assert.match(chatSource, /\['defect_incoming', 'defect_processing', 'defect_write_off'\]\.includes\(id\)/)
  assert.match(chatSource, /\/agent\/pages\/defects\/defects\?kind=/)
  assert.match(defectsSource, /class="record record-head"><text>产线<\/text><text>种类<\/text><text>数量<\/text><text>销核<\/text>/)
  assert.match(defectsSource, /title: '销核不良品'/)
  assert.match(defectsSource, /title: '确认全部销核'/)
  assert.match(defectsSource, /await writeOffBackendDefect\(/)
})

test('complex Agent answers display the narrative together with existing report tables', () => {
  assert.match(messageSource, /!hasRichReport \|\| showNarrativeWithReport/)
  assert.match(messageSource, /goal\.analysis_required \|\| goal\.answer_mode === 'analysis'/)
  assert.match(messageSource, /understand: '正在理解问题'/)
  assert.match(messageSource, /tool: '正在查询业务数据'/)
  assert.match(messageSource, /compose: '正在生成分析结论'/)
  assert.match(apiSource, /thinking_enabled: options\.thinking == null \? null : !!options\.thinking/)
})
