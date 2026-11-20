import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('Agent long text is ellipsized by default and expands only while selected', () => {
  const component = read('agent/components/ExpandableText.vue')
  const state = read('agent/utils/expandableText.js')

  assert.match(component, /text-overflow:\s*ellipsis/)
  assert.match(component, /white-space:\s*nowrap/)
  assert.match(component, /\.expandable-text-host\.expanded[\s\S]*white-space:\s*normal/)
  assert.match(component, /@tap\.stop="toggle"/)
  assert.match(component, /class="expandable-text-backdrop"\s+@tap\.stop="collapse"/)
  assert.match(state, /activeExpandableTextId\s*=\s*ref\(''\)/)
})

test('Agent schedule, report and profile views use the shared expandable text control', () => {
  const files = [
    'agent/components/ScheduleTable.vue',
    'agent/components/ProductionScheduleBoard.vue',
    'agent/components/DrawerHistory.vue',
    'agent/pages/chat/chat.vue',
    'agent/pages/production-plan/production-plan.vue',
    'agent/pages/production-report/production-report.vue',
    'agent/pages/payroll-report/payroll-report.vue',
    'agent/pages/product-import/product-import.vue',
    'agent/pages/profile-edit/profile-edit.vue'
  ]

  for (const file of files) {
    const source = read(file)
    assert.match(source, /import ExpandableText from /, `${file} must import ExpandableText`)
    assert.match(source, /<ExpandableText\b/, `${file} must render ExpandableText`)
  }
})
