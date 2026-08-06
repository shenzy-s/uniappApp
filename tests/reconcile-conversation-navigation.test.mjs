import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('手机端对账入口使用正式对账单和普通聊天会话，不再创建投影', () => {
  const navigation = read('api/reconcile/conversationNavigation.js')
  const drawer = read('components/ai/reconcile-statement-drawer.vue')
  const manager = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(navigation, /\/api\/reconcile\/statements\?archiveStatus=in_progress&pageNum=1&pageSize=200/)
  assert.match(navigation, /conversationKind: 'chat'/)
  assert.match(navigation, /businessContextKind: 'reconcile'/)
  assert.match(navigation, /reconcileSessionMatchesStatement/)
  assert.match(navigation, /isReusableReconcileConversationSession/)
  assert.match(navigation, /if \(isArchivedReconcileConversationSession\(session\)\) return false/)
  assert.match(navigation, /sidebar-summaries/)
  assert.match(drawer, /isReusableReconcileConversationSession/)
  assert.match(drawer, /isArchivedReconcileConversationSession/)
  assert.match(drawer, /return !session \|\| !isArchivedReconcileConversationSession\(session\)/)
  assert.match(drawer, /setInterval\(refresh, 15000\)/)
  assert.match(manager, /reconcileConversationNavigationApi\.openStatementConversation/)
  assert.doesNotMatch(manager, /conversationKind: 'reconcile_flow'/)
  assert.doesNotMatch(manager, /state\.referenceId/)
  assert.doesNotMatch(manager, /state\.referenceNo/)
})

test('手机端对账侧边入口开放采购主管、总经理和财务', () => {
  const visibleRoles = [
    ['pages/purchase/managerAiConversation/index.vue', 'purchase_manager'],
    ['pages/generalManager/aiConversation/index.vue', 'general_manager'],
    ['pages/finance/aiConversation/index.vue', 'finance_user']
  ]
  const hiddenRoles = [
    ['pages/quality/aiConversation/index.vue', 'quality_user'],
    ['pages/warehouse/aiConversation/index.vue', 'warehouse_user']
  ]
  for (const [path, role] of visibleRoles) {
    const page = read(path)
    assert.match(page, new RegExp(`reconcile-statement-drawer[^>]*role-key="${role}"`))
    assert.match(page, /@open-session="openReconcileStatementSession"/)
  }
  for (const [path, role] of hiddenRoles) {
    const page = read(path)
    assert.doesNotMatch(page, new RegExp(`reconcile-statement-drawer[^>]*role-key="${role}"`))
  }
})

test('仓库和品质普通历史记录排除对账会话及旧缓存标题', () => {
  const warehouse = read('pages/warehouse/aiConversation/index.vue')
  const quality = read('pages/quality/aiConversation/index.vue')
  const qualityHistory = read('pages/quality/hooks/useRoleAiConversation.js')

  assert.match(warehouse, /function isWarehouseReconcileHistorySession/)
  assert.match(warehouse, /isReconcileConversationSession\(session\)/)
  assert.match(warehouse, /!isWarehouseReconcileHistorySession\(session\)/)
  assert.match(warehouse, /openHistorySession\(item\)[\s\S]*isWarehouseReconcileHistorySession\(item\)/)

  assert.match(quality, /function isQualityReconcileHistorySession/)
  assert.match(quality, /isReconcileConversationSession\(item\)/)
  assert.match(quality, /filterSession: \(item\) => !isQualityReconcileHistorySession\(item\)/)
  assert.match(quality, /openHistorySession\(item\)[\s\S]*isQualityReconcileHistorySession\(item\)/)
  assert.match(qualityHistory, /filterSession/)
  assert.match(qualityHistory, /filter\(isVisibleSession\)/)
})

test('总经理对账侧边会话不混入普通历史且校验角色归属', () => {
  const generalManager = read('pages/generalManager/aiConversation/index.vue')
  const navigation = read('api/reconcile/conversationNavigation.js')
  assert.match(navigation, /export function isReconcileConversationSession/)
  assert.match(generalManager, /\.filter\(\(session\) => !isReconcileConversationSession\(session\)\)/)
  assert.match(generalManager, /loadedRole !== 'general_manager'/)
})

