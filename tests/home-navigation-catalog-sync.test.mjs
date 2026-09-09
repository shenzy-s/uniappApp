import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const source = readFileSync(resolve(root, 'pages/index/index.vue'), 'utf8')

test('home drawer loads the same navigation catalog as the web menu', () => {
  assert.match(source, /import \{ menuApi \} from '\.\.\/\.\.\/api\/system\/menu'/)
  assert.match(source, /import \{ navigationCatalogItems \} from '\.\.\/\.\.\/api\/system\/menuNavigationProjection'/)
  assert.match(source, /const navigationCatalog = ref\(\[\]\)/)
  assert.match(source, /Promise\.allSettled\(\[\s*userApi\.getRouters\(\),\s*menuApi\.navigationCatalog\(\)/)
  assert.match(source, /navigationCatalog\.value = navigationCatalogItems\(catalogResult\.value\)/)
})

test('catalog groups preserve web titles, hierarchy, order, and unavailable entries', () => {
  assert.match(source, /function buildCatalogGroups\(\)/)
  assert.match(source, /function collectCatalogItems\(nodes = \[\], rootOrderPath = \[\], routerIndex, parent = \{\}\)/)
  assert.match(source, /name: title,[\s\S]*catalogDriven: true/)
  assert.match(source, /return '移动端待适配'/)
  assert.match(source, /if \(item\.catalogDriven\) \{\s*return !item\.hidden/)
  assert.match(source, /navigationCatalogLoaded\.value && navigationCatalog\.value\.length > 0/)
  assert.match(source, /ensureProcessorRejectReasonItem\(buildCatalogGroups\(\)\)\s*\.map\(filterVisibleItems\)/)
  assert.doesNotMatch(source, /return mergeStaticFallbackItems\(buildCatalogGroups\(\)\)/)
  assert.match(source, /name: '模具总经理工作台'[\s\S]*?accessRoles: \['mold_manager'\][\s\S]*?alwaysShowInHome: true/)
  assert.match(source, /name: '模具总经理工作台'[\s\S]*?permissions: \[\][\s\S]*?accessRoles: \['mold_manager'\]/)
  const catalogItem = source.slice(source.indexOf('function createCatalogMenuItem'), source.indexOf('function catalogPrimaryRouteTitle'))
  assert.match(catalogItem, /const catalogTitle = normalizeText\(node\.title\) \|\| getRouteTitle\(route\) \|\| '未命名菜单'/)
  assert.match(catalogItem, /roleResident === 'mold_manager'\s*\? '模具总经理工作台'[\s\S]*navKey === 'ai\.general-manager'[\s\S]*\? '董事长工作台'/)
  assert.doesNotMatch(catalogItem, /workbenchTitleForPath/)
  assert.match(source, /const roleKeys = computed\(\(\) => resolveUserRoleKeys\(userInfo\.value\)\)/)
  assert.match(source, /if \(!permissions\.length && !accessRoles\.length\) \{\s*return true\s*\}/)
  assert.match(source, /permissions\.length > 0 && hasAnyPermission\(permissions\)[\s\S]*accessRoles\.length > 0 && hasAnyRole\(accessRoles\)/)
})

test('web role-conversation routes map to their mobile AI pages', () => {
  assert.match(source, /path\.includes\('role-conversation'\)/)
  assert.match(source, /\(\?:procurement\|role\)-conversation/)
  assert.match(source, /\['design_user', '\/pages\/design\/aiConversation\/index'\]/)
  assert.match(source, /\['purchase_manager', '\/pages\/purchase\/managerAiConversation\/index'\]/)
  assert.match(source, /\['general_manager', '\/pages\/generalManager\/aiConversation\/index'\]/)
})

test('catalog group primary routes render as first children instead of parent links', () => {
  assert.match(source, /function catalogPrimaryNode\(node = \{\}\)/)
  assert.match(source, /function catalogPrimaryRouteTitle\(node = \{\}, primaryRoute = \{\}\)/)
  assert.match(source, /title: catalogPrimaryRouteTitle\(node, primaryRoute\)/)
  assert.match(source, /parentPath: normalizeText\(parent\.path\)/)
  assert.match(source, /const groupName = normalizeText\(node\.title\)/)
  assert.match(source, /createCatalogMenuItem\(primaryNode, \[\.\.\.orderPath, -1, -1\], \{ name: groupName, orderPath \}, routerIndex\)/)
  assert.match(source, /parentName: groupName,[\s\S]*parentPath: '',/)
  assert.doesNotMatch(source, /parent\.primaryItem/)
  assert.match(source, /item\.path \? navigateFromDrawerItem\(item\) : toggleMenuParent\(item\.key\)/)
})
