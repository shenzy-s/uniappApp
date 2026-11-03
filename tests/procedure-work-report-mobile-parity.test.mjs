import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const listPage = readFileSync(
  new URL('../pages/work-report/index.vue', import.meta.url),
  'utf8',
)
const detailPage = readFileSync(
  new URL('../pages/work-report/order-detail.vue', import.meta.url),
  'utf8',
)
const api = readFileSync(
  new URL('../pages/work-report/api/work/workReport.js', import.meta.url),
  'utf8',
)

test('procedure work report uses the dashboard query filters and mold grouping on mobile', () => {
  assert.match(listPage, /未来排产工单/)
  assert.match(listPage, /mold_business_type: moldBusinessType\.value/)
  assert.match(listPage, /params\.search = keyword/)
  assert.match(listPage, /const moldGroups = computed/)
  assert.match(listPage, /function buildMoldGroups\(rows = \[\]\)/)
  assert.match(listPage, /const operationRows = filteredRows\.value\.slice\(\(pageNo - 1\) \* pageSize, pageNo \* pageSize\)/)
  assert.match(listPage, /:default-page-size="10"/)
  assert.match(listPage, /isMoldGroupCollapsed/)
  assert.match(listPage, /openMoldDueEditor\(group\)/)
  assert.match(listPage, /openMoldPreview\(group\)/)
  assert.match(listPage, /ref="orderDetailPopup" type="bottom"/)
  assert.match(listPage, /function openOrderDetail\(item\)/)
  assert.match(listPage, /orderDetailPopup\.value\?\.open\(\)/)
  assert.match(listPage, /class="order-detail-sheet"/)
  assert.match(listPage, />工序信息</)
  assert.match(listPage, />时间信息</)
  assert.match(listPage, />对应人员</)
  assert.doesNotMatch(listPage, /navigateTo\(\{ url: '\/pages\/work-report\/order-detail' \}\)/)
  assert.match(listPage, /changeDashboardMoldDueAndReplan/)
  assert.match(listPage, /class="mold-form-row"/)
  assert.match(listPage, /class="mold-form-row required"/)
  assert.match(listPage, /class="popup-close mold-due-close"/)
  assert.match(listPage, /确认后立即重排：物料齐套从当前确认时间正排/)
  assert.match(listPage, /ref="moldPreviewPopup" type="bottom"/)
  assert.match(listPage, /class="popup-close preview-close-button"/)
  assert.match(listPage, /moldPreviewPopup[\s\S]*type="closeempty" size="24" color="#64748b"/)
  assert.match(listPage, />已排未开工</)
  assert.match(listPage, /preview-order-card/)
  assert.match(listPage, /preview-order-grid/)
  assert.doesNotMatch(listPage, /preview-table-row preview-table-head/)
  assert.match(listPage, /notStartedCount/)
  assert.match(listPage, /模具号：\{\{ group\.moldCode \}\}/)
  assert.match(listPage, />项目编号</)
  assert.match(listPage, />零件编号</)
  assert.match(listPage, />面别明细</)
  assert.match(listPage, /操作：\{\{ optionEntryText\(item\) \}\}/)
  assert.match(listPage, /class="delay-tag overdue-tag"/)
  assert.match(listPage, /class="delay-tag delayed-tag"/)
  assert.match(listPage, /const ROW_ACTIONS = \[/)
  assert.match(listPage, /type: 'start', label: '开始'/)
  assert.match(listPage, /type: 'sendback', label: '派回'/)
  assert.match(listPage, /type: 'complete', label: '完成'/)
  assert.match(listPage, /type: 'cancel', label: '取消'/)
  assert.match(listPage, /type: 'pause', label: '暂停'/)
  assert.match(listPage, /async function runRowAction/)
  assert.match(listPage, /function handleRowActionClick/)
  assert.match(listPage, /function actionDisabledReason/)
  assert.match(listPage, /toast\.showToast\(actionDisabledReason\(row, actionType\)\)/)
  assert.match(listPage, /当前工序未开始，不能派回/)
  assert.match(listPage, /请先开始当前工序，再执行完成操作/)
  assert.match(listPage, /inline-action-button\.is-disabled/)
  assert.match(listPage, /runDashboardOrderAction\(actionPayload/)
  assert.match(listPage, /共料属性/)
  assert.match(listPage, /sharedMaterialLabel/)
  assert.match(listPage, /startBlockReason/)
  assert.match(api, /changeDashboardMoldDueAndReplan/)
  assert.match(api, /\/scheduling\/api\/dashboard\/mold-due-replan\//)
})

test('procedure work report preserves dashboard status and action rules in the mobile detail view', () => {
  assert.match(detailPage, /outsource_in_progress/)
  assert.match(detailPage, /sharedMaterialLabel/)
  assert.match(detailPage, /row\.startBlocked \|\| row\.previousOperationCompleted === false/)
  assert.match(detailPage, /outsourceReadyToComplete/)
  assert.match(detailPage, /共料属性/)
  assert.match(detailPage, /search: order\.reference/)
  assert.doesNotMatch(detailPage, /\{ type: 'quality', label: '质检'/)
})
