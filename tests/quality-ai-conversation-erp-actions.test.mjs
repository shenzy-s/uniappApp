import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = fs.readFileSync(path.join(root, 'api/quality/aiConversation.js'), 'utf8')
const page = fs.readFileSync(path.join(root, 'pages/quality/aiConversation/index.vue'), 'utf8')

test('quality AI queue asks Agent for the complete ERP-backed role queue', () => {
  assert.match(source, /role-queue\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}\?itemLimit=200/)
})

test('quality dispatch panel is collapsed by default and can be expanded', () => {
  assert.match(page, /const qualityDispatchExpanded = ref\(false\)/)
  assert.match(page, /@click="qualityDispatchExpanded = !qualityDispatchExpanded"/)
  assert.match(page, /\{\{ qualityDispatchExpanded \? '收起' : '展开' \}\}/)
  assert.match(page, /<template v-if="qualityDispatchExpanded">/)
  assert.match(page, /quality-dispatch-panel:not\(\.expanded\) \.panel-head \{ border-bottom: 0; \}/)
  assert.match(page, /\.quality-dispatch-panel \{ margin: 18rpx 0 24rpx;/)
})

test('quality todo page includes ERP quality dispatch and current-task panels', () => {
  assert.match(source, /async listPendingQualityDispatch\(limit = 50, includeArchived = false\)/)
  assert.match(source, /includeArchived=true/)
  assert.match(page, /<text class="panel-title">品质分发待办<\/text>/)
  assert.match(page, /<text class="panel-title">当前待办任务<\/text>/)
  assert.match(page, /没有需要处理的任务卡/)
  assert.match(page, /class="todo-empty"/)
  assert.match(page, /async function loadTodoPage\(\) \{\s*await Promise\.all\(\[loadQualityDispatchTodos\(\), loadRoleQueue\(\)\]\)[\s\S]*?ensureReconcileTaskDetail/)
  assert.match(page, /listPendingQualityDispatch\(100, true\)/)
  assert.match(page, /qualityDispatchRows\.value = qualityDispatchVisibleRows\(response\.data\)/)
  assert.match(page, /function qualityDispatchVisibleRows\(rows = \[\]\)/)
  assert.match(page, /item\.exceptionId,\s*item\.exception_id/)
  assert.match(page, /quality-dispatch-card-top/)
  assert.match(page, /qualityDispatchTitle\(item\)/)
  assert.match(page, /qualityDispatchStatusLabel\(item\)/)
  assert.match(page, /qualityDispatchContent\(item\)/)
  assert.match(page, /展开详情/)
  assert.match(page, /收起详情/)
  assert.match(page, /条待处理 · \$\{archived\} 条已归档/)
  assert.match(page, /图纸（\{\{ qualityDispatchAttachments\(item\)\.length \}\}）/)
  assert.match(page, /toggleQualityDispatchItem\(item\)/)
  assert.match(page, /qualityDispatchItemExpanded\(item\)/)
  assert.match(page, /pending_procurement_review: '待采购发起'/)
  assert.match(page, /pending_supplier_collaboration: '待采购发起'/)
  assert.match(page, /pending_supplier_reply: '待供应商回复'/)
  assert.match(page, /viewerRoleKey: 'quality_user'/)
  assert.match(page, /exceptionApi\.ensureQualityDispatch\(exceptionId\)/)
  assert.match(page, /let repairId = firstText\(item\.repairOrderId, item\.repair_order_id\)/)
  assert.match(page, /import QualityDispatchPopup from '\.\.\/components\/QualityDispatchPopup\.vue'/)
  assert.match(page, /<QualityDispatchPopup ref="qualityDispatchPopup" @updated="loadQualityDispatchTodos" \/>/)
  assert.match(page, /actionMode === 'dispatch'[\s\S]*openQualityDispatchForm\(\{ repairId, repairNo, exceptionId \}\)/)
  assert.match(page, /async function openQualityDispatchForm\(\{ repairId, repairNo, exceptionId \}\) \{\s*await qualityDispatchPopup\.value\?\.open\?\.\(\{ repairId, repairNo, exceptionId \}\)\s*\}/)
  assert.doesNotMatch(page, /inputText\.value = `\$\{qualityDispatchTitle\(item\)\}：\$\{qualityDispatchContent\(item\)\}。请协助处理品质分发待办。`/)
  assert.doesNotMatch(page, /todo-summary-card/)
})

test('quality reconciliation tasks use the same role-scoped workflow as web', () => {
  assert.match(page, /const qualityReconcileTasks = computed\(\(\) => roleQueueItems\.value\.filter\(isQualityReconcileTask\)\)/)
  assert.match(page, /const qualityOperationalTasks = computed\(\(\) => roleQueueItems\.value\.filter\(\(task\) => !isQualityReconcileTask\(task\)\)\)/)
  assert.match(page, /isReconcileRoleTask\(task, 'quality_user'\)/)
  assert.match(page, /dedupeReconcileRoleTasks\([\s\S]*?'quality_user'/)
  assert.match(page, /<text>对账待处理<\/text>/)
  assert.match(page, /品质仅查看退货及协商异常/)
  assert.match(page, /当前对账单没有品质需确认的退货或协商异常/)
  assert.match(page, /复核并审批/)
  assert.match(page, /全部无异议确认/)
  assert.match(page, /整单退回/)
  assert.match(page, /:disabled="reconcileTaskSubmitting\(task\) \|\| reconcileTaskLoading\(task\)" @click="handleReconcilePrimaryAction\(task\)"/)
  assert.doesNotMatch(page, /reconcile-preview-footer[\s\S]{0,700}approveActiveReconcile/)
  assert.match(page, /@click="openReconcileDocumentChain\(row\)">查看单据链/)
  assert.match(page, /<text>业务单据链<\/text>/)
  assert.doesNotMatch(page, /v-for="task in roleQueueItems"/, 'reconciliation tasks must not be rendered as inspection cards')

  assert.match(source, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(String\(statementId\)\)\}/)
  assert.match(source, /\/details\/\$\{encodeURIComponent\(String\(detailId\)\)\}\/document-chain/)
  assert.match(source, /reviewRole:\s*'quality'/)
  assert.match(source, /\/api\/reconcile\/workflow\/tasks\/\$\{encodeURIComponent\(String\(taskId\)\)\}/)
  assert.match(source, /businessRevision:\s*input\.businessRevision/)
})

test('quality reconciliation preview follows web bizType detail columns', () => {
  assert.match(page, /\['part_outsource', 'process_outsource', 'outsource'\]/)
  assert.match(page, /<text>零件号：\{\{ reconcilePartNo\(row\) \}\}<\/text>/)
  assert.match(page, /<text>零件名称：\{\{ reconcilePartName\(row\) \}\}<\/text>/)
  assert.match(page, /<text v-else>物料：\{\{ reconcileMaterialName\(row\) \}\}<\/text>/)
  assert.match(page, /物料\/零件：\{\{ reconcileMaterialPartLabel\(row\) \}\}/)
})

test('quality claim action uses the Agent proxy while submit keeps the ERP inspection API', () => {
  assert.match(source, /import \{ inspectionApi \} from '\.\/inspection'/)
  assert.match(source, /url: '\/api\/quality\/actions\/claim-inspection'/)
  assert.match(source, /method: 'POST'/)
  assert.match(source, /data: \{ taskId \}/)
  assert.match(source, /return inspectionApi\.submit\(taskId, payload\)/)
  assert.doesNotMatch(source, /return inspectionApi\.claim\(taskId\)/)
})

test('quality todo cards use ERP part numbers and collapsed summary fields', () => {
  assert.match(page, /row\.boardPartCode, row\.board_part_code/)
  assert.match(page, /qualityTaskMoldNos\(task\)/)
  assert.match(page, /label: '入库单号'/)
  assert.match(page, /label: '供应商\/加工方'/)
  assert.match(page, /label: '仓库'/)
  assert.match(page, /label: '数量'/)
  assert.match(page, /qualityTaskExpanded\(task\)/)
  assert.match(page, /展开明细/)
})

test('quality todo card actions are rendered as one compact row', () => {
  assert.doesNotMatch(page, /Agent 内操作/)
  assert.doesNotMatch(page, /领取后进入质检中/)
  assert.match(page, /<view class="task-card-toolbar">[\s\S]*?<text>查看明细<\/text>[\s\S]*?<text>\{\{ todoLoading \? '刷新中' : '刷新' \}\}<\/text>[\s\S]*?canClaimQualityTask\(task\)[\s\S]*?<text>\{\{ workflowSubmitting \? '领取中' : '领取质检' \}\}<\/text>[\s\S]*?<\/view>/)
  assert.match(page, /\.task-card-toolbar \{[^}]*flex-wrap: nowrap;/)
  assert.match(page, /\.task-card-toolbar button \{[^}]*flex: 1 1 0;/)
})
