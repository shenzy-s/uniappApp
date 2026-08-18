import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pageSource = readFileSync(new URL('../pages/design/order/index.vue', import.meta.url), 'utf8')

test('设计订单移动端同步网页端物料图纸字段和展示规则', () => {
  assert.match(pageSource, /drawingStatus: item\.drawingStatus \?\? item\.drawing_status/)
  assert.match(pageSource, /drawingStatusLabel: item\.drawingStatusLabel \?\? item\.drawing_status_label/)
  assert.match(pageSource, /drawingAccessStatus: item\.drawingAccessStatus \?\? item\.drawing_access_status/)
  assert.match(pageSource, /drawingPreviewUrl: item\.drawingPreviewUrl \?\? item\.drawing_preview_url/)
  assert.match(pageSource, /drawingDownloadUrl: item\.drawingDownloadUrl \?\? item\.drawing_download_url/)
  assert.match(pageSource, /drawingFileName: item\.drawingFileName \?\? item\.drawing_file_name/)
  assert.match(pageSource, /<drawing-preview-dialog ref="drawingPreviewDialog" \/>/)
  assert.match(pageSource, /v-if="!isSteelOrderDetail" class="material-drawing"/)
  assert.match(pageSource, /@click\.stop="previewDrawing\(item\)"/)
  assert.match(pageSource, /@click\.stop="downloadDrawing\(item\)"/)
  assert.match(pageSource, /function drawingCanAccess\(item = \{\}\)/)
  assert.match(pageSource, /const accessStatus = trimText\(item\.drawingAccessStatus\)/)
  assert.match(pageSource, /if \(accessStatus === 'unavailable'\) return false/)
})

test('设计订单图纸预览下载复用跨平台鉴权和持久化工具', () => {
  assert.match(pageSource, /fetchDrawingBlob\(url\)/)
  assert.match(pageSource, /drawingContentTypeIsImage/)
  assert.match(pageSource, /isDxfText\(dxfText\)/)
  assert.match(pageSource, /Authorization: `Bearer \$\{token\}`/)
  assert.match(pageSource, /persistDownloadedFile\(/)
  assert.match(pageSource, /notifyPersistedDownload\(saved, fileName\)/)
  assert.match(pageSource, /openPersistedDownload\(saved\)/)
})
