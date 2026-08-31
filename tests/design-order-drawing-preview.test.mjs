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
  assert.match(pageSource, /v-if="showMaterialDrawing\(item\)" class="material-drawing"/)
  assert.match(pageSource, /@click\.stop="previewDrawing\(item\)"/)
  assert.match(pageSource, /@click\.stop="downloadDrawing\(item\)"/)
  assert.match(pageSource, /function drawingCanAccess\(item = \{\}\)/)
  assert.match(pageSource, /function drawingAccessStatusValue\(item = \{\}\)/)
  assert.match(pageSource, /return trimText\(item\.drawingAccessStatus\)\.toLowerCase\(\)/)
  assert.match(pageSource, /\['has_drawing', 'available', 'ready', 'true', '1', '有图'\]\.includes\(drawingStatus\)/)
  assert.match(pageSource, /if \(accessStatus === 'unavailable'\) return false/)
  assert.match(pageSource, /DRAWING_ACCESS_DENIED_STATUSES\.includes\(accessStatus\)/)
  assert.match(pageSource, /'blocked'/)
  assert.match(pageSource, /'not_allowed'/)
  assert.match(pageSource, /'false'/)
  assert.match(pageSource, /'0'/)
  assert.match(pageSource, /if \(drawingIsUnavailable\(item\)\) return '图纸不可用'/)
  assert.match(pageSource, /hasStatus: Boolean\(/)
})

test('设计订单详情展示 Web 请购字段并保留草稿转换信息', () => {
  for (const label of ['请购信息', '设计员', '提交日期', '交期', '请购原因', '备注', '已转请购单']) {
    assert.match(pageSource, new RegExp(label))
  }
  for (const field of [
    'designerAccount',
    'designerName',
    'submitDate',
    'designOrderTypeLabel',
    'expectedDate',
    'purchaseReasonLabel',
    'convertedRequestId',
    'convertedRequestNo',
  ]) {
    const snakeCase = field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
    assert.match(pageSource, new RegExp(`${field}: source\\.${field} \\?\\? source\\.${snakeCase}`))
  }
  assert.match(pageSource, /remark: source\.remark \?\? ''/)
})

test('设计订单详情错误和空响应显示可重试状态且阻止业务操作', () => {
  assert.match(pageSource, /v-else-if="detailLoadError" class="detail-load-error"/)
  assert.match(pageSource, /@click="retryDetail">重新加载<\/button>/)
  assert.match(pageSource, /function isDetailPayload\(value\)/)
  assert.match(pageSource, /throw new Error\('详情接口未返回有效数据，请重试'\)/)
  assert.match(pageSource, /detailLoadError\.value = orderFailureMessage\(response, '加载设计订单详情失败'\)/)
  assert.match(pageSource, /detailLoadError\.value = error\?\.message \|\| '加载设计订单详情失败，请重试'/)
  assert.match(pageSource, /!detailLoading && !detailLoadError && canShowApproveButton/)
  assert.match(pageSource, /async function retryDetail\(\)/)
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