test('总经理点击侧边对账后进入正式会话并加载网页端对账上下文', () => {
  const generalManager = read('pages/generalManager/aiConversation/index.vue')
  assert.match(generalManager, /const sessionState = ref\(\{\}\)/, '总经理页面必须保存已打开会话的 state')
  assert.match(generalManager, /sessionState\.value = nextState/, '会话响应必须写入对账上下文')
  assert.match(generalManager, /async function loadGeneralManagerReconcileConversation/, '缺少正式对账单加载方法')
  assert.match(generalManager, /function openGeneralManagerReconcileConversationDetail/, '缺少正式对账详情入口')
  assert.match(generalManager, /applySession\(res\)[\s\S]*await loadGeneralManagerReconcileConversation\(\)/, '侧边会话打开后必须继续加载正式对账单')
  assert.match(generalManager, /!messages\.length && !activeGeneralManagerReconcileConversation/, '对账会话不能回落到普通新对话首页')
  assert.match(generalManager, /activeGeneralManagerReconcileConversationApprovalSteps/, '对账会话应展示网页端审批流程')
})

test('采购主管会话适配器只识别正式对账上下文且不保留投影兼容逻辑', async () => {
  const source = read('api/purchase/managerAiConversationAdapter.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const current = adapter.normalizeManagerSession({
    sessionId: 'normal-chat',
    roleContextKey: 'purchase_manager',
    conversationKind: 'chat',
    procurementContext: {
      businessContextKind: 'reconcile',
      statementId: 3,
      statementNo: 'PRS2026030003'
    }
  })
  assert.equal(adapter.isReconcileConversationSession(current), true)
  assert.doesNotMatch(source, /isLegacyReconcileProjectionSession|reconcile_flow|state\.reconcileFlow/)
})

test('采购主管手机端把进行中对账放入网页端相同的对话分组', () => {
  const drawer = read('components/ai/AiConversationDrawer.vue')
  const reconcileDrawer = read('components/ai/reconcile-statement-drawer.vue')
  const manager = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(drawer, /<slot name="conversation-prefix" \/>/)
  assert.match(manager, /<template #business-tree>[\s\S]*?<procurement-project-tree[\s\S]*?<\/template>[\s\S]*?<template #conversation-prefix>/)
  assert.match(manager, /<reconcile-statement-drawer[\s\S]*?:show-header="false"/)
  assert.match(manager, /\.filter\(\(item\) => !isReconcileConversationSession\(item\)\)/)
  assert.doesNotMatch(reconcileDrawer, /statement\.statementNo/)
})

test('手机端对账详情按当前对账单身份隔离并丢弃旧请求', () => {
  const purchase = read('pages/purchase/managerAiConversation/index.vue')
  const generalManager = read('pages/generalManager/aiConversation/index.vue')
  const finance = read('pages/finance/aiConversation/index.vue')

  assert.match(purchase, /reconcileConversationDetailKey/)
  assert.match(purchase, /reconcileConversationLoadToken/)
  assert.match(purchase, /reconcileStatementReferenceKey\(activeReconcileReference\.value\) !== referenceKey/)
  assert.match(generalManager, /generalManagerReconcileConversationDetailKey/)
  assert.match(generalManager, /generalManagerReconcileConversationLoadToken/)
  assert.match(generalManager, /reconcileStatementReferenceKey\(activeGeneralManagerReconcileReference\.value\) !== referenceKey/)
  assert.match(finance, /function financeReconcileTaskMatchesStatement/)
  assert.match(finance, /function openReconcileStatementSession/)
  assert.match(finance, /await openFinanceReconcileStatement\(statement\)/)
})

test('finance reconcile sidebar sessions stay out of the generic new-chat home', () => {
  const finance = read('pages/finance/aiConversation/index.vue')
  assert.match(finance, /activeFinanceReconcileConversation/)
  assert.match(finance, /!messages\.length && !activeFinanceReconcileConversation/)
  assert.match(finance, /async function loadFinanceReconcileConversation/)
  assert.match(finance, /financeAiConversationApi\.getReconcileStatement\(statementId\)/)
  assert.match(finance, /financeReconcileConversationReference\.value = statementRecord\(statement\)/)
  assert.match(finance, /reconcileStatementReferenceKey\(activeFinanceReconcileConversationReference\.value\) !== referenceKey/)
  assert.match(finance, /async function openFinanceReconcileConversationDetail/)
  assert.match(finance, /if \(tab === 'chat'\) \{[\s\S]*?clearFinanceReconcileConversation\(\)/)
})
