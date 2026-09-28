import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const page = read('pages/production/aiConversation/index.vue')
const api = read('api/production/plannerAiConversation.js')
const packageApi = read('pages/production/api/production/plannerAiConversation.js')
const uploader = read('utils/uploadFileCompat.js')

test('production planner accepts multiple cost sheets in one workbench upload', () => {
  assert.match(page, /const COST_SHEET_MAX_SELECT_COUNT = 20/)
  assert.match(page, /const allowMultiple = true/)
  assert.match(page, /uploadCostSheetFilesAsSingleChat\(uploadFiles, content\)/)
  assert.match(page, /const displayName = `核算清单批次（\$\{uploadFiles\.length\}份）`/)
  assert.match(page, /normalizeList\(data\.batchPreviews\)/)
  assert.match(page, /const directSheets = normalizeList\(source\.sheets/)
  assert.match(page, /const batchSheets = fileSources\.flatMap/)
})

test('production planner sends a cost-sheet batch with repeated files multipart fields', () => {
  for (const source of [api, packageApi]) {
    assert.match(source, /async inspectCostSheet\(sessionId, filePath, options = \{\}\)/)
    assert.match(source, /const files = Array\.isArray\(filePath\) \? filePath : \[\]/)
    assert.match(source, /caigouUploadFiles\(\{[\s\S]*?name: 'files'/)
    assert.match(source, /files: uploadItems\.map\(\(file\) => \(\{ name, uri: file\.filePath, file: file\.file \}\)\)/)
  }
})

test('App-plus multipart uploader attaches every selected file', () => {
  assert.match(uploader, /export function uploadMultipartFiles\(/)
  assert.match(uploader, /for \(const file of uploadFiles\)/)
  assert.match(uploader, /task\.addFile\(path, \{[\s\S]*?key: name \|\| 'files'/)
})

test('production planner uses the reference receipt card actions', () => {
  const receiptListStart = page.indexOf('class="cost-sheet-result-receipt-list"')
  const receiptListEnd = page.indexOf('<view v-else-if="message.costSheetPreplanResult"', receiptListStart)
  assert.ok(receiptListStart >= 0)
  assert.ok(receiptListEnd > receiptListStart)
  const receiptList = page.slice(receiptListStart, receiptListEnd)
  assert.doesNotMatch(receiptList, /人员与设备检查/)
  assert.match(receiptList, /预排产明细与处理详情/)
  assert.match(receiptList, /确认委外与转正式排产/)
  assert.match(receiptList, /个预排产工单/)
  assert.match(page, /const generatedCount = costSheetOptionalCount\(summary, 'generatedPreplanCount', 'generated_preplan_count'\) \?\? generated\.length/)
  assert.doesNotMatch(page, /预排产生成', value: costSheetCount\(summary, 'generatedPreplanCount', 'generated_preplan_count'\) \|\| generated\.length/)
})

test('production planner keeps automatic preplanning on the preview card', () => {
  const previewDialogStart = page.indexOf('class="preview-dialog-foot"')
  const previewDialogEnd = page.indexOf('<uni-popup ref="costSheetDueDialog"', previewDialogStart)
  const previewDialog = page.slice(previewDialogStart, previewDialogEnd)
  const canLaunch = page.slice(page.indexOf('function costSheetCanLaunchPreplan'), page.indexOf('function costSheetPreviewMoldDueTimes'))
  const launch = page.slice(page.indexOf('async function launchCostSheetAutoPreplan'), page.indexOf('function costSheetPreviewSummary'))
  const preflight = launch.slice(0, launch.indexOf('if (costSheetLaunching.value) return'))

  assert.ok(previewDialogStart >= 0)
  assert.ok(previewDialogEnd > previewDialogStart)
  assert.doesNotMatch(previewDialog, /launchCostSheetAutoPreplan/)
  assert.match(canLaunch, /firstText\(preview\.uploadId, preview\.upload_id\)/)
  assert.doesNotMatch(canLaunch, /preview\.id/)
  assert.match(launch, /closeCostSheetPreview\(\)/)
  assert.match(launch, /moldDueOverrides: costSheetPreviewMoldDueTimes\(preview\)/)
  assert.match(launch, /请先在提前零件委外卡片中设置模具交期/)
  assert.match(launch, /meta: '核算清单预排产'/)
  assert.doesNotMatch(preflight, /openCostSheetPreview\(preview\)/)
})

test('production planner confirms all due dates before allowing part outsourcing', () => {
  const previewDialogStart = page.indexOf('class="preview-dialog-foot"')
  const previewDialogEnd = page.indexOf('<uni-popup ref="costSheetDueDialog"', previewDialogStart)
  const previewDialog = page.slice(previewDialogStart, previewDialogEnd)
  const confirmation = page.slice(page.indexOf('function costSheetDueConfirmationPayload'), page.indexOf('async function launchSelectedCostSheetOutsource'))
  const outsource = page.slice(page.indexOf('async function launchSelectedCostSheetOutsource'), page.indexOf('function costSheetVisibleColumns'))

  assert.match(previewDialog, /@click="confirmCostSheetDueTimes"/)
  assert.match(previewDialog, /委外（\{\{ costSheetSelectedPartKeys\.length \}\}）/)
  assert.match(previewDialog, /!costSheetDueTimesConfirmed/)
  assert.match(confirmation, /saveCostSheetDueTimes\(sessionId\.value, uploadId, payload\)/)
  assert.match(confirmation, /partOutsourceDueTimes\[partKey\] = outsourceDueTime/)
  assert.match(outsource, /请先点击“确认交期”/)
  assert.match(outsource, /moldDueTimes: costSheetMoldDueTimes\.value/)
  assert.match(packageApi, /async saveCostSheetDueTimes\(sessionId, uploadId, options = \{\}\)/)
  assert.match(packageApi, /\/production\/cost-sheet\/staged\/\$\{encodeURIComponent\(uploadId\)\}\/due-times/)
})
