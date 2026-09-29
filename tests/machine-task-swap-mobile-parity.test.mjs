import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/scheduling/planning/machine-task-swap/index.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../api/scheduling/machineSchedule.js', import.meta.url), 'utf8')

test('machine task swap loads the full same-type machine list and keeps tasks visible by queue slot', () => {
  assert.match(page, /include_idle:\s*true/)
  assert.match(page, /page_size:\s*200/)
  assert.match(page, /__slotIndex: index/)
  assert.match(page, /function taskStyle\(task\).*SLOT_WIDTH/)
  assert.doesNotMatch(page, /PIXELS_PER_HOUR/)
})

test('machine task swap supports target-machine moves and submits the web adjustment contract', () => {
  assert.match(page, /@click="moveSelectedTask\(machine\)"/)
  assert.match(page, /function moveSelectedTask\(targetMachine, insertMode = 'append'\)/)
  assert.match(page, /targetMachine:/)
  assert.match(page, /insertMode: insertAtFront \? 'before' : 'append'/)
  assert.match(page, /moves:\s*pendingMoves\.value\.map/)
  assert.match(page, /swaps:\s*pendingSwaps\.value\.map/)
  assert.match(page, /apsRequested:\s*pendingApsRequired\.value/)
  assert.match(page, /moveSelectedTask\(machine, 'prepend'\)/)
  assert.match(page, /insertMode: insertAtFront \? 'before' : 'append'/)
  assert.match(page, /delayedTaskCount: insertAtFront \? delayedTasks\.length : 0/)
  assert.match(api, /machine-schedule\/swap\//)
  assert.match(api, /timeout:\s*30 \* 60 \* 1000/)
})

test('selecting a task does not open a blocking modal before machine switching', () => {
  assert.doesNotMatch(page, /selectedTask\.value = \{ machine, task \}; toast\.showToast\(/)
  assert.match(page, /selectedTask\.value = \{ machine, task \}; return/)
  assert.doesNotMatch(page, /selectedTask\.value = null; toast\.showSuccessToast\(/)
})

test('each task card exposes desktop-parity details without triggering a machine adjustment', () => {
  assert.match(page, /class="task-detail-action" @click\.stop="openTaskDetail\(machine, task\)"/)
  assert.match(page, /<uni-popup ref="taskDetailPopup" type="bottom"/)
  assert.match(page, /function taskPartSize\(task\)/)
  assert.match(page, /计划开始/)
  assert.match(page, /零件尺寸/)
})

test('task cards reserve readable space for the time range and detail action', () => {
  assert.match(page, /class="task-name"/)
  assert.match(page, /class="task-operation"/)
  assert.match(page, /class="task-duration"/)
  assert.match(page, /.task-card { top:18rpx; height:178rpx/)
  assert.match(page, /.task-detail-action { min-width:46rpx/)
})

test('machine rows expose the same operational metadata as the management board', () => {
  assert.match(page, /支持工序/)
  assert.match(page, /机台行程/)
  assert.match(page, /IP地址/)
  assert.match(page, /对应人员/)
  assert.match(page, /bound_worker_display/)
  assert.match(page, /\.machine-row \{ min-height:330rpx; \}/)
})

test('machine list follows the management board capability groups and ordering', () => {
  assert.match(page, /const visibleMachineGroups = computed/)
  assert.match(page, /machineCapabilityGroupKey/)
  assert.match(page, /supported_process_display/)
  assert.match(page, /PROCESS_SORT_ORDER/)
  assert.match(page, /v-for="group in visibleMachineGroups"/)
  assert.match(page, /v-for="machine in group\.machines"/)
  assert.match(page, /localeCompare\(right\.name, 'zh-CN', \{ numeric: true \}\)/)
})

test('machine personnel labels open the worker replacement flow', () => {
  assert.match(page, /machine-worker-click/)
  assert.match(page, /openWorkerReplacement\(machine\)/)
  assert.match(page, /workerReplacementCandidates/)
  assert.match(page, /replacement_worker_codes/)
  assert.match(page, /保存人员绑定/)
})

test('machine task swap protects unsupported or locked targets before creating drafts', () => {
  assert.match(page, /function targetCapabilityReason/)
  assert.match(page, /function taskDisabledReason/)
  assert.match(page, /taskIsOutsourced/)
  assert.match(page, /taskHasStarted/)
  assert.match(page, /requiresLocalReplan/)
})
