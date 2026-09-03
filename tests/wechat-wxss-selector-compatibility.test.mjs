import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pages = [
  'pages/generalManager/aiConversation/index.vue',
  'pages/purchase/aiConversation/index.vue',
  'pages/purchase/managerAiConversation/index.vue',
]
const sharedComponents = [
  'components/ai/RoleAiWorkbenchHeader.vue',
]

test('wechat-facing AI pages do not emit unsupported WXSS selectors', () => {
  for (const relativePath of pages) {
    const source = readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /:deep\(|:global\(|::v-deep/, `${relativePath} contains a deep selector unsupported by WXSS`)
    assert.doesNotMatch(source, />\s*\*/, `${relativePath} contains a wildcard child selector unsupported by WXSS`)
    assert.doesNotMatch(source, /:not\(/, `${relativePath} contains a :not selector unsupported by WXSS`)
  }

  const purchasePage = readFileSync(new URL('../pages/purchase/aiConversation/index.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(purchasePage, /\.panel-head view:first-child/, 'purchase workbench header must not depend on :first-child')
  assert.doesNotMatch(purchasePage, /\.workbench-search input/, 'purchase workbench search must not use a tag selector')
  assert.doesNotMatch(purchasePage, /\.workbench-search-clear::after/, 'purchase workbench clear button must not use a pseudo-element')

  const managerPage = readFileSync(new URL('../pages/purchase/managerAiConversation/index.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(managerPage, /\.manager-workbench-search input/, 'manager workbench search must use an explicit input class')
  assert.doesNotMatch(managerPage, /\.manager-workbench-status-picker text:first-child/, 'manager workbench status must not depend on :first-child')
  assert.doesNotMatch(managerPage, /\.manager-workbench-category text:last-child/, 'manager workbench category count must not depend on :last-child')

  for (const relativePath of sharedComponents) {
    const source = readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8')
    const style = source.slice(source.lastIndexOf('<style'))
    assert.doesNotMatch(style, /::(?:after|before)/, `${relativePath} contains a pseudo-element unsupported by WXSS`)
    assert.doesNotMatch(style, /\s>\s/, `${relativePath} contains a child selector unsupported by WXSS`)
  }

  const progressCard = readFileSync(new URL('../pages/design/components/DesignUploadProgressCard.vue', import.meta.url), 'utf8')
  assert.match(progressCard, /class="progress-stage-label"/)
  assert.doesNotMatch(progressCard, /\.progress-stage\s+text/)

  const notificationBell = readFileSync(new URL('../components/agent-notification-bell/agent-notification-bell.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(notificationBell, /button\[disabled\]/)
  assert.match(notificationBell, /is-disabled/)

  const workbenchReminder = readFileSync(new URL('../components/workbench-reminder/workbench-reminder.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(workbenchReminder, /\.primary-action\[disabled\]/)
  assert.doesNotMatch(workbenchReminder, /\.detail-row\s+text:(?:first|last)-child/)
  assert.match(workbenchReminder, /class="detail-label"/)
  assert.match(workbenchReminder, /class="detail-value"/)
  assert.match(workbenchReminder, /uni\.getWindowInfo/)
  assert.match(workbenchReminder, /\.primary-action\.is-disabled/)
})
