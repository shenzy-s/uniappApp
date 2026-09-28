import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/scheduling/resource/worker-coverage/index.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../api/scheduling/workerConfig.js', import.meta.url), 'utf8')
const schedulingApi = readFileSync(new URL('../pages/scheduling/api/scheduling/workerConfig.js', import.meta.url), 'utf8')

test('人员排班汇总卡提供编辑入口并定位当前日期明细', () => {
  assert.match(page, /activeTab === 'workerShifts'/)
  assert.match(page, /editWorkerShiftSummary\(item\)/)
  assert.match(page, /range_edit: true/)
  assert.match(page, /worker_shift_ids: workerRows\.map/)
  assert.match(page, /start_date: String\(item\.range_start/)
  assert.match(page, /end_date: String\(item\.range_end/)
})

test('人员排班编辑继续使用更新接口并刷新列表', () => {
  assert.match(page, /activeTab\.value === 'workerShifts' && formMode\.value === 'edit'/)
  assert.match(page, /workerConfigApi\.updateRange\(payload\)/)
  assert.match(page, /workerConfigApi\.update\(activeTab\.value, payload\)/)
  assert.match(page, /await reloadData\(\)/)
  assert.match(api, /worker-shifts\/range\//)
})

test('新增人员排班弹窗同步 Web 端能力筛选和对应设备配置', () => {
  assert.match(page, /人员班组只用于带出默认班次，仍可手工改选其他班次模板。/)
  assert.match(page, /openOptionPicker\('capability'\)/)
  assert.match(page, /不选择能力时显示全部人员/)
  assert.match(page, /<text>对应设备<\/text>/)
  assert.match(page, /设备按所选人员能力过滤；跨白班、晚班的工序需要分别为两个班次人员绑定同一设备。/)
  assert.match(page, /openWorkerMultiPicker\('assignment'\)/)
  assert.match(page, /workerOptions = computed\(\(\) =>[\s\S]*form\.value\.capability_code/)
  assert.match(page, /delete payload\.capability_code/)
})

test('人员排班汇总卡支持按 Web 端语义删除该人员全部排班', () => {
  assert.match(page, /@click="removeWorkerShiftGroup\(item\)"/)
  assert.match(page, /:disabled="!item\.worker_shift_ids\?\.length \|\| batchDeletingWorkerShifts"/)
  assert.match(page, /const batchDeletingWorkerShifts = ref\(false\)/)
  assert.match(page, /function normalizeWorkerShiftIds\(value\)/)
  assert.match(page, /确认删除 \$\{workerName\} 的全部 \$\{workerShiftIds\.length\} 条排班？将同步删除关联设备分配。/)
  assert.match(page, /workerConfigApi\.removeWorkerShifts\(workerShiftIds\)/)
  assert.match(page, /await reloadData\(\)/)
  for (const source of [api, schedulingApi]) {
    assert.match(source, /removeWorkerShifts\(workerShiftIds = \[\]\)/)
    assert.match(source, /worker-shifts\/batch\//)
    assert.match(source, /worker_shift_ids: workerShiftIds/)
  }
})

test('人员排班备注位于来源下方的独立全宽卡片', () => {
  assert.match(page, /\{ label: '来源', value: displayText\(item\.source_type_summary\), wide: true \},\s*\{ label: '备注', value: displayText\(item\.remark_summary, '暂无备注'\), muted: .*?, wide: true \}/)
  assert.match(page, /<text v-if="activeTab !== 'workerShifts'">\{\{ rowRemark\(item\) \}\}<\/text>/)
  assert.match(page, /'actions-only': activeTab === 'workerShifts'/)
  assert.match(page, /\.card-footer\.actions-only \{ justify-content:flex-end; \}/)
})

test('排班编辑备注仅显示一条滚动条且滚到底部保留完整内容', () => {
  assert.match(page, /activeTab === 'workerShifts' && formMode === 'edit'/)
  assert.match(page, /class="text-input remark-input"/)
  assert.doesNotMatch(page, /auto-height/)
  assert.match(page, /\.text-input\.remark-input \{ display:block; width:100%; min-width:0; min-height:160rpx !important; height:160rpx !important; padding:0;.*overflow:hidden !important;/)
  assert.match(page, /\.text-input\.remark-input :deep\(\.uni-textarea-wrapper\) \{ overflow:hidden; \}/)
  assert.match(page, /\.text-input\.remark-input :deep\(\.uni-textarea-textarea\) \{ height:100%; padding:14rpx 18rpx 28rpx; box-sizing:border-box; overflow-y:auto; scroll-padding-bottom:28rpx; \}/)
  assert.match(page, /\.text-input\.remark-input :deep\(\.uni-textarea-placeholder\) \{ padding:14rpx 18rpx; box-sizing:border-box; \}/)
  assert.match(page, /<scroll-view\s+class="form-body"\s+:scroll-y="activeTab === 'workerShifts'"\s+:show-scrollbar="false"/)
  assert.match(page, /<button class="submit-btn"[\s\S]*?<\/scroll-view>\s*<\/view>\s*<\/uni-popup>/)
  assert.match(page, /\.popup-panel \{ max-height:88vh;.*scrollbar-width:none; \}/)
  assert.match(page, /\.popup-panel::-webkit-scrollbar \{ width:0; height:0; \}/)
  assert.match(page, /'worker-shift-form': activeTab === 'workerShifts'/)
  assert.match(page, /\.worker-shift-form \{ display:flex; flex-direction:column; overflow:hidden; \}/)
  assert.match(page, /\.worker-shift-form \.form-body \{ flex:1; min-height:0; overflow:hidden;/)
  assert.match(page, /\.worker-shift-form \.form-body::-webkit-scrollbar \{ width:0; height:0; \}/)
})
