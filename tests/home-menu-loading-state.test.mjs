import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('../pages/index/index.vue', import.meta.url), 'utf8')

test('home drawer waits for menu API before rendering local menu groups', () => {
  assert.match(source, /v-if="menuLoading" class="drawer-state loading"/)
  assert.match(source, /drawer-loading-icon/)
  assert.match(source, /v-else-if="menuError" class="drawer-state error"/)
  assert.match(source, /drawer-error-icon/)
  assert.match(source, /@click="reloadMenuDrawer"/)
  assert.match(source, /const menuLoadedSuccessfully = ref\(false\)/)
  assert.match(source, /if \(!menuLoadedSuccessfully\.value\) return \[\]/)
  assert.match(source, /if \(!toArray\(routerMenus\.value\)\.length\) return \[\]/)
  assert.doesNotMatch(source, /if \(!groups\.length\) \{\s+return buildStaticGroups\(\)\s+\}/)
})

test('home drawer exposes retry after menu API failure', () => {
  assert.match(source, /if \(!routerSucceeded && !catalogSucceeded\) \{[\s\S]*?throw new Error\(/)
  assert.match(source, /menuError\.value = /)
  assert.doesNotMatch(source, /menuError\.value = error\?\.message/)
  assert.match(source, /function reloadMenuDrawer\(\) \{[\s\S]*?loadRouterMenus\(\)/)
})
