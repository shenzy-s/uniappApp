import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const home = readFileSync(new URL('../pages/index/index.vue', import.meta.url), 'utf8')

test('mobile drawer preserves the order returned by menu APIs', () => {
  const backendGroups = home.slice(home.indexOf('function buildBackendGroups'), home.indexOf('function catalogNodeOrder'))
  const visibleItems = home.slice(home.indexOf('function filterVisibleItems'), home.indexOf('function formatBadgeCount'))
  const groupedMenus = home.slice(home.indexOf('const groupedMenus = computed'), home.indexOf('const visibleGroupKeys = computed'))

  assert.match(backendGroups, /getRouteOrderPath\(route, index\)/)
  assert.doesNotMatch(backendGroups, /applyMenuGroupDisplayOrder/)
  assert.doesNotMatch(backendGroups, /mergeStaticFallbackItems/)
  assert.doesNotMatch(visibleItems, /reorderProcessorItems/)
  assert.match(groupedMenus, /ensureProcessorRejectReasonItem\(buildCatalogGroups\(\)\)\s*\.map\(filterVisibleItems\)/)
  assert.doesNotMatch(groupedMenus, /mergeStaticFallbackItems\(buildCatalogGroups\(\)\)/)
  assert.doesNotMatch(groupedMenus, /buildStaticGroups/)
  assert.match(groupedMenus, /return groups/)
})
