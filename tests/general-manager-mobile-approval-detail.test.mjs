import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

function loadApprovalDetailExtractor(page) {
  const start = page.indexOf('function extractPriceApprovalState')
  const end = page.indexOf('function priceApprovalApiMessage', start)
  assert.notEqual(start, -1)
  assert.notEqual(end, -1)
  const source = page.slice(start, end)
  const record = (value) => value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return new Function('record', `${source}; return extractPriceApprovalDetail`)(record)
}

test('总经理审批工具、价格审批任务与对账任务按 Web 规则分流', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /function isApprovalWorkbenchCoveredTask/)
  assert.match(page, /domain === 'reconcile'\) return false/)
  assert.match(page, /taskType\.includes\('approval'\)/)
  assert.match(page, /\['purchase_price_approval', 'outsource_order', 'design_order'\]\.includes\(businessType\)/)
  assert.match(page, /function isErpPriceApprovalRoleTask/)
  assert.match(page, /activeTasks: dedupeReconcileRoleTasks\(directActive, 'general_manager'\)\.filter\(isActiveFinanceTask\)\.filter\(isGeneralManagerVisibleTask\)/)
  assert.match(page, /@click="openPriceApproval\(row\)"/)
  assert.match(page, /v-if="isErpPriceApprovalRoleTask\(item\)"/)
  assert.match(page, /@click="openPriceApproval\(item\)"/)
  assert.match(page, /@click\.stop="openStatement\(item\)"/)
})

test('总经理 ERP 审批详情消费通用流程与明细契约', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /approvalDetailWidget/)
  assert.match(page, /approvalWorkflowRows/)
  assert.match(page, /approvalBusinessDetailSections/)
  assert.match(page, /const detail = record\(state\.detail \|\| data\.detail \|\| payload\.detail\)/)
  assert.match(page, /\.\.\.detail,/)
  assert.match(page, /Object\.keys\(detailWidget\)\.length \? \{ detailWidget \}/)
  assert.match(page, /normalizeApprovalDetailActions/)
  assert.match(page, /values\.rejectSupported === true/)
  assert.match(page, /normalizeList\(actionField\?\.options\)/)
  assert.match(page, /businessType === 'design_order'[\s\S]*?return fields\s*\n\s*}\s*\n\s*return fields\.slice\(0, 8\)/)
  assert.match(page, /label: '审批流程'/)
  assert.match(page, /label: '当前节点'/)
  assert.match(page, /label: '发起人'/)
  assert.match(page, /label: '发起时间'/)
  assert.match(page, />流程节点</)
  assert.match(page, />审批记录</)
  assert.match(page, /class="erp-approval-detail-entry chairman-approval-detail-entry"/)
  assert.match(page, /class="chairman-approval-timeline"/)
  assert.match(page, /class="chairman-approval-node-rail"/)
  assert.match(page, /class="chairman-approval-node-person"/)
  assert.match(page, /approvalWorkflowPeopleList\(node\)/)
  assert.match(page, /approvalWorkflowTimeLabel\(node, index\)/)
  assert.match(page, /class="chairman-approval-node-comment"/)
  assert.match(page, /class="chairman-approval-comment-section"/)
  assert.match(page, /ref="priceApprovalMaterialPopup"/)
  assert.match(page, /function openPriceApprovalMaterialPopup/)
  assert.match(page, /v-for="\(section, sectionIndex\) in erpApprovalDetailSections"/)
  assert.match(page, /v-if="canRejectErpApproval"/)
  assert.match(page, /v-if="canApproveErpApproval"/)
  assert.match(page, /placeholder="请输入审批意见（选填）"/)
  assert.doesNotMatch(page, /驳回时请填写审批意见/)
  assert.match(page, /function erpApprovalDecision/)
  assert.match(page, /function approvalWorkflowPeopleList\(node = \{\}\)/)
  assert.match(page, /function approvalWorkflowIsSubmit\(node = \{\}\)/)
  assert.match(page, /nodeName: approvalWorkflowSubmitNodeName\(detail\)/)
  assert.match(page, /syntheticSubmitNode: true/)
  assert.match(page, /function approvalWorkflowSubmitNodeName\(detail = \{\}\)/)
  assert.match(page, /function approvalWorkflowTitle\(node = \{\}, index = -1\)/)
  assert.match(page, /index === 0 && \['提交', '发起'\]\.includes\(title\.trim\(\)\)/)
  assert.match(page, /function isErpApprovalSubmitted/)
  assert.match(page, /decision\.endsWith\('\.submitted'\)/)
  assert.match(page, /response\.code !== API_CODE_SUCCESS \|\| !isErpApprovalSubmitted\(response\)/)
  assert.match(page, /data\.assistant_message/)
  assert.match(page, /Promise\.allSettled\(\[loadPriceApprovalInbox\(\), loadRoleQueueTodo\(\), loadApprovalHistory\(\)\]\)/)
})

