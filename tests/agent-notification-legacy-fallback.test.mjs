import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
}

const bell = read('components/agent-notification-bell/agent-notification-bell.vue')
const rootApi = read('api/common/agentNotification.js')
const designApi = read('pages/design/api/common/agentNotification.js')
const purchaseApi = read('pages/purchase/api/common/agentNotification.js')
const designManagerPage = read('pages/design/managerAiConversation/index.vue')

test('role-notification bell skips legacy ERP notification polling when role notifications are wired', () => {
  assert.match(bell, /const usesRoleNotificationSource = computed/)
  assert.match(bell, /typeof props\.refreshRoleNotificationList === 'function'/)
  assert.match(bell, /if \(usesRoleNotificationSource\.value\) \{[\s\S]*?erpNotifications\.value = \[\][\s\S]*?return/)
})

test('legacy agent notification 404 is treated as an empty compatible result', () => {
  for (const source of [rootApi, designApi, purchaseApi]) {
    assert.match(source, /function isLegacyNotificationMissing\(error\)/)
    assert.match(source, /message\.includes\('\/api\/ai\/agent-notification'\)/)
    assert.match(source, /message\.includes\('Not Found'\)[\s\S]*message\.includes\('Request failed \(404\)'\)/)
    assert.match(source, /if \(isLegacyNotificationMissing\(error\)\) return success\(\[\]\)/)
  }
})

test('design manager drawing anomaly todos merge resident and ERP notifications', () => {
  const start = designManagerPage.indexOf('async function loadDrawingAnomalyTodos()')
  const end = designManagerPage.indexOf('async function markDrawingAnomalyRead', start)
  const loader = designManagerPage.slice(start, end)
  assert.notEqual(start, -1)
  assert.notEqual(end, -1)
  assert.match(loader, /ensureResidentSession\(\{ force: true \}\)/)
  assert.match(loader, /roleNotifications\.value/)
  assert.match(loader, /agentNotificationApi\.listUnread\(/)
  assert.match(loader, /const nextRows = normalizeDrawingAnomalyTodos\(roleRows, erpRows\)/)
  assert.match(loader, /if \(erpLoaded \|\| \(!drawingAnomalyLoaded\.value && nextRows\.length > 0\)\)/)
  assert.match(loader, /drawingAnomalyRows\.value = nextRows/)
  assert.match(loader, /erpResult\.code === API_CODE_SUCCESS/)
})
