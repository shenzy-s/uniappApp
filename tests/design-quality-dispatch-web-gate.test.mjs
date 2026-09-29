import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// 对齐网页端 agent/frontend QualityDispatchTodoPanel：
// 1) 非品质工作台只有常驻会话存在本角色 quality_dispatch/quality_exception 通知时才读取 ERP 分发单；
// 2) 读取后按工作台角色 + 上报人/责任人过滤（后端按 ERP 账号角色过滤，管理员账号会拿到全部分发单）。
function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
}

const helper = await import(`data:text/javascript;base64,${Buffer.from(read('pages/design/utils/qualityDispatch.js')).toString('base64')}`)
const pages = {
  设计员: { source: read('pages/design/aiConversation/index.vue'), refresh: 'refreshDesignUserRoleNotifications', state: 'roleNotificationState', role: "'design_user'" },
  设计主管: { source: read('pages/design/managerAiConversation/index.vue'), refresh: 'refreshManagerRoleNotifications', state: 'residentSessionState', role: 'managerRoleKey.value' }
}

const designUserNotice = { id: 'n1', topic: 'quality_dispatch', content: '品质分发单 QD-1 已下发至你（设计）', roleProfileKey: 'design_user', payload: { stage: 'pending_solution' } }

test('没有本角色品质通知时设计工作台不读取品质分发单', () => {
  assert.equal(helper.qualityDispatchPanelEnabled('design_user', {}), false)
  assert.equal(helper.qualityDispatchPanelEnabled('design_manager', { role_notifications: [designUserNotice] }), false, '发给设计员的通知不计入设计主管')
  assert.equal(helper.qualityDispatchPanelEnabled('design_user', { role_notifications: [{ ...designUserNotice, roleProfileKey: undefined }] }), false, '缺少 roleProfileKey 的通知网页端不计入')
  assert.equal(helper.qualityDispatchPanelEnabled('design_user', { role_notifications: [{ ...designUserNotice, topic: 'design_reject_followup' }] }), false)
  assert.equal(helper.qualityDispatchPanelEnabled('design_user', { role_notifications: [{ ...designUserNotice, content: '' }] }), false)
})

test('本角色品质通知（含已读）会打开品质分发读取，已清除的不计入', () => {
  assert.equal(helper.qualityDispatchPanelEnabled('design_user', { role_notifications: [designUserNotice] }), true)
  assert.equal(helper.qualityDispatchPanelEnabled('design_user', {
    role_notifications: [designUserNotice],
    roleNotificationViewerKey: 'erp:7:role:design_user',
    role_notification_read_by_actor: { 'erp:7:role:design_user': ['n1'] }
  }), true, '网页端已读通知仍计入')
  assert.equal(helper.qualityDispatchPanelEnabled('design_user', {
    role_notifications: [designUserNotice],
    roleNotificationViewerKey: 'erp:7:role:design_user',
    role_notification_dismissed_by_actor: { 'erp:7:role:design_user': ['n1'] }
  }), false)
  assert.equal(helper.qualityDispatchPanelEnabled('quality_user', {}), true, '品质工作台总是读取')
})

test('设计工作台只保留自己上报或自己负责的品质分发单', () => {
  const viewer = { viewerRoleKey: 'design_user', viewerUserId: '7' }
  const rows = [
    { repairOrderId: 1, stage: 'pending_quality_dispatch', reporterUserId: 99 },
    { repairOrderId: 2, stage: 'pending_quality_dispatch', reporterUserId: 7 },
    { repairOrderId: 3, stage: 'pending_solution', reporterUserId: 99, responsibleUserIds: [5, 7] },
    { repairOrderId: 4, stage: 'pending_solution', reporterUserId: 99, responsibleUserId: 5 },
    { repairOrderId: 5, stage: 'pending_reporter_confirm', reporterUserId: 99 },
    { repairOrderId: 6, stage: 'archive', reporterUserId: 7 },
    { repairOrderId: 7, stage: 'pending_supplier_collaboration', reporterUserId: 7 }
  ]
  assert.deepEqual(helper.qualityDispatchVisibleRowsForViewer(rows, viewer).map((row) => row.repairOrderId), [2, 3, 6])
  // 管理员账号在品质工作台可看全部可见节点
  assert.equal(helper.qualityDispatchVisibleRowsForViewer(rows, { viewerRoleKey: 'quality_user', viewerUserId: 7 }).length, 6)
})

test('同一异常的多张分发单按网页端只保留一张卡片', () => {
  const rows = [
    { repairOrderId: 11, exceptionId: 300, stage: 'pending_solution', responsibleUserId: 7 },
    { repairOrderId: 12, exceptionId: 300, stage: 'pending_solution', responsibleUserId: 7 },
    { repairOrderId: 13, stage: 'pending_solution', responsibleUserId: 7 }
  ]
  assert.deepEqual(helper.qualityDispatchVisibleRowsForViewer(rows, { viewerRoleKey: 'design_user', viewerUserId: 7 }).map((row) => row.repairOrderId), [12, 13])
})

for (const [role, page] of Object.entries(pages)) {
  test(`${role}工作台按网页端门槛读取品质分发待办`, () => {
    const { source } = page
    assert.match(source, new RegExp(`if \\(options\\?\\.residentFresh !== true\\) await ${page.refresh}\\(\\)`))
    assert.match(source, new RegExp(`if \\(!qualityDispatchPanelEnabled\\(${page.role.replace('.', '\\.')}, ${page.state}\\.value\\)\\) \\{\\s*clearQualityDispatchTodos\\(\\)\\s*return`))
    assert.match(source, /return qualityDispatchVisibleRowsForViewer\(normalizeList\(rows\), qualityDispatchViewer\(\)\)\.sort/)
    assert.match(source, /loadQualityDispatchTodos\(\{ residentFresh: true \}\)/)
    // 网页端读取中不单独占位，只有有数据或出错时才显示面板
    assert.doesNotMatch(source, /qualityDispatchLoading \|\| qualityDispatchError \|\| qualityDispatchRows\.length/)
  })
}
