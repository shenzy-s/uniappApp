import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')

test('planner approval response prefers the structured receipt over a verbose backend message', () => {
  const receipt = page.slice(page.indexOf('function preplanDueApprovalCompleteMessage'), page.indexOf('async function waitPreplanDueTask'))
  assert.match(receipt, /function preplanDueApprovalCompleteMessage\(response = \{\}, task = \{\}\)/)
  assert.doesNotMatch(receipt, /if \(backendMessage\) return backendMessage/)
  assert.match(receipt, /委外交期确认完成：本次处理预排产 \$\{processedPreplanCount \|\| totalPreplanCount\}\/\$\{totalPreplanCount \|\| processedPreplanCount\} 个/)
  assert.match(receipt, /确认委外 \$\{confirmedCount\} 个[\s\S]*生成正式工单记录 \$\{generatedWorkOrderCount\} 条[\s\S]*APS 已排程 \$\{scheduledCount\} 张/)
  assert.match(receipt, /未到料但可生成正式工单 \$\{materialShortageCount\} 个，本次已生成，等待到料后可开工/)
  assert.match(receipt, /taskId \? `任务编号 \$\{taskId\}`/)
})

test('planner approval keeps polling the durable task instead of fabricating a client-side failure', () => {
  const approval = page.slice(page.indexOf('async function waitPreplanDueTask'), page.indexOf('function toggleSkippedGroup'))
  assert.match(approval, /const pollToken = \+\+preplanDuePollToken/)
  assert.match(approval, /for \(let attempt = 0; pollToken === preplanDuePollToken; attempt \+= 1\)/)
  assert.doesNotMatch(approval, /attempt < 90/)
  assert.match(approval, /agentSessionId: sessionId\.value \|\| undefined/)
  assert.match(approval, /preplanDueTask\.value = preplanDueTaskId\(currentTask\) \? currentTask : null/)
})

test('planner approval always persists its completion receipt with the server receipt id', () => {
  const approval = page.slice(page.indexOf('async function submitPreplanDueConfirmation'), page.indexOf('function toggleSkippedGroup'))
  const receipt = page.slice(page.indexOf('async function appendPreplanDueResultMessage'), page.indexOf('async function submitPreplanDueConfirmation'))
  assert.match(receipt, /id: `production-outsource-approval-receipt-\$\{taskId\}`/)
  assert.match(approval, /await appendPreplanDueResultMessage\(task\)/)
  assert.doesNotMatch(approval, /if \(!sessionId\.value\) await appendPreplanDueResultMessage\(task\)/)
  assert.match(approval, /await refreshCurrentSessionMessages\(assistantCountBeforeRefresh, \{ attempts: 4, delay: 500 \}\)/)
})

test('planner approval dialog opens before loading its auxiliary reminder setting', () => {
  const dialog = page.slice(page.indexOf('async function openPreplanDialog'), page.indexOf('function closePreplanDialog'))
  assert.match(dialog, /preplanDialog\.value\?\.open\?\.\(\)/)
  assert.match(dialog, /void loadPreplanMaterialReminderTime\(\)/)
  assert.doesNotMatch(dialog, /await loadPreplanMaterialReminderTime\(\)/)
  assert.ok(
    dialog.indexOf('preplanDialog.value?.open?.()') < dialog.indexOf('void loadPreplanMaterialReminderTime()'),
    'dialog should open before the reminder request starts'
  )
})
