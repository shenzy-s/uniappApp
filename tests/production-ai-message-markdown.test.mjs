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

test('production result exposes preplan details but not formal detail sections', () => {
  const sectionsSource = source.slice(
    source.indexOf('function costSheetPreplanSections'),
    source.indexOf('function costSheetPreplanReceiptSection')
  )
  assert.match(source, /function costSheetPreplanDetailSection[\s\S]*title: '预排产明细'/)
  assert.match(sectionsSource, /if \(section\.variant === 'preplan'\) return generated\.length > 0/)
  assert.doesNotMatch(sectionsSource, /title: '正式排产'/)
  assert.match(sectionsSource, /title: '完整预排结果'/)
  assert.match(sectionsSource, /title: '批次审批与正式排程'/)
  assert.match(sectionsSource, /title: '跳过原因'/)
  assert.match(source, /costSheetPreplanDetailSection\(message\.costSheetPreplanResult\)/)
  assert.match(source, /function costSheetPreplanSecondarySections[\s\S]*section\.variant !== 'preplan'/)
})

test('production AI API links resolve against the Agent endpoint and use authenticated download', () => {
  assert.match(source, /function resolveMessageLinkUrl\(href = ''\)/)
  assert.ok(source.includes("const base = String(CAIGOU_API_URL || '').replace(/\\/$/, '')"))
  assert.match(source, /'x-procurement-token': `Bearer \$\{token\}`/)
  assert.match(source, /uni\.openDocument\(\{[\s\S]*filePath: result\.tempFilePath/)
})

test('production chat refreshes the active session when returning to the foreground', () => {
  assert.match(source, /currentMode\.value === 'chat' && sessionId\.value\)/)
  assert.match(source, /refreshCurrentSessionMessages\(0, \{ attempts: 5, delay: 700 \}\)/)
  assert.match(source, /const attempts = options\.attempts \|\| 5/)
  assert.match(source, /let chatMessageRefreshTimer = null/)
  assert.match(source, /function startChatMessagePolling\(targetSessionId = sessionId\.value\)/)
  assert.match(source, /currentMode\.value !== 'chat' \|\| sessionId\.value !== target/)
  assert.match(source, /const normalizedMessages = normalizeList\(state\.messages\)\.map\(normalizeMessage\)/)
  assert.match(source, /messageListSignature\(normalizedMessages\) !== messageListSignature\(messages\.value\)/)
  assert.match(source, /firstText\(item\.id, item\.messageId, item\.message_id\),/)
  assert.match(source, /onHide\(\(\) => \{[\s\S]*stopChatMessagePolling\(\)/)
  assert.match(source, /let chatMessageRefreshGeneration = 0/)
  assert.match(source, /currentMode\.value !== 'chat' \|\| sessionId\.value !== targetSessionId/)
  assert.match(source, /async function openTodo\(\) \{\s*stopChatMessagePolling\(\)/)
  assert.match(source, /async function openOrderCenter\(\) \{\s*stopChatMessagePolling\(\)/)
})

test('production chat preserves scroll position when background messages arrive above the bottom', () => {
  assert.match(source, /const contentAtBottom = ref\(true\)/)
  assert.match(source, /@scroll="handleContentScroll"/)
  assert.match(source, /applySessionState\(state, \{ scroll: contentAtBottom\.value \}\)/)
  assert.match(source, /function handleContentScroll\(event = \{\}\)/)
  assert.match(source, /contentAtBottom\.value = scrollHeight - clientHeight - top <= 80/)
})

test('production preplan result mirrors web receipt and resource suggestion summaries', () => {
  assert.match(source, /label: '工序占用'/)
  assert.match(source, /label: '影响工单'/)
  assert.match(source, /label: '产能建议'/)
  assert.match(source, /工序级预排结果回执/)
  assert.match(source, /costSheetPreplanReceiptMoldGroups/)
  assert.match(source, /受影响的模具工单/)
  assert.match(source, /togglePreplanReceipt/)
  assert.match(source, /转正式前资源建议/)
  assert.match(source, /preplanReceipt \|\| result\.preplan_receipt/)
  assert.match(source, /preFormalSuggestionResult \|\| result\.preformal_suggestion_result/)
})
