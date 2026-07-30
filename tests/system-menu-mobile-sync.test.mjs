import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

test('system menu API normalizes web menu-management list payloads for mobile', () => {
  const api = read('api/system/menu.js')
  assert.match(api, /http\.get\('\/system\/menu\/list'/)
  assert.match(api, /function responseRows\(response = \{\}\)/)
  assert.match(api, /Array\.isArray\(response\?\.rows\)/)
  assert.match(api, /Array\.isArray\(response\?\.data\?\.rows\)/)
  assert.match(api, /return \{ \.\.\.response, rows, data: rows \}/)
})

test('system menu page loads the full menu tree before local filtering', () => {
  const page = read('pages/system/menu/index.vue')
  assert.match(page, /const rawMenuTree = computed\(\(\) => buildTree\(rows\.value\)\)/)
  assert.match(page, /buildNavigationMenuTree\(navigationItems\.value, rows\.value\)/)
  assert.match(page, /function collectMenuRows\(list = \[\], fallbackParentId = 0\)/)
  assert.match(page, /rows\.value = normalizeMenuRows\(sourceRows\)/)
  assert.match(page, /menuApi\.list\(\)/)
  assert.match(page, /menuApi\.navigationCatalog\(\)/)
  assert.doesNotMatch(page, /const response = await menuApi\.list\(buildQuery\(\)\)/)
})

test('system menu page projects the same navigation catalog used by web', async () => {
  const api = read('api/system/menu.js')
  const page = read('pages/system/menu/index.vue')
  const source = read('api/system/menuNavigationProjection.js')
  const projection = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const tree = projection.buildNavigationMenuTree([
    {
      navKey: 'ai-workbench',
      title: 'AI智能对话',
      kind: 'group',
      order: 20,
      children: [{ navKey: 'ai.purchase-user', title: '采购员对话', sourceMenuId: 9906, children: [] }]
    }
  ], [
    { menuId: 9906, parentId: 9000, menuName: '旧采购对话', menuType: 'C', component: 'ai/procurementConversation/index' },
    { menuId: 9907, parentId: 9906, menuName: '查询', menuType: 'F', perms: 'ai:purchase:list' }
  ])

  assert.match(api, /http\.get\('\/navigation\/catalog'\)/)
  assert.match(page, /Promise\.all\(\[/)
  assert.match(page, /item\.sourceMenuId/)
  assert.equal(tree[0].menuName, 'AI智能对话')
  assert.equal(tree[0].navigationOnly, true)
  assert.equal(tree[0].children[0].menuName, '采购员对话')
  assert.equal(tree[0].children[0].sourceMenuId, 9906)
  assert.equal(tree[0].children[0].children[0].perms, 'ai:purchase:list')
})

test('system menu mobile cards expose the web menu-management columns', () => {
  const page = read('pages/system/menu/index.vue')
  assert.match(page, />菜单管理</)
  assert.match(page, />图标</)
  assert.match(page, />排序</)
  assert.match(page, />权限字符</)
  assert.match(page, />组件路径</)
  assert.match(page, />状态</)
  assert.match(page, />创建时间</)
  assert.match(page, /function frameText\(value\)/)
  assert.match(page, /function cacheText\(value\)/)
})
