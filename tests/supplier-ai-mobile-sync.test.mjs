import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const homeSource = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../pages/supplier/residentAiConversation/index.vue", import.meta.url), "utf8");

test("mobile supply-chain drawer exposes the supplier AI conversation", () => {
  assert.match(homeSource, /title:\s*'供应链协同管理'[\s\S]*?name:\s*'供应商AI对话'/, "supply-chain group should include supplier AI");
  assert.match(homeSource, /path:\s*'\/pages\/supplier\/residentAiConversation\/index\?entry=supply-chain-ai'/, "supplier AI shortcut should avoid path dedupe with the AI group");
  assert.match(homeSource, /'ai:procurementConversation:supplier'/, "supplier AI permission should reveal the shortcut");
  assert.match(homeSource, /exactRoles:\s*\[SUPPLIER_ROLE_KEY\]/, "supplier AI shortcut should stay supplier-only");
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
  assert.match(pageSource, /getProjectSidebarTree\(\{ state: 'active' \}\)/, "supplier AI drawer should load the shared supplier sidebar tree");
  assert.match(pageSource, /v-for="mold in projectSidebarMolds\(project\)"/, "supplier AI drawer should render mold nodes below projects");
  assert.match(pageSource, /v-for="order in projectSidebarOrders\(mold\)"/, "supplier AI drawer should render order nodes below molds");
  assert.match(pageSource, /function projectSidebarMolds\(project = \{\}\)[\s\S]*?project\.molds/, "supplier AI drawer should read backend mold children");
  assert.match(pageSource, /function projectSidebarOrders\(mold = \{\}\)[\s\S]*?mold\.orders/, "supplier AI drawer should read backend order children");
  assert.match(pageSource, /function openTreeOrderPrompt\(order = \{\}\)[\s\S]*?orderQuery\.value = targetOrderNo/, "supplier AI drawer order nodes should open the matching order-center query");
});
