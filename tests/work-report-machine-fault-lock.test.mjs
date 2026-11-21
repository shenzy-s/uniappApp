import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const quick = fs.readFileSync(new URL('../pages/work-report/quick.vue', import.meta.url), 'utf8')
const api = fs.readFileSync(new URL('../pages/work-report/api/work/workReport.js', import.meta.url), 'utf8')

test('报工工作台展示机台故障原因并阻止提交', () => {
  assert.match(quick, /v-if="machineUnavailableReason"/)
  assert.match(quick, /if \(machineUnavailableReason\.value\) return machineUnavailableReason\.value/)
  assert.match(quick, /:disabled="saving \|\| imageUploading \|\| Boolean\(reportBlockingReason\)"/)
  assert.match(quick, /disable: true/)
})

test('重新进入报工页会刷新机台状态，解除异常后可恢复选择', () => {
  assert.match(quick, /onShow\(\(\) => \{[\s\S]*loadMachineOptions\(form\.processName\)/)
  assert.match(api, /selectedMachine = ''/)
  assert.match(api, /params\.selectedMachine = normalizeText\(selectedMachine\)/)
  assert.match(api, /result\.selectedMachine/)
})
