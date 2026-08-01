import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('采购项目树只读取网页端同源的 ERP 业务树接口', () => {
  const api = read('api/purchase/procurementProjectTree.js')
  const request = read('api/ai/roleConversation.js')

  assert.match(api, /\/api\/procurement\/sidebar-tree\?\$\{query\}/)
  assert.match(api, /state = 'active'/)
  assert.match(api, /roleKey=\$\{encodeURIComponent\(roleKey\)\}/)
  assert.match(request, /header\['x-procurement-token'\]/)
  assert.match(request, /header\['x-erp-token'\]/)
  assert.match(request, /header\['x-erp-authorization'\]/)
})

test('共享项目树完整展示项目、模具、分类、拆单组和供应商层级', () => {
  const component = read('components/ai/ProcurementProjectTree.vue')

  assert.match(component, /v-for="project in projects"/)
  assert.match(component, /v-for="mold in projectMolds\(project\)"/)
  assert.match(component, /v-for="category in moldCategories\(mold\)"/)
  assert.match(component, /v-for="group in categoryGroups\(category\)"/)
  assert.match(component, /v-for="supplier in groupSuppliers\(group\)"/)
  assert.match(component, /progressPercent/)
  assert.match(component, /deliveryDate/)
  assert.match(component, /function leafPayload/)
  assert.match(component, /orderSupplierId/)
  assert.match(component, /contextScopeKey/)
})

test('采购人员与采购主管抽屉均复用项目树且普通对话不重复展示业务会话', () => {
  const staffPage = read('pages/purchase/aiConversation/index.vue')
  const managerPage = read('pages/purchase/managerAiConversation/index.vue')
  const drawer = read('components/ai/AiConversationDrawer.vue')

  assert.match(staffPage, /<procurement-project-tree/)
  assert.match(staffPage, /:role-key="roleKey"/)
  assert.match(staffPage, /useProcurementProjectTree\(roleKey\)/)
  assert.match(staffPage, /openProjectBusinessSession/)
  assert.match(staffPage, /!isProcurementProjectSessionSummary\(item\)/)

  assert.match(managerPage, /<template #business-tree>/)
  assert.match(managerPage, /<procurement-project-tree/)
  assert.match(managerPage, /role-key="purchase_manager"/)
  assert.match(managerPage, /useProcurementProjectTree\('purchase_manager'\)/)
  assert.match(managerPage, /openProjectBusinessSession/)
  assert.match(managerPage, /!isProcurementProjectSessionSummary\(item\)/)

  assert.match(drawer, /<slot name="business-tree" \/>/)
  assert.match(drawer, /<scroll-view class="drawer-scroll" scroll-y>/)
})

test('项目供应商节点复用业务会话且主管消息始终携带主管角色', () => {
  const api = read('api/purchase/procurementProjectTree.js')
  const managerApi = read('api/purchase/managerAiConversation.js')
  const managerPage = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(api, /\/api\/sessions\/\$\{encodeURIComponent\(existingSessionId\)\}/)
  assert.match(api, /matchesExistingSession\(existing, node\)/)
  assert.match(api, /\/api\/procurement\/supplier-orders\/\$\{encodeURIComponent\(orderSupplierId\)\}\/buyer-session/)
  assert.match(api, /roleContextKey: role\.key/)
  assert.match(api, /procurementContext: context/)
  assert.match(managerApi, /activeRoleKey: options\.activeRoleKey \|\| ROLE_CONTEXT\.key/)
  assert.match(managerPage, /activeRoleKey: 'purchase_manager'/)
})

test('手机端采购业务会话过滤条件与网页端一致', () => {
  const source = read('api/purchase/procurementProjectTree.js')
  assert.match(source, /'procurement_business', 'buyer_supplier_order', 'buyer_preorder_inquiry', 'buyer_purchase_execution'/)
  assert.match(source, /conversationKind === 'supplier_order'/)
  assert.match(source, /context\.dispatchId/)
  assert.match(source, /context\.groupId/)
  assert.match(source, /context\.orderId[\s\S]*?context\.orderNo/)
  assert.doesNotMatch(source, /context\.contextScopeKey|context\.projectNo/)
})
