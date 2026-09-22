import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
}

const rootUploadApi = read('api/design/upload.js')
const subpackageUploadApi = read('pages/design/api/design/upload.js')
const sessionHelper = read('pages/design/utils/designUploadSession.js')
const uploadPage = read('pages/design/upload/index.vue')
const designerPage = read('pages/design/aiConversation/index.vue')
const managerPage = read('pages/design/managerAiConversation/index.vue')
const progressHelper = read('pages/design/utils/designUploadProgress.js')
const progressCard = read('pages/design/components/DesignUploadProgressCard.vue')
const designerApi = read('api/design/aiConversation.js')
const managerApi = read('api/design/managerAiConversation.js')
const approvalHelper = read('pages/design/utils/designApproval.js')

test('design upload session APIs cover async drawing, result, approval, and rematch routes', () => {
  const normalizeAdapterPath = (source) => source.replace(
    "from './uploadFileCompat'",
    "from '../../utils/uploadFileCompat'",
  )

  assert.equal(normalizeAdapterPath(subpackageUploadApi), normalizeAdapterPath(rootUploadApi))
  for (const source of [rootUploadApi, subpackageUploadApi]) {
    assert.match(source, /\/design\/upload\/session\/\$\{encodeURIComponent\(sessionId\)\}\/drawing-status/)
    assert.match(source, /\/design\/upload\/session\/\$\{encodeURIComponent\(sessionId\)\}\/result/)
    assert.match(source, /\/design\/upload\/session\/\$\{encodeURIComponent\(sessionId\)\}\/approval-launch-config/)
    assert.match(source, /\/design\/upload\/session\/\$\{encodeURIComponent\(sessionId\)\}\/rematch-no-drawing/)
  }
})

