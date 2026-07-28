import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const homeSource = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../pages/supplier/residentAiConversation/index.vue", import.meta.url), "utf8");
const acceptanceSheetSource = readFileSync(new URL("../components/supplier-order-acceptance-sheet/supplier-order-acceptance-sheet.vue", import.meta.url), "utf8");
const supplierApiSource = readFileSync(new URL("../api/supplier/residentAiConversation.js", import.meta.url), "utf8");

test("mobile supply-chain drawer exposes the supplier AI conversation", () => {
  assert.match(homeSource, /title:\s*'供应链协同管理'[\s\S]*?name:\s*'供应商AI对话'/, "supply-chain group should include supplier AI");
  assert.match(homeSource, /path:\s*'\/pages\/supplier\/residentAiConversation\/index\?entry=supply-chain-ai'/, "supplier AI shortcut should avoid path dedupe with the AI group");
  assert.match(homeSource, /'ai:procurementConversation:supplier'/, "supplier AI permission should reveal the shortcut");
  assert.match(homeSource, /exactRoles:\s*\[SUPPLIER_ROLE_KEY\]/, "supplier AI shortcut should stay supplier-only");
});

test("mobile supplier AI history menu syncs web pin archive delete actions", () => {
  assert.match(pageSource, /@click\.stop="openSessionActions\(item\)"/, "session rows should open a web-style action menu instead of only deleting");
  assert.match(pageSource, /itemList:\s*\[pinned \? '取消置顶' : '置顶',\s*'归档',\s*'删除'\]/, "session action menu should expose pin, archive, and delete");
  assert.match(pageSource, /function toggleSessionPinned\(item = \{\}\)[\s\S]*?savePinnedSessionIds/, "pinning should persist locally like the web sidebar");
  assert.match(pageSource, /const SUPPLIER_PINNED_SESSION_IDS_KEY = 'supplier_ai_pinned_session_ids'/, "supplier pinned sessions should have a stable storage key");
  assert.match(pageSource, /pinned\.length \? \{ label: '置顶', sessions: pinned \}/, "pinned sessions should render in a separate top group");
  assert.match(pageSource, /function archiveSession\(item = \{\}\)[\s\S]*?supplierResidentAiConversationApi\.archiveSession\(item\.sessionId,\s*true\)/, "archive should call the session archive endpoint");
  assert.match(pageSource, /savePinnedSessionIds\(pinnedSessionIds\.value\.filter/, "archive/delete should clean up local pin state");
  assert.match(pageSource, /function deleteSession\(item\)[\s\S]*?supplierResidentAiConversationApi\.deleteSession\(item\.sessionId\)[\s\S]*?已删除/, "delete should remain available and refresh the local list");
  assert.match(supplierApiSource, /async archiveSession\(sessionId, archived = true\)[\s\S]*?\/api\/sessions\/\$\{encodeURIComponent\(sessionId\)\}\/archive[\s\S]*?method:\s*'PATCH'[\s\S]*?data:\s*\{ archived \}/, "supplier API should expose the shared session archive endpoint");
});

test("mobile supplier AI todo syncs archived reconcile records from the web source", () => {
  assert.match(pageSource, /import\s+\{\s*reconcileStatementApi\s*\}\s+from\s+'..\/..\/..\/api\/reconcile\/statement'/, "supplier AI page should use the shared reconcile API");
  assert.match(pageSource, /currentMode === 'todo'[\s\S]*?已归档对账记录[\s\S]*?v-else-if="currentMode === 'orderCenter'"/, "archived reconcile records should render inside the supplier todo page");
  assert.match(pageSource, /reconcileStatementApi\.list\(\{\s*pageNum:\s*1,\s*pageSize:\s*3,\s*archiveStatus:\s*'archived',\s*partnerName:\s*query\s*\},\s*true\)/, "supplier AI page should load archived supplier statements");
  assert.match(pageSource, /已归档对账记录/, "supplier AI todo should render the archived reconcile section");
  assert.match(pageSource, /placeholder="采购方"/, "archived reconcile section should expose the web purchase-side search");
  assert.match(pageSource, /@tap\.stop="previewArchivedReconcile\(item\)"[\s\S]*?>预览</, "archived reconcile preview should open the in-page preview");
  assert.match(pageSource, /@tap\.stop="toggleArchivedReconcileExpanded\(item\)"[\s\S]*?>展开</, "archived reconcile expand should open in-page details");
  assert.match(pageSource, /reconcileStatementApi\.detail\(statement\.id,\s*true\)/, "preview and expand should load supplier reconcile details");
  assert.match(pageSource, /对账单预览/, "supplier AI should render a reconcile preview popup");
  assert.match(pageSource, /\.reconcile-preview-dialog\s*\{[^}]*height:88vh;[^}]*max-height:88vh;/, "supplier AI preview popup should have a fixed height so the scroll body is visible");
  assert.match(pageSource, /流程节点/, "supplier AI should render reconcile workflow nodes");
  assert.match(pageSource, /approvalSteps\s*\|\|\s*payload\.approval_steps/, "supplier AI should read ERP approval steps");
  assert.match(pageSource, /operatorName[\s\S]*operator_name[\s\S]*approverName/, "supplier AI should render workflow operator cards");
  assert.match(pageSource, /archived-reconcile-actor-card/, "supplier AI workflow nodes should include actor cards");
  assert.match(pageSource, /对账明细/, "supplier AI should render reconcile detail rows");
  assert.doesNotMatch(pageSource, /\/pages\/reconcile\/statement\/index\?/, "supplier AI reconcile preview should not navigate to the z-paging reconcile page");
  assert.doesNotMatch(pageSource, /查看完整对账页/, "supplier AI preview should stay in the current page to avoid z-paging popup errors");
  assert.match(pageSource, /当前没有网页端可同步的供应商归档对账记录/, "empty state should be quiet when no archived reconcile data is synced");
  assert.match(pageSource, /console\.warn\('\[supplier-ai\] load archived reconcile rows ignored:'/, "supplier reconcile sync failures should be logged for developers");
  assert.doesNotMatch(pageSource, /archivedReconcileError/, "supplier reconcile sync failures should not surface as interface errors");
});

test("mobile supplier AI shipment registration resolves ERP orders before opening", () => {
  assert.match(pageSource, /const SUPPLIER_ORDER_ERP_ID_KEYS = \[[\s\S]*?purchaseOrderErpId[\s\S]*?sourceOrderId[\s\S]*?poId/, "shipment registration should recognize nested ERP purchase order id fields");
  assert.match(pageSource, /function findSupplierOrderErpId\(source, depth = 0, seen = new Set\(\)\)[\s\S]*?Object\.values\(source\)/, "shipment registration should search nested order payloads");
  assert.match(pageSource, /async function resolveSupplierShipmentOrder\(order = \{\}\)[\s\S]*?supplierApi\.listPurchaseOrders\(\{[\s\S]*?purchaseOrderNo: targetOrderNo/, "shipment registration should fall back to ERP purchase order lookup by PO number");
  assert.match(pageSource, /async function openShipmentRegistration\(order\)[\s\S]*?const resolvedOrder = await resolveSupplierShipmentOrder\(order\)[\s\S]*?supplierApi\.getPurchaseOrder\(erpOrderId\)/, "shipment registration should resolve the ERP order before loading detail");
  assert.doesNotMatch(pageSource, /缺少订单标识，无法登记发货/, "shipment registration should not fail immediately when the order card only has a PO number");
});

test("mobile supplier AI drawer renders the same project tree levels as the web sidebar", () => {
  assert.doesNotMatch(pageSource, /getProjectSidebarTree\(\{ state: 'active' \}\)/, "supplier AI drawer should not call the missing supplier sidebar-tree endpoint");
  assert.match(pageSource, /listSupplierOrderCenter\(\{[\s\S]*?shipmentStatus:\s*'all'[\s\S]*?includeDetails:\s*false[\s\S]*?\}\)/, "supplier AI drawer should build its project tree from the available supplier order center source");
  assert.match(pageSource, /function buildProjectTreeRowsFromSupplierOrders\(orders = \[\]\)[\s\S]*?projectMap[\s\S]*?mold\.orders\.push/, "supplier AI drawer should aggregate supplier orders into project/mold/order tree rows");
  assert.match(pageSource, /v-for="mold in projectSidebarMolds\(project\)"/, "supplier AI drawer should render mold nodes below projects");
  assert.match(pageSource, /v-for="order in projectSidebarOrders\(mold\)"/, "supplier AI drawer should render order nodes below molds");
  assert.match(pageSource, /function projectSidebarMolds\(project = \{\}\)[\s\S]*?project\.molds/, "supplier AI drawer should read backend mold children");
  assert.match(pageSource, /function projectSidebarOrders\(mold = \{\}\)[\s\S]*?mold\.orders/, "supplier AI drawer should read backend order children");
  assert.match(pageSource, /function firstProjectTreeOrder\(project = \{\}\)[\s\S]*?projectSidebarMolds\(project\)[\s\S]*?projectSidebarOrders\(mold\)\[0\]/, "supplier AI project nodes should resolve their first tree order");
  assert.match(pageSource, /async function openProjectPrompt\(project = \{\}\)[\s\S]*?await openTreeOrderConversation\(order\)/, "supplier AI project clicks should open the order conversation directly when an order exists");
  assert.match(pageSource, /async function openMoldPrompt\(mold = \{\}, project = \{\}\)[\s\S]*?await openTreeOrderConversation\(order\)/, "supplier AI mold clicks should open the order conversation directly when an order exists");
  assert.match(pageSource, /function openOrderCenterQuery\(keyword = ''\)[\s\S]*?orderQuery\.value = query/, "supplier AI tree should keep order-center query only as a fallback");
  assert.match(pageSource, /@click="openTreeOrderConversation\(order\)"/, "supplier AI drawer order nodes should open the matching order conversation");
  assert.match(pageSource, /function treeOrderSupplierSessionId\(order = \{\}\)[\s\S]*?order\.orderSupplierId/, "supplier AI drawer should use the tree order supplier-session id");
  assert.match(pageSource, /async function activateTreeSupplierOrderDetail\(order = \{\}\)[\s\S]*?supplierApi\.getPurchaseOrder\(targetOrderId\)/, "supplier AI tree orders should load ERP purchase-order detail by the matching id");
  assert.match(pageSource, /activeSupplierOrderReadonly \? '查看订单明细' : '查看接单信息'/, "supplier AI tree orders should show a readonly order-detail entry");
  assert.match(pageSource, /inputText\.value = ''[\s\S]*?await activateTreeSupplierOrderDetail\(order\)/, "supplier AI tree orders should not prefill an AI query message");
  assert.match(pageSource, /function shouldOpenActiveOrderDetail\(content = ''\)[\s\S]*?text\.includes\('订单明细'\)/, "supplier AI should intercept order-detail query text locally");
  assert.match(pageSource, /if \(shouldOpenActiveOrderDetail\(content\)\)[\s\S]*?await openActiveAcceptance\(\)[\s\S]*?return/, "supplier AI should open the order detail sheet instead of sending order-detail queries to AI");
  assert.match(pageSource, /class="tree-order-query-card"[\s\S]*?查看订单明细[\s\S]*?采购订单号：\{\{ orderNo\(activeSupplierOrderView\) \}\}/, "supplier AI should show the web-style order detail card directly in the chat area");
  assert.match(pageSource, /await openSupplierOrderConversation\(targetSessionId\)[\s\S]*?messages\.value = \[\]/, "supplier AI tree orders should hide stale AI replies and show only the direct order-detail card");
});

test("mobile supplier order detail sheet supports readonly web-style detail viewing", () => {
  assert.match(pageSource, /:readonly="activeSupplierOrderReadonly"/, "supplier AI should pass readonly state to the order detail sheet");
  assert.match(acceptanceSheetSource, /readonly\s*:\s*\{[\s\S]*?type:\s*Boolean[\s\S]*?default:\s*false/, "order detail sheet should expose a readonly prop");
  assert.match(acceptanceSheetSource, /readonly \? '订单明细' : '确认接单'/, "readonly sheet title should match order detail viewing");
  assert.match(acceptanceSheetSource, /v-if="!readonly" class="form-row"/, "readonly sheet should hide acceptance-only promised date input");
  assert.match(acceptanceSheetSource, /v-if="readonly" class="sheet-actions readonly-actions"/, "readonly sheet should hide accept/reject actions");
  assert.match(acceptanceSheetSource, /@click="requestShipment"[\s\S]*?登记发货/, "readonly sheet should open shipment registration instead of only closing");
  assert.match(pageSource, /@ship="openAiShipmentRegistration"/, "supplier AI readonly order detail should route shipment registration to the page");
  assert.match(pageSource, /async function openAiShipmentRegistration\([\s\S]*?acceptanceSheet\.value\?\.close\?\.\(\)[\s\S]*?openShipmentRegistration\(order\)/, "supplier AI should close detail sheet and open the web-style shipment registration flow");
  assert.match(acceptanceSheetSource, /class="readonly-summary"[\s\S]*?订单总览[\s\S]*?采购订单号：/, "readonly sheet should render the web-style order overview");
  assert.match(acceptanceSheetSource, /class="readonly-meta-grid"[\s\S]*?采购方[\s\S]*?来源申请[\s\S]*?订单交期[\s\S]*?明细数/, "readonly sheet should render the web-style meta cards");
  assert.match(acceptanceSheetSource, /const DEFAULT_BUYER_COMPANY_NAME = '青岛瑞利杰金属有限公司'/, "readonly sheet should share the web default buyer company");
  assert.match(acceptanceSheetSource, /const buyerName = computed\(\(\) => \{[\s\S]*?props\.order\.buyerCompanyName[\s\S]*?payload\.buyerCompanyName[\s\S]*?nestedOrder\.buyerCompanyName[\s\S]*?nestedPayload\.buyerCompanyName[\s\S]*?DEFAULT_BUYER_COMPANY_NAME/, "readonly sheet should read buyer company fields like the web detail modal");
  assert.doesNotMatch(acceptanceSheetSource, /props\.order\.companyName|props\.order\.company_name/, "readonly sheet should not use account companyName as purchase-party fallback");
  assert.doesNotMatch(acceptanceSheetSource, /const buyerName = computed\(\(\) => firstText\([\s\S]*?supplierName/, "readonly sheet should not use supplier fields as purchase-party fallback");
  assert.match(acceptanceSheetSource, /class="readonly-amounts"[\s\S]*?报价口径[\s\S]*?税率[\s\S]*?合计/, "readonly sheet should render pricing summary like the web detail modal");
  assert.match(acceptanceSheetSource, /class="readonly-table-row readonly-table-head"[\s\S]*?物料号[\s\S]*?物料名称[\s\S]*?规格\/型号[\s\S]*?材质[\s\S]*?单位[\s\S]*?单价[\s\S]*?数量[\s\S]*?小计/, "readonly sheet should render the full order detail table columns");
});
