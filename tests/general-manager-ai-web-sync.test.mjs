import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/generalManager/aiConversation/index.vue", import.meta.url), "utf8");
const apiSource = readFileSync(new URL("../api/generalManager/aiConversation.js", import.meta.url), "utf8");
const workbenchHeaderSource = readFileSync(new URL("../components/ai/RoleAiWorkbenchHeader.vue", import.meta.url), "utf8");

test("general manager mobile prompts mirror the web full-chain prompt set", () => {
  assert.match(pageSource, /generalManagerPromptGroups/, "general manager prompts should be grouped");
  assert.match(pageSource, /全链路查询/, "missing full-chain prompt group/tool");

  for (const prompt of [
    "查 M250238 整体进度",
    "看 M250238-P4 当前进度",
    "查看 M250238-P4 模具全链路",
    "M250238-P4 哪些零件影响交付",
    "M250238-P4 P6 卡在哪里",
    "查询 M250238-P4-U2-02 的状态",
  ]) {
    assert.match(pageSource, new RegExp(prompt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `missing prompt: ${prompt}`);
  }
});

test("general manager mobile syncs web project tree and query entry", () => {
  assert.match(apiSource, /\/api\/procurement\/sidebar-tree/, "missing procurement sidebar tree API");
  assert.match(apiSource, /roleKey:\s*ROLE_CONTEXT\.key/, "project tree should use the general manager role key");
  assert.match(pageSource, /loadProjectSidebarTree/, "mobile page should load project sidebar data");
  assert.match(pageSource, /projectRows/, "mobile page should render project rows");
  assert.match(pageSource, /searchFlowTraces/, "order center should query full-chain traces");
  assert.match(pageSource, /sendSuggestion\('查 M250238 整体进度'\)/, "bottom tool should trigger full-chain query");
});

test("general manager mobile uses the shared workbench header instead of the legacy page navigation", () => {
  assert.match(pageSource, /<role-ai-workbench-header[\s\S]*?:title="headTitle"/, "header should use the role workbench title");
  assert.match(pageSource, /subtitle="董事长工作台"/, "header should identify the chairman workbench");
  assert.match(pageSource, /mode-variant="chairman"/, "header should use the supplier-style chairman tab presentation");
  assert.match(pageSource, /@open-drawer="openDrawer"/, "header menu should retain the project drawer entry");
  assert.match(pageSource, /role-resident="general_manager"/, "header should retain the notification bell");
  assert.doesNotMatch(pageSource, /class="page-nav"/, "legacy page navigation should not render");
  assert.doesNotMatch(pageSource, /function goBack\(/, "legacy navigation handler should be removed");
  assert.match(workbenchHeaderSource, /role-ai-mode-badge/, "shared header should render tab badges");
  assert.match(workbenchHeaderSource, /has-supplier-tabs/, "shared header should scope the supplier-style tab presentation");
  assert.match(workbenchHeaderSource, /<view class="role-ai-menu-button" role="button"/, "menu trigger should avoid the mini-program button outline");
  assert.match(workbenchHeaderSource, /:class="item\.key === activeMode \? 'role-ai-mode-tab active' : 'role-ai-mode-tab'"[\s\S]*?role="tab"/, "mode triggers should avoid the mini-program button outline");
  assert.match(workbenchHeaderSource, /has-supplier-tabs \.role-ai-menu-button\{border:0;background:transparent;box-shadow:none\}/, "supplier-style workbench menus should not render a visible container");
  assert.match(workbenchHeaderSource, /has-supplier-tabs \.role-ai-mode-tabs\{display:grid[\s\S]*?grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/, "chairman tabs should match the supplier three-column layout");
  assert.match(workbenchHeaderSource, /has-supplier-tabs \.role-ai-mode-scroll\{height:98rpx;border-top:0;border-bottom:0/, "chairman tab bar should use a single bottom divider");
  assert.match(workbenchHeaderSource, /has-supplier-tabs \.role-ai-mode-tab\.active\{background:#dce8f5/, "chairman selected tab should match the supplier active state");
});

test("general manager mobile renders the workbench summary and processed records from web approval history", () => {
  assert.match(pageSource, /generalManagerSummaryCards/, "todo page should render the five summary cards");
  assert.match(pageSource, /待处理[\s\S]*?价格审批[\s\S]*?定标审批[\s\S]*?对账确认[\s\S]*?已处理记录/, "summary cards should match the web workbench categories");
  assert.match(pageSource, /<view class="general-manager-summary-scroll">/, "mobile summary cards should not use a horizontal scroll-view");
  assert.match(pageSource, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/, "mobile summary cards should fit inside three columns");
  assert.match(pageSource, /\.general-manager-summary-scroll \{\s*overflow-x: hidden;/, "mobile summary cards should not leak horizontally");
  assert.match(pageSource, /normalizeApprovalHistory/, "processed records should normalize the approval-history response");
  assert.match(pageSource, /processed-record-panel/, "processed records should have a dedicated workbench panel");
  assert.match(pageSource, /isGeneralManagerAwardApproval/, "award approvals must use explicit award evidence");
  assert.match(pageSource, /class="empty-card"/, "the workbench should retain dashed empty states");
});

test("general manager mobile loads processed records from the web approval-history endpoint", () => {
  assert.match(apiSource, /getApprovalHistory\(options\s*=\s*\{\}\)/, "approval history API should accept options");
  assert.match(apiSource, /limit\s*\|\|\s*100/, "approval history should default to the web limit");
  assert.match(apiSource, /approval-history\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}\$\{buildQuery\(\{\s*limit\s*\}\)\}/, "approval history should use the role-specific web endpoint");
  assert.match(pageSource, /loadApprovalHistory/, "todo page should load approval history independently");
  assert.match(pageSource, /readonlyRoleTasks\.value\s*=\s*normalizeApprovalHistory\(response\.data\)/, "processed records should bind to approval-history data");
  assert.match(pageSource, /Promise\.allSettled\(\[\s*loadRoleQueueTodo\(\),\s*loadApprovalHistory\(\),/, "todo refresh should load the queue and history separately");
  assert.doesNotMatch(pageSource, /readonlyRoleTasks\.value\s*=\s*summary\.readonlyTasks/, "processed records must not be inferred from the todo queue");
});

test("general manager processed records open the same read-only approval detail as web", () => {
  assert.match(pageSource, /@click="openApprovalHistoryDetail\(item\)"/, "processed rows should open their approval detail");
  assert.match(pageSource, /function openApprovalHistoryDetail\(item\s*=\s*\{\}\)/, "mobile should translate a history record into an approval detail row");
  assert.match(pageSource, /historyMode:\s*true/, "history detail should explicitly use history mode");
  assert.match(pageSource, /readOnly:\s*true/, "history detail should never render approval actions");
  assert.match(pageSource, /focusSection:\s*'approval_history'/, "history detail should focus the same web section");
  assert.match(pageSource, /historyAction:\s*firstText\(source\.action,\s*source\.historyAction/, "history detail should preserve the processed action");
  assert.match(pageSource, /const isReadonlyApprovalDetail/, "history detail should have an explicit read-only presentation");
  assert.match(pageSource, /function isGeneralManagerPriceApprovalTodo[\s\S]*?historyMode === true[\s\S]*?return false/, "history records must not be routed back to the current price todo API");
});

test("general manager mobile role queue requests the full web todo list", () => {
  assert.match(apiSource, /getRoleQueueSummary\(options\s*=\s*\{\}\)/, "role queue API should accept options");
  assert.match(apiSource, /itemLimit\s*\|\|\s*options\.limit\s*\|\|\s*200/, "role queue should default to the backend maximum item limit");
  assert.match(apiSource, /role-queue\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}\$\{buildQuery\(\{\s*itemLimit\s*\}\)\}/, "role queue request should include itemLimit query");
});

test("general manager mobile renders price approval queue metadata from web payloads", () => {
  assert.match(pageSource, /payload\.routeQuery\s*\|\|\s*payload\.route_query/, "price approval cards should read routeQuery metadata");
  assert.match(pageSource, /route\.supplierName/, "price approval supplier should support routeQuery supplierName");
  assert.match(pageSource, /approvalIds\s*\|\|\s*row\.approval_ids/, "price approval count should support approvalIds from the web queue payload");
  assert.match(pageSource, /priceApprovalSupplierFromSubtitle/, "price approval supplier should fall back to subtitle parsing");
  assert.match(pageSource, /\\d\+\\s\*条/, "price approval count should parse the web subtitle count such as 55条");
});

test("general manager mobile project sidebar expands nodes like the web tree", () => {
  assert.match(pageSource, /visibleProjectTreeRows/, "project sidebar should render flattened visible tree rows");
  assert.match(pageSource, /handleProjectTreeNode\(node\)/, "project sidebar row clicks should use tree-node handling");
  assert.match(pageSource, /if\s*\(node\.hasChildren\)\s*\{[\s\S]*toggleProjectTreeNode\(node\.key\)/, "parent project nodes should expand instead of opening chat");
  assert.match(pageSource, /expandedProjectTreeKeys/, "project sidebar should keep expanded node state");
  assert.doesNotMatch(pageSource, /v-for="project in projectRows"[\s\S]{0,220}@click="openProjectPrompt\(project\)"/, "project rows must not directly start a new chat");
});

test("general manager mobile opens web full-chain widget details", () => {
  assert.match(pageSource, /ref="fullChainPopup"/, "missing full-chain detail popup");
  assert.match(pageSource, /selectedFullChainWidget/, "full-chain widget data should be selectable");
  assert.match(pageSource, /widget/, "message cards should retain the raw web widget");
  assert.match(pageSource, /s14\.mold_full_chain/, "full-chain widgets should be detected by type");
  assert.match(pageSource, /fullChainSections/, "full-chain widget sections should render");
  assert.match(pageSource, /状态节点/, "full-chain detail should support status nodes");
  assert.match(pageSource, /零件明细/, "full-chain detail should support part rows");
});
