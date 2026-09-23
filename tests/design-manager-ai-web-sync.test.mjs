import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/design/managerAiConversation/index.vue", import.meta.url), "utf8");
const drawingAnomalySource = readFileSync(new URL("../pages/design/utils/drawingAnomaly.js", import.meta.url), "utf8");
const apiSource = readFileSync(new URL("../api/design/managerAiConversation.js", import.meta.url), "utf8");
const pagesApiSource = readFileSync(new URL("../pages/design/api/design/managerAiConversation.js", import.meta.url), "utf8");
const subpackageApiSource = pagesApiSource;
const attachedCostingApiSource = readFileSync(new URL("../pages/design/api/purchase/attachedOrderCosting.js", import.meta.url), "utf8");
const attachedCostingPopupSource = readFileSync(new URL("../pages/design/components/AttachedOrderCostingPopup.vue", import.meta.url), "utf8");
const drawingDownloadPageSource = readFileSync(new URL("../pages/design/drawingDownload/index.vue", import.meta.url), "utf8");
const pagesJsonSource = readFileSync(new URL("../pages.json", import.meta.url), "utf8");
const qualityDispatchSource = readFileSync(new URL("../pages/design/utils/qualityDispatch.js", import.meta.url), "utf8");
const qualityDispatch = await import(`data:text/javascript;base64,${Buffer.from(qualityDispatchSource).toString("base64")}`);
const designApprovalSource = readFileSync(new URL("../pages/design/utils/designApproval.js", import.meta.url), "utf8");
const designApproval = await import(`data:text/javascript;base64,${Buffer.from(designApprovalSource).toString("base64")}`);

function sourceSlice(source, startText, endText) {
  const start = source.indexOf(startText);
  const end = source.indexOf(endText, start + startText.length);
  assert.notEqual(start, -1, `${startText} should exist`);
  assert.notEqual(end, -1, `${endText} should exist after ${startText}`);
  return source.slice(start, end);
}

test("design manager mobile todo syncs the web drawing anomaly panel", () => {
  const drawingLoader = sourceSlice(
    pageSource,
    "async function loadDrawingAnomalyTodos()",
    "async function markDrawingAnomalyRead"
  );
  assert.match(pageSource, /图纸型号异常待办/, "mobile todo should render the web drawing anomaly panel");
  assert.match(pageSource, /role_notifications/, "drawing anomalies should merge resident-session role notifications used by web");
  assert.match(drawingLoader, /agentNotificationApi\.listUnread/, "drawing anomalies should include ERP agent notifications");
  assert.match(drawingAnomalySource, /if \(source === 'erp' && orderNo && byOrder\.has\(orderNo\)\) return/, "role-session notifications should win web-compatible order deduplication");
  assert.match(pageSource, /normalizeDrawingAnomalyTodos\(roleRows, erpRows\)/);
  assert.match(pageSource, /ensureResidentSession\(\{\s*force:\s*true\s*\}\)/, "drawing anomalies should refresh resident-session state after app show");
  assert.match(pageSource, /residentSessionState/, "drawing anomalies should not depend on approval sessionState");
  assert.match(pageSource, /processor_drawing_anomaly_reported/, "drawing anomaly panel should filter the web notification topic");
  assert.match(pageSource, /请核对图纸后回复加工方/, "panel subtitle should match the design manager workflow");
  assert.match(pageSource, /v-if="drawingAnomalyCanOpen\(item\)"[^>]*@click="openDrawingAnomalyTodo\(item\)"/, "ERP notifications with actions should expose the web view action");
  assert.match(pageSource, /<text v-else class="drawing-anomaly-status">待核对<\/text>/, "role notifications without actions should remain read-only");
  assert.match(pageSource, /if \(item\.__notificationSource !== 'erp'\) return null/, "role-session notifications should not become actionable");
  assert.match(pageSource, /return agentNotificationActions\(item\)\[0\] \|\| null/, "the first ERP action should drive the todo just like web");
  assert.match(pageSource, /drawingAnomalyKeyword/);
  assert.doesNotMatch(pageSource, /drawingAnomalyDate(?:From|To)|drawing-anomaly-date-filters/, "drawing anomaly todos should not expose date filters");
  assert.match(pageSource, /filteredDrawingAnomalyRows/);
});

test("design manager mobile tabs match the supplier workbench presentation", () => {
  assert.match(pageSource, /<view class="icon-btn menu-btn" role="button"/, "menu trigger should avoid the mini-program button outline");
  assert.match(pageSource, /\.menu-btn \{ border-width:0 !important; border-style:none !important;[^}]*box-shadow:none !important; \}/, "menu trigger should suppress injected visual container styles");
  assert.match(pageSource, /<view :class="modeClass\('todo'\)" role="tab"/, "top tabs should avoid mini-program button outlines");
  assert.match(pageSource, /\.mode-tabs \{[^}]*height:98rpx[^}]*background:#edf4fb[^}]*grid-template-columns:repeat\(3, minmax\(0, 1fr\)\)/, "tab bar should use the supplier layout");
  assert.match(pageSource, /\.mode-tab \{[^}]*padding:0 12rpx[^}]*border-radius:12rpx[^}]*font-size:25rpx[^}]*font-weight:900/, "tab dimensions should match the supplier workbench");
  assert.match(pageSource, /\.mode-tab\.active \{ background:#dce8f5; \}/, "selected tab should match the supplier active state");
});

