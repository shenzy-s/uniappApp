import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/scheduling/workbench/index.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../api/scheduling/workbench.js', import.meta.url), 'utf8')

test('scheduling workbench exposes a mold due date action and mobile editor', () => {
  assert.match(page, /更改交期/)
  assert.match(page, /openMoldDueEditor\(group\)/)
  assert.match(page, /更改模具交期/)
  assert.match(page, /确认后立即重排：物料齐套从当前确认时间正排/)
  assert.match(page, /function changeMoldDueDate\(event\)/)
  assert.match(page, /function confirmMoldDueEditor\(\)/)
})

test('mold due confirmation calls the dashboard replan endpoint and refreshes rows', () => {
  assert.match(api, /moldDueReplan\(payload = \{\}\)/)
  assert.match(api, /\/scheduling\/api\/dashboard\/mold-due-replan\//)
  assert.match(page, /schedulingWorkbenchApi\.moldDueReplan\(\{[\s\S]*moldNo: editor\.moldCode[\s\S]*plannedDueTime: `\$\{editor\.dueDate\}T00:00:00`/)
  assert.match(page, /toast\.showSuccessToast\(res\.data\?\.message \|\| '模具交期已更新并完成重排'\)/)
  assert.match(page, /closeMoldDueEditor\(true\)[\s\S]*await refreshCurrentList\(\)/)
})