test('董事长审批明细不提供设计订单物料修改入口', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')
  const start = page.indexOf('ref="priceApprovalMaterialPopup"')
  const end = page.indexOf('ref="chairmanMaterialItemEditPopup"')
  const materialPopup = page.slice(start, end)

  assert.notEqual(start, -1)
  assert.notEqual(end, -1)
  assert.doesNotMatch(materialPopup, /chairmanMaterialItemEditable\(row\)/)
  assert.doesNotMatch(materialPopup, /chairman-material-action action-edit/)
  assert.doesNotMatch(materialPopup, /openChairmanMaterialItemEdit\(row\)/)
  assert.match(materialPopup, /chairmanDrawingCanPreview\(row\) \|\| chairmanDrawingCanDownload\(row\)/)
})

test('董事长物料明细可预览并下载有权限的图纸', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /<DrawingPreviewDialog ref="chairmanDrawingPreviewDialog"/)
  assert.match(page, /v-if="isApprovalDrawingField\(field\)"/)
  assert.match(page, /class="chairman-material-card-actions"/)
  assert.match(page, /class="chairman-material-action action-preview"/)
  assert.match(page, /class="chairman-material-action action-download"/)
  assert.match(page, /@click\.stop="previewChairmanDrawing\(row\)"/)
  assert.match(page, /@click\.stop="downloadChairmanDrawing\(row\)"/)
  assert.match(page, /function chairmanDrawingUrl/)
  assert.match(page, /fetchDrawingPreviewResource\(url, \{ label: '图纸加载失败', transport: 'agent' \}\)/)
  assert.match(page, /downloadDrawingFile\(url, \{ header: drawingAuthHeader\(\) \}\)/)
  assert.match(page, /function chairmanDrawingFileType/)
  assert.match(page, /const downloadedFileName = drawingFileNameFromDisposition\(response, fileName\)/)
  assert.match(page, /savedFilePath = firstText\(saved\?\.savedFilePath, saved\?\.filePath, filePath\)/)
  assert.match(page, /filePath: savedFilePath/)
  assert.match(page, /图纸已保存，当前设备无法打开该格式，请使用 CAD 软件查看/)
  assert.match(page, /try \{\s*uni\.openDocument\(openOptions\)/)
  assert.match(page, /isDxfDrawingResource/)
  assert.match(page, /downloadDrawingFile,[\s\S]*?from '\.\.\/\.\.\/\.\.\/utils\/drawingPreviewResource'/)
  assert.doesNotMatch(page, /from '\.\.\/\.\.\/\.\.\/design\/utils\/drawingPreview'/)
})

test('总经理价格审批详情与 Web 共用专用待办契约并展示完整逐行决策', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')
  const api = read('api/generalManager/aiConversation.js')

  assert.match(api, /async getPriceApprovalTodo\(todoId\)/)
  assert.match(api, /\/api\/procurement\/price-approval\/todos\/\$\{encodeURIComponent\(String\(todoId\)\)\}/)
  assert.match(api, /async handlePriceApprovalTodo\(todoId, action, payload = \{\}\)/)
  assert.match(page, /generalManagerAiConversationApi\.getPriceApprovalTodo\(detailPayload\.todoId\)/)
  assert.match(page, /generalManagerAiConversationApi\.handlePriceApprovalTodo/)
  assert.match(page, /Object\.keys\(record\(record\(priceApprovalDetail\.value\)\.todo\)\)\.length > 0/)
  assert.match(page, /candidate\.length > longest\.length \? candidate : longest/)
  assert.match(page, />明细数</)
  assert.match(page, />候选供应商</)
  assert.match(page, />最低价供应商</)
  assert.match(page, />报价参考</)
  assert.match(page, />审批价格</)
  assert.match(page, />接单供应商</)
  assert.match(page, />接单价格</)
  assert.match(page, />订单交期</)
  assert.match(page, /v-for="\(row, index\) in priceApprovalDetailRows"/)
  assert.doesNotMatch(page, /placeholder="请输入审批价格"/)
  assert.doesNotMatch(page, /@input="updatePriceApprovalDecision\(row, index, 'approvedUnitPrice', \$event\)"/)
  assert.match(page, /const orderUnitPrice = row\.orderUnitPrice \?\? row\.order_unit_price \?\? ''/)
  assert.match(page, /approvedUnitPrice: orderUnitPrice/)
  assert.match(page, /if \(key === 'orderUnitPrice'\) next\.approvedUnitPrice = value/)
  assert.match(page, /approvedUnitPrice: line\.orderUnitPrice/)
  assert.match(page, /orderUnitPrice,\s+approvedUnitPrice: orderUnitPrice,/)
  assert.match(page, /lines: action === 'approve' \? lines : \[\]/)
  assert.match(page, /请完整填写每条明细的接单供应商和接单价格/)
  assert.doesNotMatch(page, /请完整填写每条明细的审批价格、接单供应商和接单价格/)
})

