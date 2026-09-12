import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

async function loadDisplayHelper() {
  const source = read('utils/aiWorkbenchDisplay.js')
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
}

test('mobile workbench display titles keep role keys and page paths stable', async () => {
  const display = await loadDisplayHelper()
  assert.deepEqual(display.AI_WORKBENCH_TITLES, {
    design_user: '设计员工作台',
    design_manager: '设计主管工作台',
    mold_manager: '模具总经理工作台',
    purchase_user: '采购人员工作台',
    purchase_manager: '采购主管工作台',
    warehouse_user: '仓库人员工作台',
    production_planner: '排产人员工作台',
    production_leader: '班组长工作台',
    supplier: '供应商工作台',
    processor: '加工方工作台',
    material_user: '物料人员工作台',
    quality_user: '品质人员工作台',
    finance_user: '财务人员工作台',
    general_manager: '董事长工作台',
  })
  assert.equal(display.workbenchTitleForPath('/pages/purchase/aiConversation/index'), '采购人员工作台')
  assert.equal(display.workbenchTitleForPath('/pages/generalManager/aiConversation/index'), '董事长工作台')
  assert.equal(display.chairmanDisplayText('待总经理审批'), '待董事长审批')
  assert.equal(display.chairmanDisplayText('待董事长审批'), '待董事长审批')
  assert.equal(display.chairmanDisplayText('模具总经理审批'), '模具总经理审批')
  assert.equal(display.chairmanDisplayText('模具总经理/总经理审批'), '模具总经理/董事长审批')
  assert.equal(display.chairmanDisplayText(null), '')
  assert.equal(display.workbenchTitleForPath('/unknown', '总经理工作台'), '董事长工作台')

  const landing = read('utils/aiLandingPage.js')
  assert.match(landing, /general_manager:\s*'\/pages\/generalManager\/aiConversation\/index'/)
})

test('班组长侧边栏关闭按钮固定在标题栏右侧', () => {
  const teamLeaderPage = read('pages/production/teamLeaderAiConversation/index.vue')

  assert.match(teamLeaderPage, /class="icon-btn drawer-session-close"/)
  assert.match(teamLeaderPage, /\.drawer-head \{ width: 100%;[^}]*box-sizing: border-box;/)
  assert.match(teamLeaderPage, /\.drawer-title \{ flex: 1; min-width: 0;/)
  assert.match(teamLeaderPage, /\.drawer-session-close \{ flex: 0 0 60rpx; margin-left: auto; \}/)
})

test('home catalog preserves API menu titles except for the two approved sidebar aliases', () => {
  const home = read('pages/index/index.vue')
  assert.match(home, /import \{ chairmanDisplayText, workbenchTitleForPath \} from '\.\.\/\.\.\/utils\/aiWorkbenchDisplay'/)
  assert.match(home, /workbenchTitleForPath\(appPath, getRouteTitle\(route\)/)
  const catalogItem = home.slice(home.indexOf('function createCatalogMenuItem'), home.indexOf('function catalogPrimaryRouteTitle'))
  assert.match(catalogItem, /const catalogTitle = normalizeText\(node\.title\) \|\| getRouteTitle\(route\) \|\| '未命名菜单'/)
  assert.match(catalogItem, /const roleResident = normalizeText\(catalogQuery\(node\)\.roleResident\)\.toLowerCase\(\)/)
  assert.match(catalogItem, /roleResident === 'mold_manager'\s*\? '模具总经理工作台'[\s\S]*navKey === 'ai\.general-manager'[\s\S]*\? '董事长工作台'/)
  assert.doesNotMatch(catalogItem, /workbenchTitleForPath/)
})

test('price approval accepts the legacy status but renders the chairman title', () => {
  const purchasePage = read('pages/purchase/aiConversation/index.vue')
  assert.match(purchasePage, /exactValues\.includes\('待总经理审批'\).*exactValues\.includes\('待董事长审批'\)/)
  assert.match(purchasePage, /return \{ label: '待董事长审批', tone: 'active' \}/)
})
