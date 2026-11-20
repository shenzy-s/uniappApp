import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

test('work report sorts formal numbers numerically before pagination', () => {
  const source = fs.readFileSync(new URL('../pages/work-report/index.vue', import.meta.url), 'utf8')
  const block = source.slice(source.indexOf('const filteredRows = computed('), source.indexOf('const summary = computed('))
  const expression = block.slice(block.indexOf('.sort(') + 6, block.lastIndexOf('))') + 1)
  const compare = Function(`return (${expression})`)()
  const rows = ['WO10', 'WO2', 'WO1', 'WO2'].map((gongdanId, index) => ({ gongdanId, index }))
  assert.deepEqual(rows.sort(compare).map(row => row.index), [2, 1, 3, 0])
})

test('scheduling workbench groups keep formal numbers ascending', () => {
  const source = fs.readFileSync(new URL('../pages/scheduling/workbench/index.vue', import.meta.url), 'utf8')
  const start = source.indexOf('rows: group.rows.slice().sort(')
  const end = source.indexOf('\n        ),', start)
  const compare = Function('getOrderField', `return (${source.slice(start + 'rows: group.rows.slice().sort('.length, end)})`)(
    (item, key, keys, fallback) => item[key] || keys.map(key => item.raw?.[key]).find(Boolean) || fallback
  )
  const rows = [{ raw: { gongdan_id: 'WO10' } }, { raw: { gongdan_id: 'WO2' } }]
  assert.equal(rows.sort(compare)[0].raw.gongdan_id, 'WO2')
})
