import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

function read(path) {
  return readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
}

const uploadPage = read('pages/design/upload/index.vue')
const progressCard = read('pages/design/components/DesignUploadProgressCard.vue')
const designerPage = read('pages/design/aiConversation/index.vue')
const managerPage = read('pages/design/managerAiConversation/index.vue')

test('mobile mold repair result exposes the latest Web approval summary', () => {
  for (const field of [
    'approvalBatchId',
    'approvalStatus',
    'approvalBatches',
    'canSubmitApproval',
    'workflowInstanceId',
    'summaryAdd',
    'summaryDelete',
    'repairPartStatusLabel',
    'repairPartStatusDescription',
  ]) {
    assert.match(uploadPage, new RegExp(field), 'missing mobile repair field: ' + field)
  }
  assert.match(uploadPage, /inbound_blocked/)
  assert.match(uploadPage, /repairApprovalNextActionText/)
  assert.match(uploadPage, /\u5de5\u4f5c\u6d41\u5b9e\u4f8b\uff1a/)
  assert.match(uploadPage, /\u672a\u67e5\u8be2\u5230\u5f53\u524d\u72b6\u6001/)
  assert.match(uploadPage, /\u72b6\u6001\u8bf4\u660e\uff1a/)
  assert.match(uploadPage, /\u4e0a\u4f20\u540e\u4ec5\u767b\u8bb0\u5f02\u5e38/)
  assert.match(uploadPage, /\u56fe\u7eb8\u5904\u7406\u672a\u5b8c\u6210/)
})

test('design AI upload previews keep image-only Agent behavior', () => {
  for (const page of [designerPage, managerPage]) {
    assert.match(page, /allowCadPreview = true/)
    assert.match(page, /allowCadPreview: false/)
    assert.match(page, /\u9884\u89c8\u56fe\u4e0d\u53ef\u7528\uff0c\u8bf7\u4e0b\u8f7d\u539f\u56fe\u67e5\u770b/)
    assert.match(page, /promptDesignImportDrawingDownload\(onDownload\)/)
    assert.match(page, /confirmText: '\u4e0b\u8f7d\u539f\u56fe'/)
    assert.match(page, /function designImportDrawingDownloadPath/)
    assert.match(page, /\/purchase\/drawing\/resource\/\$\{encodeURIComponent\(resourceId\)\}\/download/)
    assert.match(page, /\/entrust\/drawing\/download\/\$\{encodeURIComponent\(drawingId\)\}/)
    assert.match(page, /async function downloadDesignImportOriginalDrawing/)
    assert.match(page, /onDownload: downloadPath \? \(\) => downloadDesignImportOriginalDrawing\(row\) : null/)
    assert.match(page, /persistDownloadedFile\(\{ tempFilePath: filePath, fileName \}\)/)
  }
})

test('progress card uses the Web unfinished wording', () => {
  assert.match(progressCard, /\u56fe\u7eb8\u5904\u7406\u672a\u5b8c\u6210/)
  assert.doesNotMatch(progressCard, /\u56fe\u7eb8\u5904\u7406\u5931\u8d25/)
})
