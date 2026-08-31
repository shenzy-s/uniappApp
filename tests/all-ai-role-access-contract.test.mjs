import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')

function read(path) {
  return readFileSync(resolve(root, path), 'utf8')
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function entryAccessPattern(path, permission, role) {
  return new RegExp(
    `${escapeRegExp(path)}[\\s\\S]{0,420}${escapeRegExp(permission)}[\\s\\S]{0,260}${escapeRegExp(role)}`
  )
}

const ACTIVE_AI_ROLES = [
  ['design_user', 'ai:procurementConversation:designUser', '/pages/design/aiConversation/index', 'pages/design/aiConversation/index.vue'],
  ['design_manager', 'ai:procurementConversation:designManager', '/pages/design/managerAiConversation/index', 'pages/design/managerAiConversation/index.vue'],
  ['purchase_user', 'ai:procurementConversation:purchaseUser', '/pages/purchase/aiConversation/index', 'pages/purchase/aiConversation/index.vue'],
  ['purchase_manager', 'ai:procurementConversation:purchaseManager', '/pages/purchase/managerAiConversation/index', 'pages/purchase/managerAiConversation/index.vue'],
  ['warehouse_user', 'ai:procurementConversation:warehouseUser', '/pages/warehouse/aiConversation/index', 'pages/warehouse/aiConversation/index.vue'],
  ['production_planner', 'ai:procurementConversation:productionPlanner', '/pages/production/aiConversation/index', 'pages/production/aiConversation/index.vue'],
  ['quality_user', 'ai:procurementConversation:qualityUser', '/pages/quality/aiConversation/index', 'pages/quality/aiConversation/index.vue'],
  ['supplier', 'ai:procurementConversation:supplier', '/pages/supplier/residentAiConversation/index', 'pages/supplier/residentAiConversation/index.vue'],
  ['processor', 'ai:procurementConversation:processor', '/pages/processor/aiConversation/index', 'pages/processor/aiConversation/index.vue'],
  ['finance_user', 'ai:procurementConversation:financeUser', '/pages/finance/aiConversation/index', 'pages/finance/aiConversation/index.vue'],
  ['general_manager', 'ai:procurementConversation:generalManager', '/pages/generalManager/aiConversation/index', 'pages/generalManager/aiConversation/index.vue'],
  ['production_leader', 'ai:procurementConversation:productionLeader', '/pages/production/teamLeaderAiConversation/index', 'pages/production/teamLeaderAiConversation/index.vue'],
  ['material_user', 'ai:procurementConversation:materialUser', '/pages/material/aiConversation/index', 'pages/material/aiConversation/index.vue'],
]

test('all active AI roles use the same permission and role contract across mobile entry points', () => {
  const home = read('pages/index/index.vue')
  const workbench = read('components/dashboard-workbench/dashboard-workbench.vue')
  const landing = read('utils/aiLandingPage.js')

  ACTIVE_AI_ROLES.forEach(([role, permission, path, pageFile]) => {
    assert.match(home, entryAccessPattern(path, permission, role), `${role} home entry`)
    assert.match(workbench, entryAccessPattern(path, permission, role), `${role} workbench entry`)
    assert.match(
      landing,
      new RegExp(`${escapeRegExp(role)}:\\s*'${escapeRegExp(path)}'`),
      `${role} landing page`
    )
    assert.match(
      landing,
      new RegExp(`'${escapeRegExp(permission)}':\\s*'${escapeRegExp(role)}'`),
      `${role} landing permission`
    )
    assert.match(
      read(pageFile),
      new RegExp(`${escapeRegExp(permission)}[\\s\\S]{0,260}${escapeRegExp(role)}`),
      `${role} page guard`
    )
  })
})

test('special AI roles keep their explicit mobile boundaries', () => {
  const home = read('pages/index/index.vue')
  const landing = read('utils/aiLandingPage.js')
  const managerPage = read('pages/design/managerAiConversation/index.vue')

  assert.match(
    home,
    entryAccessPattern(
      '/pages/design/moldManagerAiConversation/index',
      '',
      'mold_manager'
    )
  )
  assert.match(
    home,
    /name: '模具主管AI对话'[\s\S]*?permissions: \[\][\s\S]*?accessRoles: \['mold_manager'\][\s\S]*?exactRoles: \['mold_manager'\]/
  )
  assert.match(landing, /mold_manager:\s*'\/pages\/design\/moldManagerAiConversation\/index'/)
  assert.match(
    managerPage,
    /isMoldManager[\s\S]{0,160}\? \[\][\s\S]{0,160}mold_manager/
  )
  assert.doesNotMatch(landing, /outsource_manager|outsource_auto/)
  assert.doesNotMatch(home, /ai:procurementConversation:(?:outsourceManager|outsourceAuto)/)
})

test('AI page data loading starts only after its role guard succeeds', () => {
  const guardedPages = [
    ['pages/finance/aiConversation/index.vue', 'authorized'],
    ['pages/generalManager/aiConversation/index.vue', 'authorized'],
    ['pages/production/teamLeaderAiConversation/index.vue', 'allowed'],
  ]

  guardedPages.forEach(([pageFile, guardResult]) => {
    const source = read(pageFile)
    assert.match(
      source,
      new RegExp(`if \\(!${guardResult}\\) return[\\s\\S]{0,120}initialized\\.value = true`),
      pageFile
    )
  })

  for (const pageFile of guardedPages.slice(0, 2).map(([path]) => path)) {
    assert.match(read(pageFile), /onShow\(\(\) => \{\s*if \(!initialized\.value\) return/)
  }
})
