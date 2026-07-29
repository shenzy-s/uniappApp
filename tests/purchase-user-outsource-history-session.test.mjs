import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/purchase/aiConversation/index.vue', import.meta.url), 'utf8')
const backendSidebar = readFileSync(
  new URL('../../management-system/ruoyi-fastapi-backend/agent/backend/app/routers/session_sidebar_summaries.py', import.meta.url),
  'utf8'
)
const outsourceSidebar = readFileSync(
  new URL('../../management-system/ruoyi-fastapi-backend/agent/backend/app/modules/outsource/adapters/sidebar_visibility.py', import.meta.url),
  'utf8'
)

test('委外责任域采购员打开 web 生成的委外项目会话时移动端校验与后端侧栏一致', () => {
  assert.match(backendSidebar, /normalized == "purchase_user"[\s\S]*?erp_user\.is_outsource_only_material_buyer/)
  assert.match(backendSidebar, /summary\["roleResidentKey"\] = "purchase_user"/)
  assert.match(outsourceSidebar, /normalized_role == "purchase_user"[\s\S]*?session_role in \{"purchase_user", "outsource_manager"\}/)

  assert.match(page, /function canOpenPurchaseUserSessionState\(state = \{\}\)/)
  assert.match(page, /loadedRole === 'outsource_manager'/)
  assert.match(page, /isOutsourceOnlyBuyer\.value/)
  assert.match(page, /\['outsource_project', 'outsource_order'\]\.includes/)
  assert.match(page, /if \(!canOpenPurchaseUserSessionState\(loadedState\)\)/)
})

test('采购人员历史会话仍不会放行采购主管或其他角色会话', () => {
  const helper = page.match(/function canOpenPurchaseUserSessionState\(state = \{\}\) \{[\s\S]*?\n\}/)?.[0] || ''

  assert.match(helper, /loadedRole === 'purchase_user'/)
  assert.doesNotMatch(helper, /purchase_manager/)
  assert.doesNotMatch(helper, /warehouse_user/)
  assert.doesNotMatch(helper, /supplier/)
})