test('总经理审批详情保留重采版本并合并展示契约', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')
  const extractPriceApprovalDetail = loadApprovalDetailExtractor(page)
  const detail = extractPriceApprovalDetail({
    data: {
      decision: 'workflow.procurement.general_manager_approval.detail_loaded',
      data: {
        approvalState: {
          detail: {
            approvalVersion: '4',
            statusVersion: 4,
            task: { taskId: 2050, approvalVersion: '4' }
          },
          selected: { requestId: 2, taskId: 2050 }
        },
        detailWidget: { title: 'ERP审批详情', sections: [] },
        interaction: { actions: ['approve', 'reject'] }
      }
    }
  })

  assert.equal(detail.approvalVersion, '4')
  assert.equal(detail.statusVersion, 4)
  assert.equal(detail.task.taskId, 2050)
  assert.deepEqual(detail.selected, { requestId: 2, taskId: 2050 })
  assert.equal(detail.detailWidget.title, 'ERP审批详情')
  assert.deepEqual(detail.interaction.actions, ['approve', 'reject'])
  assert.match(page, /source\.statusVersion/)
  assert.match(page, /manualDispatch\.statusVersion/)
})

test('总经理委外下单审批不会被强制路由成价格审批', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /function approvalBusinessTypeFromRow/)
  assert.match(page, /function approvalRequestId/)
  assert.match(page, /businessType === 'purchase_price_approval'[\s\S]*sourceMode === PRICE_APPROVAL_TODO_SOURCE_MODE \|\| isErpPriceApprovalRoleTask\(row\)/)
  assert.match(page, /requestId: approvalRequestId\(row\)/)
  assert.match(page, /sourceMode: sourceMode \|\| 'workflow'/)
  assert.match(page, /businessType,\s*processCode: approvalProcessCode\(row\)/)
  assert.match(page, /const selectedIdentity = buildPriceApprovalDetailPayload\(selectedPriceApproval\.value\)/)
  assert.match(page, /businessType: firstText\(detail\.businessType, selectedIdentity\.businessType\)/)
  assert.doesNotMatch(page, /profile: 'general_manager_price'/)
  for (const field of ['schedulingReferenceAmount', 'buyerQuoteAmount', 'quoteTotalPrice', 'finalDealAmount']) {
    assert.match(page, new RegExp(field))
  }
  assert.match(page, /outsourceApprovalPricingReady/)
})

test('总经理角色队列价格审批兼容缺少 sourceMode 的待办并保留移动端操作入口', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /item\.id,\s*\n\s*item\.taskId/)
  assert.match(page, /priceApprovalSourceMode\(row\) === PRICE_APPROVAL_TODO_SOURCE_MODE \|\| isErpPriceApprovalRoleTask\(row\)/)
  assert.match(page, /businessType === 'purchase_price_approval'[\s\S]*sourceMode === PRICE_APPROVAL_TODO_SOURCE_MODE \|\| isErpPriceApprovalRoleTask\(row\)/)
  assert.match(page, /class="approval-task-card" @click="openPriceApproval\(item\)"/)
  assert.match(page, /class="approval-task-entry"/)
  assert.match(page, />去审批</)
  assert.doesNotMatch(page, /class="approval-task-actions"/)
  assert.match(page, /function isOpenPriceApprovalStatus/)
  assert.match(page, /@media \(max-width: 767px\)/)
  assert.match(page, /\.price-approval-detail-popup \{[\s\S]*height: 86vh/)
  assert.match(page, /\.approval-task-subtitle \{[\s\S]*-webkit-line-clamp: 1/)
})
