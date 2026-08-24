import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from './helpers/entrust-source.mjs'

test('两个批量委外入口都按整点提交并禁止过去小时', () => {
  for (const file of ['pages/scheduling/workbench/index.vue', 'pages/production/aiConversation/index.vue']) {
    const source = read(file)
    assert.match(source, /outsourceBatchDueHour/)
    assert.match(source, /due_date: `\$\{outsourceBatchDueDate\.value\} \$\{outsourceBatchDueHour\.value\}:00:00`/)
    assert.match(source, /不能早于当前小时/)
  }
})
