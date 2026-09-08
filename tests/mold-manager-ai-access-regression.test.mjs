import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const managerPage = readFileSync(new URL('../pages/design/managerAiConversation/index.vue', import.meta.url), 'utf8')
const entryPage = readFileSync(new URL('../pages/design/moldManagerAiConversation/index.vue', import.meta.url), 'utf8')
const homePage = readFileSync(new URL('../pages/index/index.vue', import.meta.url), 'utf8')
const userRole = readFileSync(new URL('../utils/userRole.js', import.meta.url), 'utf8')

test('模具总经理 AI 页面仅按 mold_manager 角色授权', () => {
  assert.match(managerPage, /isMoldManager\s*\? \[\]\s*:\s*\['ai:procurementConversation:designManager'\]/)
  assert.match(managerPage, /isMoldManager \? \['mold_manager'\] : \['design_manager'\]/)
  assert.doesNotMatch(managerPage, /isMoldManager[\s\S]{0,120}ai:procurementConversation:generalManager/)
})

test('模具总经理入口不依赖总经理 AI 权限且保留角色隔离', () => {
  const entryStart = homePage.indexOf("name: '模具董事长工作台'")
  const entryEnd = homePage.indexOf("name: '采购人员工作台'", entryStart)
  const entry = homePage.slice(entryStart, entryEnd)
  assert.notEqual(entryStart, -1)
  assert.notEqual(entryEnd, -1)
  assert.match(entry, /path: '\/pages\/design\/moldManagerAiConversation\/index'/)
  assert.match(entry, /permissions: \[\]/)
  assert.match(entry, /accessRoles: \['mold_manager'\]/)
  assert.match(entry, /exactRoles: \['mold_manager'\]/)
  assert.match(entry, /alwaysShowInHome: true/)
})

test('模具总经理入口写入专用角色上下文并兼容 entrust_mold_manager 别名', () => {
  assert.match(entryPage, /manager_ai_role_resident', 'mold_manager'/)
  assert.match(entryPage, /roleResident=mold_manager/)
  assert.match(userRole, /entrust_mold_manager:\s*'mold_manager'/)
})

test('普通总经理不会被模具总经理页面角色守卫放行', () => {
  assert.match(managerPage, /isMoldManager \? \['mold_manager'\] : \['design_manager'\]/)
  assert.match(homePage, /name: '董事长工作台'[\s\S]*?permissions: \['ai:procurementConversation:generalManager'\][\s\S]*?accessRoles: \['general_manager'\][\s\S]*?exactRoles: \['general_manager'\]/)
})