test("design manager todo refresh controls all show the refresh label", () => {
  const todoSource = sourceSlice(
    pageSource,
    "<view v-if=\"currentMode === 'todo'\"",
    "<view v-else-if=\"currentMode === 'orderCenter'\""
  );

  assert.match(
    todoSource,
    /<button class=\"small-btn app-refresh-button\" :disabled=\"approvalLoading\" @click=\"loadApprovalInbox\">[\s\S]*?<text>刷新<\/text>[\s\S]*?<\/button>/,
    "approval refresh should include the same visible label as the other todo refresh controls"
  );
  assert.doesNotMatch(todoSource, /class=\"icon-refresh\"/, "todo refresh controls should not be icon-only");
});

test("design manager approval history keeps refresh and expand controls on one row", () => {
  const historySource = sourceSlice(
    pageSource,
    '<view class="approval-history-panel">',
    '<view v-if="managerRoleKey !== \'mold_manager\''
  );

  assert.match(historySource, /<view class="panel-actions">[\s\S]*?loadApprovalHistory[\s\S]*?toggleApprovalHistory[\s\S]*?<\/view>/);
  assert.match(
    pageSource,
    /\.panel-head > \.panel-actions \{[^}]*display:flex[^}]*align-items:center[^}]*gap:10rpx/,
    "approval history actions should use a horizontal flex row"
  );
});

