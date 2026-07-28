import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = fs.readFileSync(path.join(root, 'api/quality/aiConversation.js'), 'utf8')
const page = fs.readFileSync(path.join(root, 'pages/quality/aiConversation/index.vue'), 'utf8')

test('quality AI queue asks Agent for the complete ERP-backed role queue', () => {
  assert.match(source, /role-queue\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}\?itemLimit=200/)
})

test('quality todo page keeps the simple current-task panel', () => {
  assert.match(page, /<text class="panel-title">当前待办任务<\/text>/)
  assert.match(page, /没有需要处理的任务卡/)
  assert.match(page, /class="todo-empty"/)
  assert.match(page, /async function loadTodoPage\(\) \{\s*await loadRoleQueue\(\)\s*\}/)
  assert.doesNotMatch(page, /<text class="panel-title">品质分发待办<\/text>/)
  assert.doesNotMatch(page, /todo-summary-card/)
})

test('quality business actions call the existing ERP inspection API directly', () => {
  assert.match(source, /import \{ inspectionApi \} from '\.\/inspection'/)
  assert.match(source, /return inspectionApi\.claim\(taskId\)/)
  assert.match(source, /return inspectionApi\.submit\(taskId, payload\)/)
  assert.doesNotMatch(source, /\/api\/quality\/actions\/(claim|submit)-inspection/)
})

test('quality todo cards use ERP part numbers and collapsed summary fields', () => {
  assert.match(page, /row\.boardPartCode, row\.board_part_code/)
  assert.match(page, /qualityTaskMoldNos\(task\)/)
  assert.match(page, /label: '入库单号'/)
  assert.match(page, /label: '供应商\/加工方'/)
  assert.match(page, /label: '仓库'/)
  assert.match(page, /label: '数量'/)
  assert.match(page, /qualityTaskExpanded\(task\)/)
  assert.match(page, /展开明细/)
})
