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
  assert.match(approval, /setPreplanDueTask\(preplanDueTaskId\(currentTask\) \? currentTask : null\)/)
})

test('planner approval restores unfinished durable tasks when its dialog is reopened', () => {
  const dialog = page.slice(page.indexOf('function preplanDueTaskStorageKey'), page.indexOf('function closePreplanDialog'))
  assert.match(page, /const PREPLAN_DUE_TASK_STORAGE_PREFIX = 'agent\.productionOutsourceApprovalTask\.v1'/)
  assert.match(dialog, /function readStoredPreplanDueTask/)
  assert.match(dialog, /uni\.setStorageSync\(storageKey/)
  assert.match(dialog, /const restoredTask = readStoredPreplanDueTask\(activePreplanSection\.value\)/)
  assert.match(dialog, /void resumePreplanDueTaskPolling\(restoredTask\)/)
})

test('planner approval opens both board categories by default', () => {
  const dialog = page.slice(page.indexOf('async function openPreplanDialog'), page.indexOf('function closePreplanDialog'))
  assert.match(dialog, /const approvalMoldGroups = section\.variant === 'approval'/)
  assert.match(dialog, /openedSkippedGroups\.value = approvalMoldGroups\.flatMap\(\(group\) => \[[\s\S]*?group\.key,[\s\S]*?group\.boardGroups\.map\(\(boardGroup\) => boardGroup\.key\)/)
  assert.match(dialog, /const approvalProjectGroups = section\.variant === 'approval'/)
  assert.match(dialog, /approvalProjectGroups\.map\(\(group\) => group\.key\)/)
})

test('planner approval recovery preserves task timing, blocks duplicate submissions, and closes on completion', () => {
  const dialog = page.slice(page.indexOf('async function openPreplanDialog'), page.indexOf('function closePreplanDialog'))
  const footer = page.slice(page.indexOf('<view v-if="activePreplanSection.variant === \'approval\'" class="preplan-approval-footer">'), page.indexOf('</uni-popup>', page.indexOf('preplan-approval-footer')))
  const recovery = page.slice(page.indexOf('async function resumePreplanDueTaskPolling'), page.indexOf('function toggleSkippedGroup'))
  assert.match(dialog, /setPreplanScheduleTrigger\(firstText\(restoredTask\.scheduledFor, restoredTask\.scheduled_for\), \{[\s\S]*allowPast: true/)
  assert.match(footer, /:disabled="!canSubmitPreplanDue \|\| preplanDueSubmitting \|\| preplanDueTaskRunning"/)
  assert.match(recovery, /if \(preplanDueSubmitting\.value \|\| preplanDueTaskRunning\.value\) return/)
  assert.match(recovery, /if \(completedTask\) await finishRestoredPreplanDueTask\(completedTask\)/)
  assert.match(recovery, /preplanDialog\.value\?\.close\?\.\(\)/)
  assert.match(recovery, /await refreshCurrentSessionMessages\(assistantCountBeforeRefresh, \{ attempts: 4, delay: 500 \}\)/)
})

test('planner approval task helpers tolerate the empty initial task state', () => {
  const helpers = page.slice(page.indexOf('function preplanDueTaskRecord'), page.indexOf('function preplanDueTaskHasRealProgress'))
  assert.match(helpers, /function preplanDueTaskRecord\(task\) \{\s*return record\(task\) \|\| \{\}/)
  assert.match(helpers, /function preplanDueTaskId\(task = \{\}\) \{\s*const source = preplanDueTaskRecord\(task\)/)
  assert.match(helpers, /function preplanDueTaskStatus\(task = \{\}\) \{\s*return uploadTaskStatus\(preplanDueTaskRecord\(task\)\)/)
  assert.match(helpers, /function preplanDueTaskStage\(task = \{\}\) \{\s*const source = preplanDueTaskRecord\(task\)/)
})

test('planner approval keeps the backend failure reason visible in its dialog', () => {
  const template = page.slice(page.indexOf('<view v-if="preplanDueOpen"'), page.indexOf('<view v-if="preplanAddOpen"'))
  const helpers = page.slice(page.indexOf('function preplanDueTaskFailureText'), page.indexOf('function preplanDueTaskNumber'))
  assert.match(template, /v-if="preplanDueTaskFailureText\(preplanDueTask\)" class="preplan-due-failure"/)
  assert.match(helpers, /readableErrorText\(source\.errorSummary\)[\s\S]*?readableErrorText\(source\.error_summary\)/)
  assert.match(helpers, /source\.failures \|\| source\.failureDetails \|\| source\.failure_details/)
  assert.match(helpers, /批次审批排程失败，请检查资源建议、交期和工艺配置后重试/)
})

test('planner approval progress matches the Web elapsed time and full task statistics', () => {
  const template = page.slice(page.indexOf('<view v-if="preplanDueTask"'), page.indexOf('<view v-if="preplanAddOpen"'))
  const progress = page.slice(page.indexOf('function preplanDueTaskElapsedText'), page.indexOf('function preplanDueReadCount'))
  assert.match(template, /耗时 \{\{ preplanDueTaskElapsedText\(preplanDueTask, preplanDueTaskClock\) \}\}/)
  assert.match(template, /正式工单排程处理 \{\{ preplanDueTaskFormalProgressValue\(preplanDueTask\) \}\}/)
  assert.match(template, /已排定 \{\{ preplanDueTaskScheduledProgressValue\(preplanDueTask\) \}\}/)
  assert.match(template, /未排定 \{\{ preplanDueTaskUnscheduledCount\(preplanDueTask\) \}\}/)
  assert.doesNotMatch(template, /转正式 \{\{/)
  assert.doesNotMatch(template, /未到料（开工门禁）/)
  assert.doesNotMatch(template, /部分排产/)
  assert.match(progress, /function preplanDueTaskElapsedText\(task = \{\}, now = Date\.now\(\)\)/)
  assert.match(progress, /function preplanDueTaskFormalProgressValue\(task = \{\}\)/)
  assert.match(progress, /function preplanDueTaskScheduledProgressValue\(task = \{\}\)/)
  assert.match(progress, /function preplanDueTaskUnscheduledCount\(task = \{\}\)/)
  assert.match(progress, /confirming_due: \[16, 28\]/)
  assert.match(progress, /converting: \[48, 64\]/)
  assert.match(progress, /const stageCount = stage === 'confirming_due'/)
  assert.match(progress, /scheduleProcessedCount/)
  assert.match(progress, /scheduledCount/)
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
  assert.match(dialog, /await nextTick\(\)[\s\S]*?preplanDialog\.value\?\.open\?\.\(\)/)
  assert.match(dialog, /preplanDialog\.value\?\.open\?\.\(\)/)
  assert.match(dialog, /void loadPreplanMaterialReminderTime\(\)/)
  assert.doesNotMatch(dialog, /await loadPreplanMaterialReminderTime\(\)/)
  assert.ok(
    dialog.indexOf('preplanDialog.value?.open?.()') < dialog.indexOf('void loadPreplanMaterialReminderTime()'),
    'dialog should open before the reminder request starts'
  )
})