test("design manager drawer matches the design user workbench presentation", () => {
  assert.match(pageSource, /<uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">/);
  assert.match(pageSource, /class="icon-btn drawer-session-close"/);
  assert.match(pageSource, /<uni-icons type="chatbubble" size="17" color="#64748b"/);
  assert.match(pageSource, /\.drawer-link \{[^}]*min-height:72rpx[^}]*border-radius:14rpx[^}]*background:transparent/);
  assert.match(pageSource, /\.drawer-link\.active \{ background:#dde7f3; \}/);
  assert.match(pageSource, /\.drawer-nav \.drawer-link::after,\.drawer-session-close::after \{ border:0; \}/);
});

test("design manager new sessions only send fields accepted by the sessions endpoint", () => {
  for (const source of [apiSource, subpackageApiSource]) {
    const start = source.indexOf("async createChatSession");
    const end = source.indexOf("async getResidentSession", start);
    const createSessionSource = source.slice(start, end);
    assert.match(createSessionSource, /roleContextKey: role\.key/);
    assert.match(createSessionSource, /roleContextLabel: role\.label/);
    assert.match(createSessionSource, /roleContextTitle: role\.title/);
    assert.doesNotMatch(createSessionSource, /activeRoleKey/);
  }
});

test("design manager mobile approval tool uses the backend route mounted in agent-api", () => {
  assert.match(apiSource, /\/api\/sessions\/.*\/procurement\/approval\/bootstrap/, "approval inbox should use the mounted design manager approval bootstrap route");
  assert.match(apiSource, /\/api\/sessions\/.*\/procurement\/approval\/detail/, "approval detail should use the mounted design manager approval detail route");
  assert.match(apiSource, /\/api\/sessions\/.*\/procurement\/approval\/action/, "approval action should use the mounted design manager approval action route");
  assert.doesNotMatch(apiSource, /\/api\/erp-approvals/, "design manager mobile should not call the unavailable erp-approvals route");
  assert.match(pageSource, /approvalVersionFromSource/, "approval submission should preserve ERP task version");
  assert.match(pageSource, /approvalIdempotencyKeyFromSource/, "approval submission should preserve ERP idempotency key");
});

test("design manager order center exposes the Web idle-material actions", () => {
  const orderCenter = sourceSlice(pageSource, "currentMode === 'orderCenter'", "currentMode === 'chat'");
  assert.match(orderCenter, /canChooseIdleMaterial\(item\)/, "order details should expose idle-material selection");
  assert.match(orderCenter, /openOrderIdleDecision\(item, row\)/, "order details should open the idle-material decision sheet");
  assert.match(orderCenter, /releaseOrderIdleDecision\(item, row\)/, "used idle material should be releasable");
  assert.match(orderCenter, /canReselectIdleMaterial\(item\)/, "skipped idle material should be reselectable");
  assert.match(pageSource, /saveIdleDecision\('use'/, "idle-material sheet should support full use");
  assert.match(pageSource, /saveIdleDecision\('partial'/, "idle-material sheet should support partial use");
  assert.match(pageSource, /saveIdleDecision\('skip'/, "idle-material sheet should support opting out");
  assert.match(pageSource, /designManagerAiConversationApi\.saveDesignOrderItemScrapDecision/);
  assert.match(pageSource, /designManagerAiConversationApi\.releaseDesignOrderItemScrapDecision/);
});

test("mobile quality dispatch filters and status labels match the Web contract", () => {
  const rows = [
    {
      stage: "pending_quality_dispatch",
      reported_at: "2026-08-02T09:00:00+08:00",
      mold_no: "M-100",
      dispatch_dept_label: "品质",
    },
    {
      stage: "pending_solution",
      process_status: "processing",
      reportedAt: "2026-09-01T09:00:00+08:00",
      moldNo: "M-200",
      responsibleDeptName: "采购",
    },
    {
      stage: "archive",
      reportedAt: "2026-07-01T09:00:00+08:00",
      moldNo: "M-300",
      dispatchDeptLabel: "设计部",
    },
  ];
  assert.deepEqual(rows.map(qualityDispatch.qualityDispatchStatusLabel), ["待处理", "处理中", "已归档"]);
  assert.deepEqual(qualityDispatch.qualityDispatchFilterOptions(rows), {
    months: ["2026-09", "2026-08", "2026-07"],
    departments: ["采购部", "品质", "设计部"],
  });
  assert.equal(qualityDispatch.qualityDispatchMatchesFilters(rows[1], {
    month: "2026-09",
    processStatus: "processing",
    moldNo: "200",
    department: "采购部",
    stage: "procurement",
  }), true);
  assert.equal(qualityDispatch.qualityDispatchMatchesFilters(rows[1], { stage: "supplier" }), false);

  const designerPage = readFileSync(new URL("../pages/design/aiConversation/index.vue", import.meta.url), "utf8");
  for (const page of [designerPage, pageSource]) {
    assert.match(page, /上报月份/);
    assert.match(page, /处理状态/);
    assert.match(page, /责任部门/);
    assert.match(page, /当前节点/);
    assert.match(page, /filteredQualityDispatchRows/);
    assert.match(page, /qualityDispatchStatusLabel\(item\)/);
    assert.match(page, /qualityDispatchActionText\(item\)/);
    assert.match(page, /resetQualityDispatchFilters/);
  }
  for (const api of [apiSource, pagesApiSource, readFileSync(new URL("../api/design/aiConversation.js", import.meta.url), "utf8")]) {
    assert.match(api, /listPendingQualityDispatch\(limit = 50, includeArchived = false\)/);
    assert.match(api, /includeArchived=true/);
  }
  assert.match(pageSource, /listPendingQualityDispatch\(100, true\)/);
  assert.match(designerPage, /listPendingQualityDispatch\(100, true\)/);
});

test("design workbench details keep approval labels and quality event fallbacks stable", () => {
  assert.deepEqual(
    ["design_pending", "pending_design", "design_approved", "not_required"].map(designApproval.designApprovalStatusLabel),
    ["待设计主管审批", "待设计主管审批", "设计审批已通过", "无需审批"]
  );

  const events = qualityDispatch.qualityDispatchWorkflowEventList({
    workflow_events: JSON.stringify([
      null,
      {
        stage: "pending_supplier_reply",
        event_name: "供应商回复",
        event_time: "invalid-date",
        due_time: "2026-09-03T10:00:00+08:00",
        handler_name: "李四",
      },
    ]),
  });
  assert.equal(events.length, 1);
  assert.equal(qualityDispatch.qualityDispatchEventStage(events[0]), "supplier");
  assert.equal(qualityDispatch.qualityDispatchEventName(events[0]), "供应商回复");
  assert.equal(qualityDispatch.qualityDispatchEventTime(events[0]), "invalid-date");
  assert.equal(qualityDispatch.qualityDispatchEventDueTime(events[0]), "2026-09-03T10:00:00+08:00");
  assert.equal(qualityDispatch.qualityDispatchEventOperator(events[0]), "李四");
  assert.deepEqual(qualityDispatch.qualityDispatchWorkflowEventList({ events: [null, "bad"] }), []);
  assert.equal(qualityDispatch.qualityDispatchMatchesFilters({ stage: "quality" }, { stage: "quality" }), true);

  const popup = readFileSync(new URL("../pages/design/components/QualityDispatchActionPopup.vue", import.meta.url), "utf8");
  for (const page of [readFileSync(new URL("../pages/design/aiConversation/index.vue", import.meta.url), "utf8"), pageSource]) {
    assert.match(page, /<text>下一步<\/text>/);
    assert.match(page, /<text>审批状态<\/text>/);
    assert.match(page, /qualityDispatchEventList\(item\)/);
  }
  assert.match(popup, /retryLoadContext/);
  assert.match(popup, /draftSolution/);
  assert.match(popup, /qualityDispatchEventList\(context\.value\)/);
  assert.match(popup, /qualityDispatchEventList\(selected\.value\)/);
  assert.match(popup, /detailAttachments/);
  assert.match(popup, /workflowEventRows/);
});

test("quality dispatch stage attachments use the shared upload contract", () => {
  const popup = readFileSync(new URL("../pages/design/components/QualityDispatchActionPopup.vue", import.meta.url), "utf8");
  const qualityApi = readFileSync(new URL("../pages/design/api/common/qualityDispatch.js", import.meta.url), "utf8");
  const attachments = qualityDispatch.qualityDispatchAttachmentList(JSON.stringify([
    { name: "整改报告.docx", url: "/profile/upload/report.docx" },
    { file_name: "现场视频.mp4", file_url: "/profile/upload/video.mp4" },
    "/profile/upload/report.docx",
  ]));
  assert.deepEqual(attachments, [
    { name: "整改报告.docx", url: "/profile/upload/report.docx" },
    { name: "现场视频.mp4", url: "/profile/upload/video.mp4" },
  ]);
  assert.match(popup, /chooseDesignDocument/);
  assert.match(popup, /qualityDispatchApi\.uploadAttachment/);
  assert.match(popup, /QUALITY_STAGE_ATTACHMENT_LIMIT = 5/);
  assert.match(popup, /stageAttachments\.value/);
  assert.match(popup, /attachments: stageAttachments\.value/);
  assert.match(popup, /uploadingAttachment/);
  assert.match(popup, /removeStageAttachment/);
  assert.match(qualityApi, /uploadMultipartFile/);
  assert.match(qualityApi, /buildUploadUrl\('\/common\/upload'\)/);
  assert.match(qualityApi, /uni\.uploadFile\(uploadOptions\)/);
  assert.doesNotMatch(qualityApi, /from ['"]\.\.\/\.\.\/\.\.\/\.\.\/api\//);
});

test("design manager mobile session creation only sends the web-compatible context fields", () => {
  for (const source of [apiSource, pagesApiSource]) {
    const createSessionBlock = sourceSlice(source, "async createChatSession", "async getResidentSession");
    assert.doesNotMatch(createSessionBlock, /activeRoleKey/, "session creation must not send fields rejected by /api/sessions");
    assert.match(createSessionBlock, /roleContextKey:\s*role\.key/);
    assert.match(createSessionBlock, /roleContextLabel:\s*role\.label/);
    assert.match(createSessionBlock, /roleContextTitle:\s*role\.title/);
  }
  assert.match(apiSource, /data:\s*\{ content, attachments, activeRoleKey:\s*role\.key \}/, "message sending should keep role routing context");
  assert.match(apiSource, /procurement\/approval\/bootstrap[\s\S]*?activeRoleKey:\s*role\.key/, "approval bootstrap should keep role routing context");
});

test("design manager mobile upload refreshes the Agent session like the web flow", () => {
  assert.match(pageSource, /function designUploadOriginalFilename\(file = \{\}\)/);
  assert.match(pageSource, /originalFilename:\s*designUploadOriginalFilename\(file\)/);
  assert.match(pageSource, /const refreshed = await refreshCurrentSessionMessages\(id, assistantCountBefore\)/);
  assert.match(pageSource, /料单已上传，正在解析结果；请在会话卡片中核对后继续确认。/);
  assert.match(pageSource, /raw\.assistant_message/);
});

test("mold manager mobile approval inbox reads the same profile state as web", () => {
  assert.match(apiSource, /profile === 'mold_manager_approval'.*?'mold_manager_approval'/s, "mold manager approval responses should keep the web state key");
  assert.match(pageSource, /managerRoleKey\.value === 'mold_manager' \? 'mold_manager_approval' : 'design_order_transfer'/, "the approval tool should select state by the active manager role");
  assert.match(pageSource, /nonEmptyRecord\(state\[activeApprovalStateKey\(\)\]\)/, "an empty design-manager state must not hide the current mold-manager inbox");
  assert.match(pageSource, /const visibleRoleTasks = computed\(\(\) => \{[\s\S]*?return roleQueueItems\.value\.filter\(\(task\) => !isApprovalLikeTask\(task\)\)[\s\S]*?\}\)/, "current tasks should match the web role queue instead of appending ERP workflow rows");
  assert.doesNotMatch(sourceSlice(pageSource, "const visibleRoleTasks", "const activeApprovalConfig"), /mergeAttachedOrderCostingTasks\(baseTasks,\s*erpTodoRows\.value,\s*approvalRows\.value\)/, "raw ERP todo rows must not inflate the mold-manager current-task count");
  assert.match(pageSource, /<button v-if="managerRoleKey !== 'mold_manager'" class="small-btn app-refresh-button" :disabled="erpTodoLoading" @click="loadErpRoleTodos">/, "mold manager current tasks should expose the same single role-queue refresh as web");
  assert.match(pageSource, /if \(isMoldManager\) \{[\s\S]*?erpTodoRows\.value = \[\][\s\S]*?await loadApprovalInbox\(\)[\s\S]*?\} else \{[\s\S]*?loadQualityDispatchTodos\(\), loadErpRoleTodos\(\), loadApprovalInbox\(\)/, "mold manager todo home should not load mobile-only ERP workflow rows before the role queue");
  assert.match(pageSource, /if \(managerRoleKey\.value === 'mold_manager'\) \{[\s\S]*?Promise\.all\(\[loadApprovalInbox\(\), loadRoleQueue\(\)\]\)[\s\S]*?\} else \{[\s\S]*?Promise\.all\(\[loadErpRoleTodos\(\), loadApprovalInbox\(\), loadRoleQueue\(\)\]\)/, "mold manager refresh after approval should keep the web role-queue source authoritative");
  assert.match(pageSource, /function isDesignApprovalTodoRow\(row = \{\}\) \{[\s\S]*?if \(isAttachedOrderCostingTask\(row\)\) return false[\s\S]*?managerRoleKey\.value === 'design_manager' \|\| managerRoleKey\.value === 'mold_manager'[\s\S]*?return \['design_pending', 'pending_design'\]\.includes\(status\)/, "the approval tool should not treat attached costing todos as mold-manager approval inbox rows");
  assert.match(apiSource, /role-queue\/.*itemLimit:\s*100,\s*forceRefresh:\s*true/s, "mold manager current tasks should bypass stale role-queue cache");
  assert.match(pageSource, /currentMode\.value === 'todo'[\s\S]*?loadTodoPage\(\)/, "returning to the todo page should refresh the current task queue");
  assert.match(pageSource, /v-if="managerRoleKey !== 'mold_manager'" class="drawing-anomaly-panel"/, "mold manager should not show mobile-only drawing anomaly data");
  assert.match(pageSource, /v-if="managerRoleKey !== 'mold_manager' &&[\s\S]*?class="quality-dispatch-panel"/, "mold manager should not show mobile-only quality dispatch data");
});

test("mold manager mobile attached order costing uses the authoritative ERP workflow", () => {
  assert.match(apiSource, /http\.get\('\/workflow\/myTodo', query\)/, "mold manager mobile should read attached order costing todos from the same personal ERP workflow as web first");
  assert.match(apiSource, /catch \(myTodoError\) \{[\s\S]*?http\.get\('\/workflow\/roleTodo',\s*\{[\s\S]*?roleKey:\s*'mold_manager'[\s\S]*?\.\.\.query[\s\S]*?\}\)/, "mold manager mobile should only fall back to role todos when personal todos are unavailable");
  assert.doesNotMatch(apiSource, /attached-order-costing\/todos/, "mobile should not call the unavailable dedicated costing todo list");
  assert.match(apiSource, /const ATTACHED_ORDER_COSTING_BUSINESS_TYPE = 'purchase_attached_order_costing'/);
  assert.match(apiSource, /function normalizeAttachedOrderCostingTodoRows\(response = \{\}\)[\s\S]*?taskType:\s*'attached_order_costing_todo'[\s\S]*?businessType:\s*ATTACHED_ORDER_COSTING_BUSINESS_TYPE/);
  assert.match(apiSource, /if \(normalizeRoleKey\(roleKey\) !== 'mold_manager'\) return success\(\[\]\)[\s\S]*?http\.get\('\/workflow\/myTodo'/, "only non-mold-manager roles should keep the empty compatibility result");
  for (const route of [
    "/purchase/attached-order-costing/todo/",
    "/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/parse",
    "/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/details/${encodeURIComponent(String(detailId))}/price",
    "/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/confirm",
    "/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/return",
    "/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/download-package",
    "/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/download-template",
    "/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/attachments/${encodeURIComponent(String(attachmentId))}/download",
  ]) {
    assert.match(attachedCostingApiSource, new RegExp(route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `${route} should be present`);
  }
  assert.doesNotMatch(attachedCostingApiSource, /\/purchase\/attached-order-costing\/tasks\//);
  assert.doesNotMatch(attachedCostingApiSource, /\/purchase\/attached-order-costing\/.*\/resolve-issue/);
  assert.doesNotMatch(attachedCostingApiSource, /\/purchase\/attached-order-costing\/.*\/drawing\/download/);
  assert.match(attachedCostingApiSource, /prepareNamedWechatUpload/);
  assert.match(attachedCostingApiSource, /uploadMultipartFile/);
  assert.match(attachedCostingApiSource, /uni\.uploadFile/);
  assert.match(attachedCostingApiSource, /uni\.downloadFile/);
  assert.match(attachedCostingApiSource, /readDownloadedError/, "download failures should surface backend error details instead of a bare status code");
  assert.match(pageSource, /@click="openRoleQueueTask\(task\)"/);
  assert.match(pageSource, /@click="openRoleQueueTask\(row\)"/);
  assert.match(pageSource, /values\.includes\('attached_order_costing_todo'\) \|\| values\.includes\('purchase_attached_order_costing'\)/);
  assert.match(pageSource, /titleText\.includes\('附图方料人工核价'\)/);
  assert.match(pageSource, /function mergeAttachedOrderCostingTasks\(baseTasks = \[\], \.\.\.candidateGroups\)[\s\S]*?if \(!isAttachedOrderCostingTask\(task\)\) return[\s\S]*?merged\.push\(task\)/);
  assert.match(pageSource, /if \(isAttachedOrderCostingTask\(task\)\) return false/);
  assert.match(pageSource, /async function openApprovalDetail\(row, options = \{\}\)[\s\S]*?if \(isAttachedOrderCostingTask\(resolvedRow\)\)/);
  assert.match(pageSource, /function attachedOrderCostingTaskId\(task = \{\}\)/);
  assert.match(pageSource, /attachedOrderCostingPopup\.value\?\.open\(todoId,\s*\{ taskId \}\)/);
  assert.doesNotMatch(pageSource, /@click="openApprovalDetail\((task|row|todo)\)"/);
  for (const action of [
    "downloadPackage",
    "downloadTemplate",
    "downloadAttachment",
    "downloadDrawing",
    "chooseCostingFile",
    "saveDetailPrice",
    "confirmTask",
    "returnTask",
  ]) {
    assert.match(attachedCostingPopupSource, new RegExp(action.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `${action} should be available`);
  }
  assert.doesNotMatch(attachedCostingPopupSource, /resolveIssue|openIssue|issuePopup/);
  assert.match(attachedCostingPopupSource, /退回设计重审时请填写退回原因/);
  assert.match(attachedCostingPopupSource, /emit\('updated'\)/);
  assert.match(attachedCostingPopupSource, /<scroll-view[\s\S]*class="costing-scroll"[\s\S]*enable-flex[\s\S]*@touchmove\.stop\.prevent="onScrollTouchMove"/, "the mobile costing sheet should have native and manual scroll fallback in mp-weixin");
  assert.match(attachedCostingPopupSource, /<view v-if="visible" class="costing-layer">/, "the mobile costing sheet should not depend on uni-popup touch handling");
  assert.match(attachedCostingPopupSource, /updatePopupMetrics/, "the mp-weixin costing sheet should get a runtime pixel height");
  assert.match(attachedCostingPopupSource, /\.costing-scroll \{ position:absolute;[\s\S]*bottom:106rpx/, "the costing scroll region should be pinned between header and footer");
  assert.match(attachedCostingPopupSource, /returnReasonError/, "empty return reason should show a complete inline error");
  assert.match(attachedCostingPopupSource, /<view v-if="confirmDialog\.visible" class="costing-confirm-layer"/, "costing confirmations should render inside the active costing layer");
  assert.match(attachedCostingPopupSource, /\.costing-confirm-layer \{[^}]*z-index:4/, "costing confirmations must sit above the costing sheet");
  assert.match(attachedCostingPopupSource, /requestCostingConfirm/, "costing actions should use the in-sheet confirmation helper");
  assert.doesNotMatch(sourceSlice(attachedCostingPopupSource, "async function confirmTask()", "async function returnTask()"), /uni\.showModal/, "confirm costing should not open a native modal behind the sheet");
  assert.doesNotMatch(sourceSlice(attachedCostingPopupSource, "async function returnTask()", "defineExpose"), /uni\.showModal/, "return costing should not open a native modal behind the sheet");
});

test("mold manager mobile attached order drawing download saves images and rejects CAD source files", () => {
  assert.match(attachedCostingPopupSource, /async function downloadDrawing\(row = \{\}\)/);
  assert.doesNotMatch(attachedCostingPopupSource, /attachedOrderCostingApi\.getTask/);
  assert.doesNotMatch(attachedCostingApiSource, /\/purchase\/attached-order-costing\/tasks\//);
  const start = attachedCostingPopupSource.indexOf("async function downloadDrawing(row = {})");
  const stop = attachedCostingPopupSource.indexOf("async function chooseCostingFile", start);
  const drawingDownloadBlock = attachedCostingPopupSource.slice(start, stop);
  const normalizeDownloadBlock = sourceSlice(attachedCostingPopupSource, "function normalizeDrawingDownloadResourceUrl", "function drawingResourcePreviewUrl");
  assert.match(drawingDownloadBlock, /for \(const candidateUrl of urls\)[\s\S]*?attachedOrderCostingApi\.downloadByUrl\(candidateUrl\)/);
  assert.match(drawingDownloadBlock, /const urls = uniqueDrawingUrls\(\[[\s\S]*?\.\.\.drawingCandidateUrls\(row\),[\s\S]*?\.\.\.drawingDownloadCandidateUrls\(row\),[\s\S]*?\]\)/);
  assert.match(attachedCostingPopupSource, /const DRAWING_DOWNLOAD_WEB_MESSAGE = '请前往web端进行下载'/);
  assert.match(attachedCostingPopupSource, /const DRAWING_CAD_EXTENSIONS = new Set\(\['dwg', 'dxf'\]\)/);
  assert.match(attachedCostingPopupSource, /const DRAWING_CAD_WEB_MESSAGE = '当前图纸为 CAD 源文件，小程序无法保存到相册，请前往 Web 端下载原文件。'/);
  assert.match(attachedCostingPopupSource, /const DRAWING_NON_IMAGE_WEB_MESSAGE = '当前图纸不是图片格式，无法保存到相册，请前往 Web 端下载原文件。'/);
  assert.match(drawingDownloadBlock, /error\.value = reason\?\.message \|\| DRAWING_ALBUM_SAVE_FAILED_MESSAGE/);
  assert.match(attachedCostingPopupSource, /function drawingCandidateUrls\(row = \{\}\)[\s\S]*?'drawingPreviewUrl', 'drawing_preview_url'[\s\S]*?'previewUrl', 'preview_url'[\s\S]*?'drawingDownloadUrl', 'drawing_download_url'/);
  assert.doesNotMatch(attachedCostingPopupSource, /function drawingCandidateUrls\(row = \{\}\)[\s\S]*?\.\.\.downloadUrls,/);
  assert.match(attachedCostingPopupSource, /function drawingDownloadCandidateUrls\(row = \{\}\)[\s\S]*?'drawingDownloadUrl', 'drawing_download_url'[\s\S]*?'downloadUrl', 'download_url'/);
  assert.match(attachedCostingPopupSource, /function drawingPreviewUrl\(row = \{\}\)[\s\S]*?drawingCandidateUrls\(row\)\[0\]/);
  assert.match(attachedCostingPopupSource, /function drawingDownloadUrl\(row = \{\}\)[\s\S]*?drawingDownloadCandidateUrls\(row\)\[0\]/);
  assert.match(attachedCostingPopupSource, /function drawingCanDownload\(row = \{\}\)[\s\S]*?drawingCandidateUrls\(row\)\.length > 0 \|\| drawingDownloadCandidateUrls\(row\)\.length > 0/);
  assert.match(attachedCostingPopupSource, /function normalizeDrawingResourceUrl\(url = ''\)[\s\S]*?\/purchase\\\/drawing\\\/resource\\\/\[\^\/\?\#\]\+[\s\S]*?\$1\/preview/);
  assert.match(attachedCostingPopupSource, /function drawingResourcePreviewUrl\(row = \{\}\)[\s\S]*?drawingResourceId[\s\S]*?drawing_resource_id[\s\S]*?drawingId[\s\S]*?drawing_id[\s\S]*?`\/purchase\/drawing\/resource\/\$\{encodeURIComponent\(resourceId\)\}\/preview`/);
  assert.doesNotMatch(normalizeDownloadBlock, /replace/);
  assert.match(normalizeDownloadBlock, /return text/);
  assert.match(attachedCostingPopupSource, /function drawingResourceDownloadUrl\(row = \{\}\)[\s\S]*?`\/purchase\/drawing\/resource\/\$\{encodeURIComponent\(resourceId\)\}\/download`/);
  assert.match(attachedCostingPopupSource, /v-if="drawingCanDownload\(row\)"/);
  assert.match(attachedCostingPopupSource, /function imageExtensionFromBytes\(bytes\)/);
  assert.match(attachedCostingPopupSource, /function drawingTypeFromBytes\(bytes\)/);
  assert.match(attachedCostingPopupSource, /readDrawingFileType\(filePath\)/);
  assert.match(attachedCostingPopupSource, /copyDrawingImageWithExtension\(filePath,\s*extension\)/);
  assert.match(attachedCostingPopupSource, /handleDrawingImageFile\(filePath,\s*imageExtension\)/);
  assert.match(attachedCostingPopupSource, /scope:\s*'scope\.writePhotosAlbum'/);
  assert.match(attachedCostingPopupSource, /uni\.saveImageToPhotosAlbum/);
  assert.match(attachedCostingPopupSource, /const DRAWING_ALBUM_SAVE_FAILED_MESSAGE = '图纸无法保存到相册，请到web端下载原文件'/);
  assert.doesNotMatch(drawingDownloadBlock, /previewImage|previewDrawingImageFile|openDrawingDocumentFile|uni\.openDocument|uni\.saveFile/);
  assert.doesNotMatch(attachedCostingPopupSource, /图纸已打开，长按图片可保存到相册/);
});

test("mini-program web bridge drawing download page saves images and rejects CAD source files", () => {
  assert.match(pagesJsonSource, /"path":\s*"drawingDownload\/index"/);
  assert.doesNotMatch(drawingDownloadPageSource, /attachedOrderCostingApi\.downloadDetailDrawing/);
  assert.match(drawingDownloadPageSource, /for \(const candidateUrl of urls\)[\s\S]*?attachedOrderCostingApi\.downloadByUrl\(candidateUrl\)/);
  assert.doesNotMatch(drawingDownloadPageSource, /if \(taskId && detailId\)/);
  assert.match(drawingDownloadPageSource, /const urls = Array\.isArray\(params\.value\.urls\) \? params\.value\.urls : \[\]/);
  assert.match(drawingDownloadPageSource, /const DRAWING_DOWNLOAD_WEB_MESSAGE = '请前往web端进行下载'/);
  assert.match(drawingDownloadPageSource, /const DRAWING_CAD_EXTENSIONS = new Set\(\['dwg', 'dxf'\]\)/);
  assert.match(drawingDownloadPageSource, /const DRAWING_CAD_WEB_MESSAGE = '当前图纸为 CAD 源文件，小程序无法保存到相册，请前往 Web 端下载原文件。'/);
  assert.match(drawingDownloadPageSource, /const DRAWING_NON_IMAGE_WEB_MESSAGE = '当前图纸不是图片格式，无法保存到相册，请前往 Web 端下载原文件。'/);
  assert.match(drawingDownloadPageSource, /message\.value = DRAWING_DOWNLOAD_WEB_MESSAGE/);
  assert.match(drawingDownloadPageSource, /message\.value = reason\?\.message \|\| DRAWING_ALBUM_SAVE_FAILED_MESSAGE/);
  assert.match(drawingDownloadPageSource, /const resourceId = decode\(query\.drawingResourceId \|\| query\.drawing_resource_id \|\| query\.resourceId \|\| query\.resource_id\)/);
  assert.match(drawingDownloadPageSource, /decode\(query\.fallbackUrl \|\| query\.fallback_url\)/);
  assert.match(drawingDownloadPageSource, /drawingResourcePreviewUrl\(resourceId\)/);
  assert.match(drawingDownloadPageSource, /url:\s*urls\[0\] \|\| ''/);
  assert.match(drawingDownloadPageSource, /urls,/);
  assert.match(drawingDownloadPageSource, /function drawingCandidateUrls\(values = \[\]\)/);
  assert.doesNotMatch(drawingDownloadPageSource, /for \(const candidate of \[normalizeDrawingResourceUrl\(text\), text\]\)/);
  assert.match(drawingDownloadPageSource, /function normalizeDrawingPreviewResourceUrl\(url = ''\)[\s\S]*?\/purchase\\\/drawing\\\/resource\\\/\[\^\/\?\#\]\+[\s\S]*?\$1\/preview/);
  assert.match(drawingDownloadPageSource, /function drawingResourcePreviewUrl\(resourceId = ''\)[\s\S]*?`\/purchase\/drawing\/resource\/\$\{encodeURIComponent\(resourceId\)\}\/preview`/);
  assert.match(drawingDownloadPageSource, /function drawingResourceDownloadUrl\(resourceId = ''\)[\s\S]*?`\/purchase\/drawing\/resource\/\$\{encodeURIComponent\(resourceId\)\}\/download`/);
  assert.match(drawingDownloadPageSource, /function imageExtensionFromBytes\(bytes\)/);
  assert.match(drawingDownloadPageSource, /function drawingTypeFromBytes\(bytes\)/);
  assert.match(drawingDownloadPageSource, /readDrawingFileType\(filePath\)/);
  assert.match(drawingDownloadPageSource, /copyDrawingImageWithExtension\(filePath,\s*extension\)/);
  assert.match(drawingDownloadPageSource, /handleImageFile\(filePath,\s*imageExtension\)/);
  assert.match(drawingDownloadPageSource, /scope:\s*'scope\.writePhotosAlbum'/);
  assert.match(drawingDownloadPageSource, /uni\.saveImageToPhotosAlbum/);
  assert.match(drawingDownloadPageSource, /const DRAWING_ALBUM_SAVE_FAILED_MESSAGE = '图纸无法保存到相册，请到web端下载原文件'/);
  assert.match(drawingDownloadPageSource, /下载完成后会直接保存到手机相册/);
  assert.doesNotMatch(drawingDownloadPageSource, /previewImage|previewImageFile|openDocumentFile|uni\.openDocument|uni\.saveFile/);
  assert.match(drawingDownloadPageSource, /图纸已保存到相册/);
});

test("mobile approval only advances after the Agent confirms submission", () => {
  assert.match(pageSource, /decision\.endsWith\('\.submitted'\) \|\| status\.includes\('submitted'\)/, "HTTP 200 alone must not be treated as approval success");
  assert.match(pageSource, /if \(!actionResult\.submitted\)[\s\S]*?throw new Error\(actionResult\.message/, "business failures should keep the detail open and show the Agent reason");
  assert.match(pageSource, /toast\.showSuccessToast\(action === 'reject' \? '已驳回，待办已刷新' : '已通过，待办已刷新'\)/, "successful actions should give visible feedback");
  assert.match(pageSource, /approvalPopup\.value\?\.close\(\)[\s\S]*?loadApprovalInbox\(\)[\s\S]*?loadRoleQueue\(\)/, "successful actions should close the detail and refresh both task sources");
});

test("mold manager mobile action submits the same delivery-date contract as web", () => {
  assert.match(pageSource, /firstText\(item\.name, item\.prop\) === 'expectedDate' && item\.type === 'date'/, "mobile should discover the delivery-date field from the Agent interaction schema");
  assert.match(pageSource, /approvalExpectedDateField\.value\?\.required === true/, "only workflow nodes marked by the backend should require a delivery date");
  assert.match(pageSource, /请选择最终要求到货日期后再通过审批/, "approve should explain the missing required delivery date");
  assert.match(pageSource, /action === 'approve' && approvalExpectedDateRequired\.value \? \{ expectedDate: approvalExpectedDate\.value \}/, "the selected delivery date should be sent with approval");
});

test("mold manager mobile action preserves the web interaction routing values", () => {
  assert.doesNotMatch(pageSource, /businessType:\s*firstText\([^\n]*'design_order'/, "approval actions must not be forced into the design-order direct route");
  assert.match(pageSource, /const businessType = firstText\(\s*values\.businessType,\s*values\.business_type,/s, "the detail interaction business type should take precedence");
  assert.match(pageSource, /const taskId = firstText\(\s*valuesMatch \? firstText\(values\.taskId, values\.task_id\)/s, "the reviewed interaction task should take precedence");
  assert.match(pageSource, /comment: approvalComment\.value \|\| \(action === 'reject' \? `\$\{managerLabel\.value\}驳回` : '同意'\)/, "mold-manager submission should not send a design-manager comment");
});
