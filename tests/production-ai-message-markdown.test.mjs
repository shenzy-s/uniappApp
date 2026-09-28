import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('../pages/production/aiConversation/index.vue', import.meta.url), 'utf8')
const plannerApi = readFileSync(new URL('../pages/production/api/production/plannerAiConversation.js', import.meta.url), 'utf8')

test('planner history drawer can refresh the sidebar session list', () => {
  assert.match(source, /class="history-refresh app-refresh-button"[\s\S]*?@click\.stop="refreshHistorySessions"[\s\S]*?<text>刷新<\/text>/)
  assert.match(source, /const historyRefreshing = ref\(false\)/)
  assert.match(source, /async function refreshHistorySessions\(\) \{[\s\S]*?await syncSidebarSummaries\(\)/)
})

test('production AI replies render markdown links as clickable labels', () => {
  const messageTemplate = source.slice(source.indexOf('class="message-content"'), source.indexOf('class="mold-zip-progress-card"'))
  assert.match(messageTemplate, /messageContentBlocks\(message\.content\)/)
  assert.match(messageTemplate, /class="message-link" @click="handleMessageLink\(part\.href\)"/)
  assert.ok(source.includes("|\\[[^\\]]+\\]\\([^)]+\\)"), 'inline parser should recognize markdown links')
})

test('production result exposes preplan details but not formal detail sections', () => {
  const sectionsSource = source.slice(
    source.indexOf('function costSheetPreplanSections'),
    source.indexOf('function costSheetPreplanReceiptSection')
  )
  assert.match(source, /function costSheetPreplanDetailSection[\s\S]*title: '预排产明细'/)
  assert.match(sectionsSource, /if \(section\.variant === 'preplan'\) return generated\.length > 0/)
  assert.doesNotMatch(sectionsSource, /title: '正式排产'/)
  assert.match(sectionsSource, /title: '完整预排结果'/)
  assert.match(sectionsSource, /title: '批次审批与正式排程'/)
  assert.match(sectionsSource, /title: '跳过原因'/)
  assert.match(source, /costSheetPreplanDetailSection\(message\.costSheetPreplanResult\)/)
  assert.match(source, /function costSheetPreplanSecondarySections[\s\S]*section\.variant !== 'preplan'/)
})

test('production AI API links resolve against the Agent endpoint and use authenticated download', () => {
  assert.match(source, /function resolveMessageLinkUrl\(href = ''\)/)
  assert.ok(source.includes("const base = String(CAIGOU_API_URL || '').replace(/\\/$/, '')"))
  assert.match(source, /'x-procurement-token': `Bearer \$\{token\}`/)
  assert.match(source, /uni\.openDocument\(\{[\s\S]*filePath: result\.tempFilePath/)
})

test('production chat refreshes the active session when returning to the foreground', () => {
  assert.match(source, /currentMode\.value === 'chat' && sessionId\.value\)/)
  assert.match(source, /refreshCurrentSessionMessages\(0, \{ attempts: 5, delay: 700 \}\)/)
  assert.match(source, /const attempts = options\.attempts \|\| 5/)
  assert.match(source, /let chatMessageRefreshTimer = null/)
  assert.match(source, /function startChatMessagePolling\(targetSessionId = sessionId\.value\)/)
  assert.match(source, /currentMode\.value !== 'chat' \|\| sessionId\.value !== target/)
  assert.match(source, /const normalizedMessages = normalizeList\(state\.messages\)\.map\(normalizeMessage\)/)
  assert.match(source, /messageListSignature\(normalizedMessages\) !== messageListSignature\(messages\.value\)/)
  assert.match(source, /firstText\(item\.id, item\.messageId, item\.message_id\),/)
  assert.match(source, /onHide\(\(\) => \{[\s\S]*stopChatMessagePolling\(\)/)
  assert.match(source, /let chatMessageRefreshGeneration = 0/)
  assert.match(source, /currentMode\.value !== 'chat' \|\| sessionId\.value !== targetSessionId/)
  assert.match(source, /async function openTodo\(\) \{\s*stopChatMessagePolling\(\)/)
  assert.match(source, /async function openOrderCenter\(\) \{\s*stopChatMessagePolling\(\)/)
})

test('production chat preserves scroll position when background messages arrive above the bottom', () => {
  assert.match(source, /const contentAtBottom = ref\(true\)/)
  assert.match(source, /@scroll="handleContentScroll"/)
  assert.match(source, /applySessionState\(state, \{ scroll: contentAtBottom\.value \}\)/)
  assert.match(source, /function handleContentScroll\(event = \{\}\)/)
  assert.match(source, /contentAtBottom\.value = scrollHeight - clientHeight - top <= 80/)
})

test('cost sheet preplan due dialog defaults to operation planning on every open', () => {
  assert.match(source, /const costSheetPreplanGranularity = ref\('operation'\)/)
  assert.match(source, /\{ label: '按工序（默认）', value: 'operation' \}/)
  assert.match(source, /function requestCostSheetPreplanOptions\(\)[\s\S]*costSheetPreplanGranularity\.value = 'operation'/)
  assert.match(source, /preplanGranularity: costSheetPreplanGranularity\.value \|\| 'operation'/)
})

test('mobile preplan mode dialog matches web and leaves due dates to the outsource card', () => {
  const dialog = source.slice(
    source.indexOf('<uni-popup ref="costSheetDueDialog"'),
    source.indexOf('<uni-popup ref="preplanDialog"', source.indexOf('<uni-popup ref="costSheetDueDialog"'))
  )
  assert.match(dialog, /cost-sheet-due-title">选择预排方式/)
  assert.doesNotMatch(dialog, /<picker mode="date"/)
  assert.doesNotMatch(dialog, /<picker mode="time"/)
  assert.match(source, /plannedDueTime: ''[\s\S]*preplanGranularity: costSheetPreplanGranularity\.value/)
})

test('mobile cost sheet auto preplan matches web mold due guard and payload', () => {
  assert.match(source, /function costSheetPreviewMissingMoldDueNos\(preview = \{\}\)/)
  assert.match(source, /openCostSheetPreview\(preview\)[\s\S]*请先填写模具交期/)
  assert.match(source, /moldDueOverrides: costSheetPreviewMoldDueTimes\(preview\)/)
  assert.match(source, /function persistCostSheetMoldDueTimes\(\)[\s\S]*moldDueTimes:/)
  assert.match(source, /costSheetSetMoldDueDate[\s\S]*persistCostSheetMoldDueTimes\(\)/)
  assert.match(plannerApi, /moldDueOverrides,\s*mold_due_overrides: moldDueOverrides/)
  assert.match(plannerApi, /preplanGranularity: options\.preplanGranularity \|\| options\.preplan_granularity \|\| 'operation'/)
})

test('cost sheet due time stays empty until a date is selected', () => {
  assert.match(source, /const costSheetDueDate = ref\(''\)/)
  assert.match(source, /const costSheetDueTime = ref\(''\)/)
  const dueHandlers = source.slice(
    source.indexOf('function costSheetMoldDueValue'),
    source.indexOf('function costSheetMoldSelectableItems')
  )
  assert.doesNotMatch(dueHandlers, /costSheetPlannedDueTimeText\(\)/)
  assert.match(dueHandlers, /function costSheetSetMoldDueDate[\s\S]*costSheetDueTimePart\(current\) \|\| currentTimeText\(\)/)
  assert.match(dueHandlers, /function costSheetSetOutsourceDueDate[\s\S]*costSheetDueTimePart\(current\) \|\| currentTimeText\(\)/)
})

test('mobile cost sheet part outsource uses the management receipt message and widget', () => {
  const outsourceHandler = source.slice(
    source.indexOf('async function launchSelectedCostSheetOutsource'),
    source.indexOf('function costSheetVisibleColumns', source.indexOf('async function launchSelectedCostSheetOutsource'))
  )
  assert.match(outsourceHandler, /提前零件委外已发送 \$\{submittedCount\}\/\$\{selectedCount\} 个，已按模具号生成 \$\{projectCount\} 个委外项目/)
  assert.match(outsourceHandler, /type: 'scheduling\.cost_sheet\.part_outsource_receipt'/)
  assert.match(outsourceHandler, /label: '发送零件'/)
  assert.match(outsourceHandler, /label: '委外项目'/)
  assert.match(outsourceHandler, /label: '查看发送的委外数据'/)
  assert.match(source, /production\.cost_sheet\.part_outsource_receipt\.open/)
})

test('mobile formal scheduling confirms outsource due dates per mold like the management workbench', () => {
  const approvalDialog = source.slice(
    source.indexOf('<view v-else-if="activePreplanSection.variant === \'approval\'" class="preplan-dialog-section">'),
    source.indexOf('<view v-if="preplanDueTaskFailureText(preplanDueTask)"')
  )
  assert.match(approvalDialog, /模具号/)
  assert.match(approvalDialog, /:range="preplanOutsourceMoldLabels"/)
  assert.match(approvalDialog, /changePreplanOutsourceMold/)
  assert.match(approvalDialog, /changePreplanOutsourceDueDate/)
  assert.match(source, /const preplanOutsourceDueDateMap = ref\(\{\}\)/)
  assert.match(source, /function preplanOutsourceMoldOptionsForRows/)
  assert.match(source, /function effectivePreplanDueDate[\s\S]*preplanOutsourceDueDateForRow/)
  assert.match(source, /function preplanMoldOutsourceDueTimesPayload[\s\S]*preplanDueTimeText\(dueDate\)/)
  const approvalSubmit = source.slice(
    source.indexOf('async function submitPreplanDueConfirmation'),
    source.indexOf('function toggleSkippedGroup')
  )
  assert.doesNotMatch(approvalSubmit, /plannedDueTime: ''|planned_due_time: ''/)
  assert.match(approvalSubmit, /moldOutsourceDueTimes,[\s\S]*mold_outsource_due_times: moldOutsourceDueTimes/)
  assert.match(source, /请先设置委外交期：\$\{missingOutsourceMolds\.slice\(0, 3\)\.join\('、'\)\}/)
})

test('mobile formal scheduling keeps the approval list folded by default like the management workbench', () => {
  const dialogOpen = source.slice(
    source.indexOf('async function openPreplanDialog'),
    source.indexOf('function closePreplanDialog')
  )
  assert.match(dialogOpen, /Keep the approval tree folded initially[\s\S]*openedSkippedGroups\.value = \[\]/)
  assert.doesNotMatch(dialogOpen, /approvalMoldGroups\.flatMap/)
})

test('mold due refresh action centers its icon and label', () => {
  const moldDueDialog = source.slice(
    source.indexOf('<uni-popup ref="preplanMoldDueDialog"'),
    source.indexOf('<uni-popup ref="preplanMaterialReminderDialog"')
  )
  assert.match(moldDueDialog, /class="active app-refresh-button"[\s\S]*确认并刷新建议/)
  assert.match(source, /\.preplan-mini-footer \.app-refresh-button \{ display:inline-flex; align-items:center; justify-content:center; gap:8rpx; line-height:1; \}/)
})

test('mobile cost sheet outsource errors stay in the dialog footer like web', () => {
  assert.match(source, /v-if="costSheetOutsourceError" class="preview-dialog-error"/)
  const outsourceHandler = source.slice(
    source.indexOf('async function launchSelectedCostSheetOutsource'),
    source.indexOf('function costSheetVisibleColumns', source.indexOf('async function launchSelectedCostSheetOutsource'))
  )
  assert.match(outsourceHandler, /costSheetOutsourceError\.value = error\?\.message \|\| '提交委外预排产失败'/)
  assert.doesNotMatch(outsourceHandler, /toast\.error/)
})

test('mobile cost sheet outsource success appends the backend assistant receipt', () => {
  const outsourceHandler = source.slice(
    source.indexOf('async function launchSelectedCostSheetOutsource'),
    source.indexOf('function costSheetVisibleColumns', source.indexOf('async function launchSelectedCostSheetOutsource'))
  )
  assert.match(outsourceHandler, /partOutsourceSubmittedDetails/)
  assert.match(outsourceHandler, /await persistAssistantMessage\(/)
  assert.match(outsourceHandler, /responseData\.message[\s\S]*提前委外数据/)
})

test('production preplan result mirrors web receipt and resource suggestion summaries', () => {
  assert.match(source, /label: '工序占用'/)
  assert.match(source, /label: '影响工单'/)
  assert.match(source, /label: '产能建议'/)
  assert.match(source, /工序级预排结果回执/)
  assert.match(source, /costSheetPreplanReceiptMoldGroups/)
  assert.match(source, /受影响的模具工单/)
  assert.match(source, /togglePreplanReceipt/)
  assert.match(source, /转正式前资源建议/)
  assert.match(source, /preplanReceipt \|\| result\.preplan_receipt/)
  assert.match(source, /preFormalSuggestionResult \|\| result\.preformal_suggestion_result/)
})

test('all preplan replies use the compact web receipt layout', () => {
  assert.match(source, /function costSheetPreplanUsesReceiptLayout[\s\S]*return Boolean\(record\(result\)\)/)
  assert.match(source, /未生成新预排单/)
  assert.match(source, /已生成 \$\{generated\} 个预排单/)
  assert.match(source, /需委外 \$\{mandatory\} 道工序/)
  assert.match(source, /costSheetPreplanOverviewText\(message\.costSheetPreplanResult\)/)
  assert.match(source, /预排产明细与处理详情/)
  assert.match(source, /人员与设备检查/)
  assert.match(source, /确认委外与转正式排产/)
  assert.match(source, /function costSheetResourceFeedback/)
  assert.match(source, /function costSheetPreplanReceiptDetailSection/)
  assert.match(source, /function costSheetResourceCheckSection/)
})

test('repair and modification cost-sheet receipts retain the web delivery and risk context', () => {
  const receiptTemplate = source.slice(
    source.indexOf('cost-sheet-result-receipt-card'),
    source.indexOf('v-else-if="message.costSheetPreplanResult"')
  )
  assert.match(receiptTemplate, /项目交期：\{\{ costSheetPreplanProjectDueDate\(message\.costSheetPreplanResult\) \|\| '未设置' \}\}/)
  assert.match(receiptTemplate, /costSheetPreplanWarningText\(message\.costSheetPreplanResult\)/)
  assert.doesNotMatch(receiptTemplate, /人员与设备检查/)
  assert.match(receiptTemplate, /确认委外与转正式排产/)
  assert.match(source, /function costSheetPreplanProjectDueDate[\s\S]*costSheetProjectDueDate\(result, costSheetApprovalRows\(result\)\)/)
  assert.match(source, /function costSheetPreplanWarningText[\s\S]*affectedDeliveryWorkOrderCount[\s\S]*deliveryRiskCount/)
  assert.match(source, /function costSheetResourceCheckSummary[\s\S]*暂无检查结果/)
})

test('preplan processing detail keeps records out of the zero-order details tab', () => {
  assert.match(source, /preplanResultDetailTabs = \[/)
  assert.match(source, /title: '预排产明细'/)
  assert.match(source, /title: '设备排程与交期'/)
  assert.match(source, /title: '处理记录'/)
  assert.match(source, /title: '排产说明'/)
  assert.match(source, /暂无预排产明细/)
  assert.match(source, /activeReceiptSkippedRows/)
  assert.match(source, /preplanResultDetailTab\.value = 'parts'/)
})

test('preplan detail cards preserve the complete generated-order identity and route', () => {
  assert.match(source, /costSheetPreplanRowTitle\(displayRow\.row\)/)
  assert.match(source, /function costSheetPreplanReceiptPartSummary/)
  assert.match(source, /row\.moldNo, row\.mold_no, row\.moldCode, row\.mold_code/)
  assert.match(source, /row\.partName, row\.part_name, row\.itemName, row\.item_name/)
  assert.match(source, /'generatedDetails', 'generated_details'/)
  assert.match(source, /'preplanDetails', 'preplan_details', 'details'/)
})

test('mobile preplan detail cards expose expandable operation details', () => {
  assert.match(source, /preplan-result-preplan-card/)
  assert.match(source, /toggleReceiptPreplanRow\(displayRow\.row, index\)/)
  assert.match(source, /costSheetPreplanOperations\(displayRow\.row\)\.length/)
  assert.match(source, /costSheetReceiptPreplanDueText\(displayRow\.row\)/)
  assert.match(source, /costSheetReceiptPreplanMaterialText\(displayRow\.row\)/)
  assert.match(source, /costSheetReceiptOperationEquipmentText\(operation\)/)
  assert.match(source, /expandedReceiptPreplanKeys/)
  assert.match(source, /costSheetReceiptPreplanRowKey\(firstPreplanRow, 0\)/)
})

test('mobile preplan detail list follows web shared-board hierarchy and operation routes', () => {
  assert.match(source, /const activeReceiptPreplanDisplayRows = computed/)
  assert.match(source, /function costSheetReceiptPreplanGroups/)
  assert.match(source, /costSheetApprovalIsSharedBoardChild\(row, relatedRows\)/)
  assert.match(source, /sharedParentPartNo, candidate\.shared_parent_part_no/)
  assert.match(source, /toggleReceiptPreplanChildren\(displayRow\.groupKey\)/)
  assert.match(source, /'收起' : '展开'/)
  assert.match(source, /costSheetPreplanOperations\(row\)[\s\S]*route\.join\(' → '\)/)
  assert.match(source, /pending_material\|not_arrived/)
})

test('mobile preplan detail cards include the web material and blocking explanation', () => {
  assert.match(source, /说明：\{\{ costSheetReceiptPreplanNoteText\(displayRow\.row\) \}\}/)
  assert.match(source, /function costSheetReceiptPreplanNoteText/)
  assert.match(source, /row\.reason, row\.formalBlockReason, row\.formal_block_reason/)
  assert.match(source, /materialRequiredQuantity, row\.material_required_quantity/)
  assert.match(source, /物料尚未齐套，所需/)
  assert.match(source, /class="preplan-result-preplan-note"/)
})

test('mobile schedule tab mirrors the web operation-occupation receipt fields', () => {
  assert.match(source, /scheduleRows: costSheetPreplanReceiptOccupationRows\(result\)/)
  assert.match(source, /scheduleSummary: costSheetPreplanReceiptScheduleSummary\(result\)/)
  assert.match(source, /设备时间安排/)
  assert.match(source, /costSheetReceiptScheduleMoldText\(row\)/)
  assert.match(source, /costSheetReceiptScheduleOrderText\(row\)/)
  assert.match(source, /costSheetReceiptScheduleDeviceText\(row\)/)
  assert.match(source, /costSheetReceiptScheduleLineText\(row\)/)
  assert.match(source, /costSheetReceiptScheduleTimeText\(row, 'start'\)/)
  assert.match(source, /costSheetReceiptScheduleResultText\(row\)/)
  assert.match(source, /function costSheetPreplanReceiptScheduleSummary/)
})

test('approval list follows the web project-to-mold-to-board hierarchy', () => {
  assert.match(source, /v-for="projectGroup in activeApprovalProjectGroups"[\s\S]*项目号：\{\{ projectGroup\.projectNo \}\}[\s\S]*v-for="moldGroup in projectGroup\.moldGroups"/)
  assert.match(source, /模具号：\{\{ moldGroup\.moldNo \}\}/)
  assert.match(source, /v-for="boardGroup in moldGroup\.boardGroups"/)
  assert.match(source, /function costSheetApprovalMoldGroups/)
  assert.match(source, /function costSheetApprovalProjectGroups/)
  assert.match(source, /key: `approval-project:\$\{projectKey\}`/)
  assert.match(source, /key: `approval-mold:\$\{moldGroup\.rawKey\}`/)
  assert.match(source, /costSheetApprovalMoldGroups\(normalizeList\(section\.rows\)/)
  assert.match(source, /const moldGroup = activeApprovalMoldGroups\.value\.find/)
})

test('approval rows stay collapsed until their header is opened', () => {
  assert.match(source, /@click="toggleSkippedGroup\(costSheetApprovalRowToggleKey\(boardGroup\.key, row, index\)\)"/)
  assert.match(source, /openedSkippedGroups\.includes\(costSheetApprovalRowToggleKey\(boardGroup\.key, row, index\)\) \? 'up' : 'down'/)
  assert.match(source, /v-if="openedSkippedGroups\.includes\(costSheetApprovalRowToggleKey\(boardGroup\.key, row, index\)\)" class="preplan-approval-detail"/)
  assert.match(source, /function costSheetApprovalRowToggleKey/)
})

test('approval list searches part number and name like the web dialog', () => {
  assert.match(source, /v-model="preplanApprovalPartSearch"[\s\S]*placeholder="零件号或零件名称"/)
  assert.match(source, /mode="selector" :range="preplanApprovalFilterLabels"[\s\S]*@change="changePreplanApprovalFilter"/)
  assert.match(source, /显示 \{\{ activeApprovalDisplayedRowCount \}\} \/ \{\{ activeApprovalTotalRowCount \}\} 个零件/)
  assert.match(source, /const filteredApprovalPreplanRows = computed\(\(\) =>/)
  assert.match(source, /\{ value: 'independent', label: '独料板' \}/)
  assert.match(source, /\{ value: 'shared', label: '共料板' \}/)
  assert.match(source, /\{ value: 'pending', label: '待处理' \}/)
  assert.match(source, /\{ value: 'outsource', label: '已选择委外' \}/)
  assert.match(source, /\{ value: 'internal', label: '不委外' \}/)
  assert.match(source, /\{ value: 'approved', label: '已审批' \}/)
  assert.match(source, /row\.partNo, row\.part_no, row\.partCode, row\.part_code/)
  assert.match(source, /row\.partName, row\.part_name/)
  assert.match(source, /costSheetApprovalIsSharedBoardChild\(row, relatedRows\)/)
  assert.match(source, /costSheetSelectedOutsourceItems\(row\)\.length > 0/)
  assert.match(source, /costSheetPreplanApprovalDone\(row\)/)
  assert.match(source, /costSheetApprovalMoldGroups\(filteredApprovalPreplanRows\.value\)/)
  assert.match(source, /preplanApprovalPartSearch\.value = ''/)
  assert.match(source, /preplanApprovalPartFilter\.value = 'all'/)
  assert.match(source, /没有匹配的零件/)
})

test('resource check uses mobile-friendly inspection cards even when details are empty', () => {
  assert.match(source, /function costSheetPreformalSuggestionSummaries/)
  assert.match(source, /checkRows: costSheetPreformalSuggestionSummaries\(rows\)/)
  assert.match(source, /存在尚未解决的资源检查项。/)
  assert.match(source, /检查意见/)
  assert.match(source, /class="preplan-resource-opinion-card"/)
  assert.doesNotMatch(source, /class="preplan-resource-table"/)
  assert.match(source, /没有返回检查明细/)
  assert.match(source, /activeResourceCheckRows/)
})

test('zero-order approval keeps the formalization controls and uses the web empty state', () => {
  assert.match(source, /activePreplanSection\.variant !== 'approval'/)
  assert.match(source, /v-if="activePreplanSection\.variant === 'approval'" class="preplan-approval-footer"/)
  assert.match(source, /暂无可审批转正式排产的工单/)
  assert.match(source, /mandatoryOutsourceCount: counts\.mandatory/)
  assert.match(source, /capacitySuggestedCount: counts\.capacitySuggested/)
  assert.match(source, /必定委外 \$\{numberValue\(section\.mandatoryOutsourceCount, 0\)\}/)
})
