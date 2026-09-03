import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

function source(path) {
  return readFileSync(new URL(path, import.meta.url), 'utf8')
}

const statementPage = source('../pages/reconcile/statement/index.vue')
const homePage = source('../pages/index/index.vue')
const reconcileRoleSource = source('../utils/reconcileRole.js')
const guards = [
  source('../router/guard.js'),
  source('../pages/reconcile/router/guard.js'),
]
const statementApis = [
  source('../api/reconcile/statement.js'),
  source('../pages/reconcile/api/reconcile/statement.js'),
]

test('formal ERP list permission determines the internal portal and ERP authority determines the external actor', () => {
  assert.match(statementPage, /const activeRoleKeys = ref\(getCurrentRoleKeys\(\)\)/)
  assert.match(statementPage, /resolveReconcileActorType\(activeRoleKeys\.value, entryMode\.value\)/)
  assert.match(statementPage, /const isInternalUser = computed\(\(\) => hasAnyPermission\(\['reconcile:statement:list'\]\)\)/)
  assert.match(statementPage, /const isExternalUser = computed\(\(\) => !isInternalUser\.value\)/)
  assert.match(statementPage, /const externalActorType = computed\(\(\) => trimText\([\s\S]*?externalWorkbenchSummary[\s\S]*?\) \|\| entryActorType\.value\)/)
  // 两份 guard 都必须把角色判定收敛到统一入口，但允许两种等价写法：
  // pages/reconcile/router/guard.js 直接用 getCurrentRoleKeys()；
  // router/guard.js 委托给 utils/userRole 的 userHasAnyRole(getUserInfo(), required)。
  const ROLE_RESOLUTION_FORMS = /const roles = getCurrentRoleKeys\(\)|userHasAnyRole\(getUserInfo\(\), required\)/
  for (const guard of guards) {
    assert.match(guard, /export function getCurrentRoleKeys\(\)/)
    assert.match(guard, ROLE_RESOLUTION_FORMS)
  }
  assert.match(statementPage, /initialized\.value = await authGuard\(ACCESS_PERMISSIONS\)\s*activeRoleKeys\.value = getCurrentRoleKeys\(\)/)
  assert.match(statementPage, /onShow\(\(\) => \{\s*if \(!initialized\.value\) return\s*activeRoleKeys\.value = getCurrentRoleKeys\(\)/)
})

test('all supplier and processor menu routes preserve the external actor entry', () => {
  assert.match(homePage, /name: '供应商对账'[\s\S]*?path: '\/pages\/reconcile\/statement\/index\?entry=supplier'/)
  assert.match(homePage, /name: '加工方对账'[\s\S]*?path: '\/pages\/reconcile\/statement\/index\?entry=processor'/)
  assert.match(homePage, /\['processorReconcile', '\/pages\/reconcile\/statement\/index\?entry=processor'\]/)
  assert.match(homePage, /\['supplierReconcile', '\/pages\/reconcile\/statement\/index\?entry=supplier'\]/)
  assert.match(homePage, /function ensureRoleScopedReconcilePath[\s\S]*?resolveReconcileActorType\(roleKeys\.value\)/)
  assert.match(homePage, /\.filter\(\(item\) => item && !item\.startsWith\('entry='\)\)[\s\S]*?nextQuery\.push\(`entry=\$\{actorType\}`\)/)
  assert.match(homePage, /return ensureRoleScopedReconcilePath\(mappedItem\.path\)/)
  assert.match(homePage, /return ensureRoleScopedReconcilePath\(aliasPath\)/)
  assert.match(homePage, /return ensureRoleScopedReconcilePath\(directPath\)/)
  assert.match(homePage, /function navigateTo\(path\) \{[\s\S]*?const target = ensureRoleScopedReconcilePath\(path\)/)
  assert.match(homePage, /name: '对账单管理'[\s\S]*?exactRoles: \['purchase_manager', 'finance_user', 'general_manager', 'warehouse_user', 'quality_user'\]/)
  const internalMenu = homePage.match(/name: '对账单管理'[\s\S]*?forceStaticGroup: true/)?.[0] || ''
  assert.doesNotMatch(internalMenu, /supplier:reconcile:/)
  const supplierMenu = homePage.match(/name: '供应商对账'[\s\S]*?forceStaticGroup: true/)?.[0] || ''
  const processorMenu = homePage.match(/name: '加工方对账'[\s\S]*?forceStaticGroup: true/)?.[0] || ''
  assert.match(supplierMenu, /exactRoles: RECONCILE_SUPPLIER_ROLE_KEYS/)
  assert.match(processorMenu, /exactRoles: RECONCILE_PROCESSOR_ROLE_KEYS/)
  assert.doesNotMatch(supplierMenu, /reconcile:statement:(?:list|query|detail)/)
  assert.doesNotMatch(processorMenu, /reconcile:statement:(?:list|query|detail)/)
})

test('all ERP external reconciliation role aliases resolve to the correct actor', async () => {
  const roleModule = await import(`data:text/javascript,${encodeURIComponent(reconcileRoleSource)}`)
  for (const role of ['supplier', 'supplier_user', 'entrust_supplier', 'entrust_supplier_user']) {
    assert.equal(roleModule.resolveReconcileActorType([role]), 'supplier')
  }
  for (const role of ['processor', 'outsource_processor', 'machining_vendor', 'entrust_processor']) {
    assert.equal(roleModule.resolveReconcileActorType([role]), 'processor')
  }
  assert.equal(roleModule.resolveReconcileActorType(['supplier'], 'processor'), 'supplier')
  assert.equal(roleModule.resolveReconcileActorType(['processor'], 'supplier'), 'processor')
  assert.equal(roleModule.resolveReconcileActorType(['admin'], 'supplier'), '')
  assert.equal(roleModule.resolveReconcileActorType([], 'supplier'), 'supplier')
})

test('external list, detail, continuation, timeline, chain and export share the external endpoint prefix', () => {
  for (const api of statementApis) {
    assert.match(api, /supplierMode \? '\/reconcile\/statement\/supplier\/list' : '\/reconcile\/statement\/list'/)
    for (const method of ['detail', 'detailByNo', 'continuation', 'timeline', 'detailDocumentChain', 'exportPath']) {
      assert.match(api, new RegExp(`${method}\\([\\s\\S]*?supplierMode \\? '\\/reconcile\\/statement\\/supplier' : '\\/reconcile\\/statement'`))
    }
  }
  assert.match(statementPage, /reconcileStatementApi\.list\(buildParams\(pageNo, pageSize\), isExternalUser\.value\)/)
  assert.match(statementPage, /reconcileStatementApi\.detail\(row\.id, isExternalUser\.value/)
  assert.match(statementPage, /reconcileStatementApi\.continuation\(row\.id, isExternalUser\.value/)
  assert.match(statementPage, /reconcileStatementApi\.timeline\(row\.id, isExternalUser\.value\)/)
  assert.match(statementPage, /reconcileStatementApi\.detailDocumentChain\(detailStatement\.value\.id, row\.id, isExternalUser\.value\)/)
  assert.match(statementPage, /reconcileStatementApi\.downloadExport\(row\.id, isExternalUser\.value/)
})