test('async drawing helper does not treat queued work as a final upload result', () => {
  assert.match(sessionHelper, /export function normalizeDesignUploadSessionId\(value\)/)
  assert.match(sessionHelper, /if \(!\/\^\\d\+\$\/.test\(text\)\) return ''/)
  assert.match(sessionHelper, /normalizeDesignUploadSessionId\(object\.sessionId \?\? object\.session_id\)/)
  assert.match(sessionHelper, /const id = normalizeDesignUploadSessionId\(uploadSessionId\)/)
  assert.doesNotMatch(sessionHelper, /firstText\(object\.sessionId, object\.session_id\)/)
  assert.match(sessionHelper, /state !== 'processing' && state !== 'pending' && state !== 'queued'/)
  assert.match(sessionHelper, /const DRAWING_PROCESSING_STATES = new Set\(/)
  assert.match(sessionHelper, /'drawing_processing'/)
  assert.match(sessionHelper, /export function designUploadStatusIsProcessing\(/)
  assert.match(sessionHelper, /export function designUploadHasDrawingStatus\(source\)/)
  assert.match(sessionHelper, /getDesignUploadResult\(id\)/)
  assert.match(sessionHelper, /drawing_processing_message, '图纸处理失败'/)
  assert.match(sessionHelper, /getDesignUploadResult\(id\)[\s\S]*?resultResponse\?\.code/)
  assert.match(sessionHelper, /options\.onStatus\?\./)
  assert.match(sessionHelper, /options\.onResult\?\./)
})

test('AI conversations keep refreshing while Agent drawing processing is active', () => {
  assert.match(sessionHelper, /export async function waitForDesignAgentSessionUploadCompletion\(/)
  assert.match(sessionHelper, /const interval = Math\.max\(Number\(options\.interval\) \|\| 2000, 250\)/)
  assert.match(sessionHelper, /latestState\.procurement_design_import \|\| latestState\.procurementDesignImport/)
  assert.match(sessionHelper, /status !== 'drawing_processing'/)
  assert.match(sessionHelper, /isCurrent\(\)/)
  assert.match(sessionHelper, /catch \(error\) \{\s*options\.onError\?\.\(error\)\s*continue/)
  for (const page of [designerPage, managerPage]) {
    assert.match(page, /function wait\(ms\)/)
    assert.match(page, /waitForDesignAgentSessionUploadCompletion/)
    assert.match(page, /interval: 2000/)
    assert.match(page, /maxAttempts: 300/)
    assert.match(page, /function stopDesignImportSessionPolling\(\)/)
    assert.match(page, /onHide\(\(\) => \{\s*stopDesignImportSessionPolling\(\)/)
    assert.match(page, /onUnload\(\(\) => \{\s*stopDesignImportSessionPolling\(\)/)
  }
})

test('无图重新匹配兼容排队返回并恢复三处轮询', () => {
  assert.match(sessionHelper, /export function designUploadRematchQueued\(/)
  assert.match(sessionHelper, /object\.rematchQueued \?\? object\.rematch_queued/)
  assert.match(sessionHelper, /export function designUploadRematchIsProcessing\(/)
  assert.match(uploadPage, /designUploadRematchIsProcessing\(data\)[\s\S]*?startDrawingStatusPolling\(currentCard\.sessionId\)/)
  for (const page of [designerPage, managerPage]) {
    assert.match(page, /designUploadRematchIsProcessing\(result\)[\s\S]*?drawingProcessingStatus: 'processing'/)
    assert.match(page, /startDesignImportSessionPolling\(sessionId\.value, \{ startedAfterEventSeq \}\)/)
  }
})

test('设计员和设计主管 AI 共用 Web 四阶段进度、事件边界和结果去重契约', () => {
  for (const page of [designerPage, managerPage]) {
    assert.match(page, /DesignUploadProgressCard/)
    assert.match(page, /beginDesignUploadProgress\(.*file\.name\)/)
    assert.match(page, /startedAfterEventSeq: designUploadLatestEventSeq\(sessionState\.value\)/)
    assert.match(page, /finishDesignUploadProgress\(sessionId\.value, 'failed'/)
    assert.match(page, /designUploadResultHoldAfterSeq/)
    assert.match(page, /widgetIsDeduplicated\(widget\)/)
    assert.match(page, /moldRepairResultWidgetKey\(widget\)/)
  }
  for (const step of ['正在上传修改图纸', '正在识别变更图框', '正在拆分并匹配正式零件图', '正在生成候选图及审批']) {
    assert.match(progressHelper, new RegExp(step))
  }
  assert.match(progressHelper, /eventSequence/)
  assert.match(progressHelper, /DESIGN_UPLOAD_COMPLETION_DISPLAY_MS = 480/)
  assert.match(progressCard, /progress\.state === 'completed'/)
  assert.match(progressCard, /progress\.state === 'failed'/)
})

test('standalone upload page guards processing state and clears polling', () => {
  assert.match(uploadPage, /import \{ computed, onBeforeUnmount, reactive, ref, watch \} from 'vue'/)
  assert.match(uploadPage, /function stopAllDrawingStatusPolling\(\)/)
  assert.match(uploadPage, /new Set\(\[\.\.\.drawingStatusTimers\.keys\(\), \.\.\.drawingStatusRequests\]\)/)
  assert.match(uploadPage, /function clearResult\(\) \{\s*stopAllDrawingStatusPolling\(\)/)
  assert.match(uploadPage, /onBeforeUnmount\(\(\) => \{\s*stopAllDrawingStatusPolling\(\)/)
  assert.match(uploadPage, /applyCard\(next, \{ reprice: false \}\)/)
  assert.match(uploadPage, /getSessionApprovalLaunchConfig\(currentCard\.sessionId/)
  assert.match(uploadPage, /rematchNoDrawing\(currentCard\.sessionId\)/)
  assert.match(uploadPage, /currentCard\.drawingProcessing/)
})

test('stock prepare uploads stay outside drawing processing and preview actions', () => {
  assert.match(uploadPage, /!isStockPrepareSheetType\(sheetType\) && canPreviewDrawing\(item\)/)
  assert.match(uploadPage, /const drawingProcessing = isStockPrepareSheetType\(normalizedSheetType\)\s*\? false\s*:\s*designUploadDrawingProcessing\(rawSource\)/)
  assert.match(uploadPage, /drawingProcessingStatus: isStockPrepareSheetType\(normalizedSheetType\)\s*\? 'completed'/)
  assert.match(designerPage, /function designImportIsProcessing\(interaction\) \{\s*if \(isStockPrepareSheetType\(designImportSheetType\(interaction\)\)\) return false/)
  assert.match(designerPage, /const drawingProcessing = isStockPrepareSheetType\(sheetType\)\s*\? false\s*:\s*designUploadDrawingProcessing\(\{ \.\.\.data, parseResult \}\)/)
  assert.match(designerPage, /drawingProcessingStatus: isStockPrepareSheetType\(sheetType\)\s*\? 'completed'/)
})

test('mobile confirm-import payload matches the strict Web request contract', () => {
  const submitImport = uploadPage.match(/async function submitImport\([\s\S]*?\n}\n\nfunction resolveDesignApprovalProcessCode/)?.[0]
  assert.ok(submitImport)
  assert.match(submitImport, /allowDuplicate = false/)
  assert.match(submitImport, /allowDuplicate,/)
  assert.doesNotMatch(submitImport, /totalQuantity:/)
  assert.doesNotMatch(submitImport, /approverOverrides/)
  assert.match(uploadPage, /const success = await submitImport\(\{ allowDuplicate: allowDuplicateImport\.value \}\)/)
  assert.match(uploadPage, /allowDuplicateImport\.value = true/)
})

test('completed drawing uploads restore importability and clear the processing notice', () => {
  assert.match(
    uploadPage,
    /const completed = normalizeCard\([\s\S]*?drawingProcessingStatus: 'completed',[\s\S]*?drawingProcessingMessage: '',[\s\S]*?parseCanImport: true,[\s\S]*?statusText: '',/
  )
  assert.match(
    uploadPage,
    /if \(parsedCard\.drawingProcessing && !isStockPrepareSheetType\(parsedCard\.sheetType\)\) \{\s*applyCard\(parsedCard\)\s*startDrawingStatusPolling\(parsedCard\.sessionId\)/
  )
  assert.match(
    uploadPage,
    /applyCard\(\{[\s\S]*?drawingRematching: false,[\s\S]*?drawingProcessing: false,[\s\S]*?drawingProcessingMessage: '',[\s\S]*?canImport: Boolean\(data\.canImport \?\? data\.can_import\)/
  )
})

test('mobile upload exposes the same staged drawing progress as Web', () => {
  assert.match(uploadPage, /const DRAWING_PHASE_PERCENT = \{/)
  assert.match(uploadPage, /const DRAWING_PROGRESS_STEPS = \[/)
  assert.match(uploadPage, /showDrawingProgress/)
  assert.match(uploadPage, /drawing-progress-fill/)
  assert.match(uploadPage, /drawingProgressStepState\(index\)/)
  assert.match(uploadPage, /processingPhase: source\.processingPhase \?\? source\.processing_phase \?\? source\.phase/)
})

test('mobile upload keeps polling when the final-result endpoint is still processing', () => {
  assert.doesNotMatch(uploadPage, /clearDrawingStatusTimer\(id\)/)
  assert.match(uploadPage, /if \(designUploadStatusIsProcessing\(result\)\) \{[\s\S]*?return\n    \}/)
  assert.match(uploadPage, /const completed = normalizeCard\([\s\S]*?progressPercent: 100/)
  assert.match(uploadPage, /const checked = await validateCurrentCard\(completed\)/)
  assert.match(uploadPage, /stopDrawingStatusPolling\(id\)\n    const checked/)
})

test('designer and manager AI flows wait for the same upload session contract', () => {
  for (const page of [designerPage, managerPage]) {
    assert.match(page, /extractDesignUploadSessionId/)
    assert.match(page, /waitForDesignAgentSessionUploadCompletion/)
    assert.match(page, /waitForDesignUploadCompletion/)
    assert.match(page, /waitForDesignUploadCompletion\(/)
    assert.match(page, /getDesignUploadApprovalLaunchConfig\(/)
    assert.match(page, /rematchDesignImportNoDrawing\(/)
    assert.match(page, /designImportIsProcessing\(/)
    assert.match(page, /supplier_id:/)
    assert.match(page, /supplier_name:/)
    assert.match(page, /supplier_source:/)
    assert.match(page, /final_price_source:/)
    assert.match(page, /attached_square_price_coverage:/)
    assert.match(page, /const uploadSessionId = extractDesignUploadSessionId\(\{ \.\.\.data, parseResult \}\)/)
    assert.match(page, /duplicateUpload: Boolean\(data\.duplicateUpload/)
    assert.match(page, /launchConfigs: data\.launchConfigs/)
    assert.match(page, /normalizeDesignApprovalConfig/)
    assert.match(page, /designApprovalNodeCandidates/)
    assert.match(page, /resolvedAssigneeUsers|designApprovalFixedUserText/)
    assert.doesNotMatch(page, /\/design\/upload\/(?:standard|misumi)-drawing-preview/)
  }
})

test('shared approval adapter preserves ERP names and hides machine codes', () => {
  assert.match(approvalHelper, /user\.nickName/)
  assert.match(approvalHelper, /node\.resolvedAssigneeUsers/)
  assert.match(approvalHelper, /label: displayName \|\| '姓名未返回'/)
  assert.match(approvalHelper, /pending_supplier_collaboration: '待采购发起'/)
  assert.match(approvalHelper, /return \/\^\[a-z\]/)
})

test('AI APIs expose status, final result, session approval, and no-drawing rematch methods', () => {
  for (const source of [designerApi, managerApi]) {
    assert.match(source, /getDesignUploadDrawingStatus\(/)
    assert.match(source, /getDesignUploadResult\(/)
    assert.match(source, /getDesignUploadApprovalLaunchConfig\(/)
    assert.match(source, /rematchDesignUploadNoDrawing\(/)
    assert.match(source, /\/design\/upload\/session\/\$\{encodeURIComponent\(uploadSessionId\)\}\/(?:drawing-status|result|approval-launch-config|rematch-no-drawing)/)
  }
})
