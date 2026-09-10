import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const managerPage = readFileSync(new URL('../pages/design/managerAiConversation/index.vue', import.meta.url), 'utf8')
const entryPage = readFileSync(new URL('../pages/design/moldManagerAiConversation/index.vue', import.meta.url), 'utf8')
const homePage = readFileSync(new URL('../pages/index/index.vue', import.meta.url), 'utf8')
const userRole = readFileSync(new URL('../utils/userRole.js', import.meta.url), 'utf8')
const managerApi = readFileSync(new URL('../pages/design/api/design/managerAiConversation.js', import.meta.url), 'utf8')
const designApproval = readFileSync(new URL('../pages/design/utils/designApproval.js', import.meta.url), 'utf8')
const moldManagerApi = readFileSync(new URL('../../management-system/ruoyi-fastapi-backend/agent/backend/app/routers/procurement.py', import.meta.url), 'utf8')
const designOrderController = readFileSync(new URL('../../management-system/ruoyi-fastapi-backend/module_admin/controller/design_order_controller.py', import.meta.url), 'utf8')

test('模具总经理 AI 页面仅按 mold_manager 角色授权', () => {
  assert.match(managerPage, /isMoldManager\s*\? \[\]\s*:\s*\['ai:procurementConversation:designManager'\]/)
  assert.match(managerPage, /isMoldManager \? \['mold_manager'\] : \['design_manager'\]/)
  assert.doesNotMatch(managerPage, /isMoldManager[\s\S]{0,120}ai:procurementConversation:generalManager/)
})

test('模具总经理页面统一使用新工作台与审批展示名称', () => {
  assert.match(managerApi, /label: '模具总经理',[\s\S]*title: '模具总经理工作台'/)
  assert.match(managerPage, /managerRoleKey\.value === 'mold_manager' \? '模具总经理' : '设计主管'/)
  assert.match(managerPage, /模具总经理审批物料明细/)
  assert.match(managerPage, /未返回模具总经理可读取的完整采购明细/)
  assert.match(designApproval, /MOLD_MANAGER_APPROVAL: '模具总经理审批'/)
})

test('模具总经理入口不依赖总经理 AI 权限且保留角色隔离', () => {
  const entryStart = homePage.indexOf("name: '模具总经理工作台'")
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
  assert.match(entryPage, /roleResident: managerRoleKey\.value/)
  assert.match(userRole, /entrust_mold_manager:\s*'mold_manager'/)
})

test('历史模具董事长流程节点仍可识别为模具总经理', () => {
  const workflowNavigation = readFileSync(new URL('../pages/workflow/utils/designApprovalNavigation.js', import.meta.url), 'utf8')
  assert.match(managerPage, /nodeName\.includes\('模具总经理'\) \|\| nodeName\.includes\('模具董事长'\)/)
  assert.match(workflowNavigation, /name\.includes\('模具总经理'\) \|\| name\.includes\('模具董事长'\)/)
})

test('普通总经理不会被模具总经理页面角色守卫放行', () => {
  assert.match(managerPage, /isMoldManager \? \['mold_manager'\] : \['design_manager'\]/)
  assert.match(homePage, /name: '董事长工作台'[\s\S]*?permissions: \['ai:procurementConversation:generalManager'\][\s\S]*?accessRoles: \['general_manager'\][\s\S]*?exactRoles: \['general_manager'\]/)
})

test('模具总经理可在审批阶段修改物料明细，且 API 不会被角色门禁拦截', () => {
  for (const page of [managerPage, entryPage]) {
    assert.match(page, /\['design_manager', 'mold_manager'\]\.includes\(managerRoleKey\.value\)/)
  }
  assert.match(moldManagerApi, /DESIGN_APPROVAL_ROLE_KEYS = \{[\s\S]*"design_manager",[\s\S]*"mold_manager",[\s\S]*"general_manager",/)
  assert.match(designOrderController, /"mold_manager",/)
  const updateStart = designOrderController.indexOf('async def update_design_order_item(')
  const updateEnd = designOrderController.indexOf('\n\n@design_order_controller', updateStart)
  const updateEndpoint = designOrderController.slice(updateStart, updateEnd)
  assert.match(updateEndpoint, /_ensure_design_order_approve_auth\(current_user\)/)
})
