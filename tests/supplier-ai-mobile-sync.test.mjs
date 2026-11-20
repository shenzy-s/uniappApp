import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const homeSource = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../pages/supplier/residentAiConversation/index.vue", import.meta.url), "utf8");
const acceptanceSheetSource = readFileSync(new URL("../pages/supplier/components/supplier-order-acceptance-sheet/supplier-order-acceptance-sheet.vue", import.meta.url), "utf8");
const supplierApiSource = readFileSync(new URL("../api/supplier/residentAiConversation.js", import.meta.url), "utf8");
const supplierPortalApiSource = readFileSync(new URL("../pages/supplier/api/supplier/supplier.js", import.meta.url), "utf8");
const supplierQuoteApiSource = readFileSync(new URL("../pages/supplier/api/supplier/quote.js", import.meta.url), "utf8");
const supplierDeliveryWorkbookSource = readFileSync(new URL("../pages/supplier/utils/supplierDeliveryWorkbook.js", import.meta.url), "utf8");
const chainUtilitySource = readFileSync(new URL("../utils/reconcileDocumentChain.js", import.meta.url), "utf8");
const disputeUtilitySource = readFileSync(new URL("../utils/reconcileDispute.js", import.meta.url), "utf8");

test("supplier reconciliation only calls object helpers defined by its own page", () => {
  assert.match(pageSource, /function getObject\(value\)/, "supplier page should keep one local object normalizer");
  assert.match(pageSource, /const payload = getObject\(task\.payload\)[\s\S]*?const workflow = getObject\(payload\.workflow\)/, "task workflow parsing should use the defined object normalizer");
  assert.match(pageSource, /const continuation = getObject\(continuationRes\.data\?\.data \|\| continuationRes\.data\)/, "continuation parsing should use the defined object normalizer");
  assert.doesNotMatch(pageSource, /\brecord\s*\(/, "supplier page must not call the processor-only record helper");
});

test("mobile supply-chain drawer exposes the supplier AI conversation", () => {
  assert.match(homeSource, /title:\s*'供应链协同管理'[\s\S]*?name:\s*'供应商工作台'/, "supply-chain group should include supplier workbench");
  assert.match(homeSource, /path:\s*'\/pages\/supplier\/residentAiConversation\/index\?entry=supply-chain-ai'/, "supplier AI shortcut should avoid path dedupe with the AI group");
  assert.match(homeSource, /'ai:procurementConversation:supplier'/, "supplier AI permission should reveal the shortcut");
  assert.match(homeSource, /exactRoles:\s*\[SUPPLIER_ROLE_KEY\]/, "supplier AI shortcut should stay supplier-only");
});

test("mobile supplier rejection uses the same ERP reason selector as web", () => {
  assert.match(supplierPortalApiSource, /listPurchaseOrderRejectReasons\(\)[\s\S]*?'\/supplier\/purchase-order\/options\/reject-reasons'/, "mobile should load the live ERP reject-reason options used by web");
  assert.match(pageSource, /<picker[\s\S]*?:range="aiRejectReasonOptions"[\s\S]*?range-key="label"[\s\S]*?请选择拒单原因[\s\S]*?<\/picker>/, "reject dialog should render a controlled option picker");
  assert.doesNotMatch(pageSource, /v-model="aiRejectReason"[\s\S]*?placeholder="请输入拒绝原因"/, "reject dialog must not keep the free-text reason input");
  assert.match(pageSource, /async function openAiRejectDialog\(\)[\s\S]*?await loadAiRejectReasonOptions\(\)/, "opening the dialog should refresh ERP options");
  assert.match(pageSource, /async function submitAiRejection\(\)[\s\S]*?reasonCode: selectedReason\.code[\s\S]*?reason: selectedReason\.label[\s\S]*?remark: selectedReason\.label/, "submission should send the selected ERP code and label");
  assert.match(pageSource, /aiRejectReasonOptionsLoading \|\| Boolean\(aiRejectReasonOptionsError\) \|\| !aiRejectReasonCode/, "submission should stay disabled while ERP options are unavailable");
});

test("mobile supplier todo keeps active return-replacement shipments aligned with web", () => {
  assert.match(pageSource, /function supplierOrderActiveReplacementRecords\(order = \{\}\)[\s\S]*?post_inbound_return[\s\S]*?arrival_rejected/, "active supplier return or rejected-delivery records should remain actionable replacement tasks");
  assert.match(pageSource, /function supplierOrderNeedsTodo\(row = \{\}\)[\s\S]*?supplierOrderActiveReplacementRecords\(row\)\.length/, "a replacement must not be hidden merely because the original PO has shipped");
  assert.match(pageSource, /function supplierOrderNeedsTodo\(row = \{\}\)[\s\S]*?supplierOrderCanRegisterShipment\(row\)/, "partially shipped orders with remaining shippable lines should stay in supplier todos");
  assert.match(pageSource, /taskType: 'supplier_replacement_delivery'[\s\S]*?replacementRecords/, "replacement work should be represented as a shipment task with its source records");
  assert.match(pageSource, /退货补发单：\$\{returnNos\.join\('、'\)\}/, "replacement todo cards should show the linked return document numbers");
  assert.match(pageSource, /if \(isSupplierReplacementTask\(task\)\) return '待退货补发'/, "replacement todo cards should use the web status label");
  assert.match(pageSource, /if \(isSupplierReplacementTask\(task\)\) return `补发登记（\$\{supplierReplacementDetailCount/, "replacement todo cards should expose the web-style replenishment quantity");
  assert.match(pageSource, /orderProcessReadonly \? '订单预览' : '订单处理'[\s\S]*?process-replacement-banner[\s\S]*?退货补发单/, "replacement registration should remain within the web-style order processing dialog");
  assert.match(pageSource, /const processDisplayedOrderDetails = computed\(\(\) => \{[\s\S]*?replacementProcessFallbackDetails\(processOrder\.value\)/, "replacement order processing should only display the affected material rows");
  assert.match(pageSource, /明细数<\/text><text>\{\{ processDisplayedOrderDetails\.length \}\} 条[\s\S]*?v-for="\(detail, index\) in processDisplayedOrderDetails"/, "replacement header and material table should use the same affected-detail count");
  assert.match(pageSource, /process-section-actions[\s\S]*?报价口径[\s\S]*?下载明细[\s\S]*?收起料单/, "order processing should retain the web price context, detail download, and material collapse controls");
  assert.match(pageSource, /process-exception-button[\s\S]*?openSupplierOrderExceptionReport\(processOrder\)[\s\S]*?异常上报/, "order processing should expose the web exception-report action");
  assert.match(pageSource, /已发货记录[\s\S]*?processShipmentHistory[\s\S]*?发货单[\s\S]*?物流单号/, "order processing should show the web shipment-history fields");
  assert.match(pageSource, /async function loadProcessShipmentRecords\([\s\S]*?supplierApi\.listDeliveries\(\{ purchaseOrderId: erpOrderId/, "shipment history should load the live ERP delivery records for the opened order");
  assert.match(pageSource, /function technicalRequirementsFromSupplierOrder\(order = \{\}\)[\s\S]*?tolerance_table/, "order processing should parse the web technical-requirement payload");
  assert.match(pageSource, /process-technical-requirements[\s\S]*?技术要求[\s\S]*?process-technical-table/, "order processing should show the same technical requirements and tolerance table as web");
  assert.match(pageSource, /process-technical-mobile-list[\s\S]*?长度公差[\s\S]*?厚度公差[\s\S]*?对角公差/, "mobile technical requirements should expose every tolerance field without a clipped wide table");
  assert.match(pageSource, /@media \(max-width:\s*600px\)\s*\{[\s\S]*?\.process-technical-table-scroll\s*\{\s*display:none;\s*\}[\s\S]*?\.process-technical-mobile-list\s*\{\s*display:grid;/, "mobile should replace the desktop tolerance table with compact tolerance cards");
  assert.match(pageSource, /function replacementProcessFallbackDetails\(order = \{\}\)[\s\S]*?originType: 'quality_replacement'[\s\S]*?replacementExceptionIds/, "the dialog should recover eligible replacement lines from order details when availability options lack their marker");
  assert.match(pageSource, /rows = rows\.filter\(isReplacementProcessDetail\)[\s\S]*?if \(!rows\.length\) rows = replacementProcessFallbackDetails\(processOrder\.value\)[\s\S]*?payload\.replacementExceptionIds/, "replacement registration should only select replacement details and submit their exception IDs");
  assert.match(pageSource, /v-if="canSupplierTodoReportException\(task\)" class="supplier-todo-exception"[\s\S]*?异常上报/, "supplier todo cards should preserve the web exception-report action");
  assert.match(pageSource, /function canSupplierTodoReportException\(task = \{\}\)[\s\S]*?taskRequiresShipment\(task\)[\s\S]*?isSupplierReplacementTask\(task\)/, "normal shipment todos and replacement cards should both expose exception reporting");
  assert.match(pageSource, /function supplierTodoStatusText\(task = \{\}\)[\s\S]*?taskRequiresShipment\(task\)[\s\S]*?supplierOrderStatusText\(task\)/, "supplier shipment todos should use the same order status label as the web order list");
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

test("mobile supplier AI syncs active and archived reconcile work from the formal web sources", () => {
  assert.doesNotMatch(pageSource, /reconcileStatementApi/, "supplier AI should not use the legacy supplier statement endpoints");
  assert.match(pageSource, /currentMode === 'todo'[\s\S]*?对账待处理[\s\S]*?已归档对账[\s\S]*?v-else-if="currentMode === 'orderCenter'"/, "active and archived reconcile work should render inside the supplier todo page");
  assert.match(pageSource, /getRoleQueueSummary\(\{ itemLimit: 200 \}\)/, "supplier AI should load the same formal supplier role queue as the web");
  assert.match(pageSource, /reconcile_statement_external_confirm/, "supplier AI should select the formal external confirmation task type");
  assert.match(supplierApiSource, /\/api\/sessions\/role-queue\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}[\s\S]*?itemLimit/, "supplier queue API should request the full web queue");
  assert.match(supplierApiSource, /listArchivedReconcileStatements\(\)[\s\S]*?\/api\/reconcile\/statements[\s\S]*?archiveStatus:\s*'archived'[\s\S]*?pageSize:\s*200/, "supplier archive should use the same formal statement query as the web");
  assert.doesNotMatch(supplierApiSource, /\/api\/procurement\/traces/, "supplier archive must not rebuild statements from projections");
  assert.match(pageSource, /function normalizeArchivedReconcileStatements\(response = \{\}\)[\s\S]*?map\(normalizeArchivedReconcileStatement\)/, "archived statement cards should consume formal statement summaries directly");
  assert.match(pageSource, /<text>对账月份<\/text>[\s\S]*?全部账期/, "archived reconcile section should expose the web month filter");
  assert.doesNotMatch(pageSource, /placeholder="采购方"/, "supplier archive should not use the legacy partner search");
  assert.match(pageSource, /@tap\.stop="previewArchivedReconcile\(item\)"[\s\S]*?>查看明细</, "archived reconcile records should open the complete in-page preview like the web");
  assert.doesNotMatch(pageSource, /activeArchivedReconcileRows\.slice\(0,\s*3\)|archived-reconcile-mini-list|toggleArchivedReconcileExpanded/, "archived cards should not show a misleading three-row mobile-only sample");
  assert.match(pageSource, /getReconcileStatement\(statement\.id\)/, "active and archived detail should share the role-scoped formal detail call");
  assert.match(supplierApiSource, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(statementId\)\}\$\{buildQuery\(\{[\s\S]*?roleKey:\s*ROLE_CONTEXT\.key/, "supplier detail should always send the same supplier role key as web");
  assert.match(pageSource, /对账单预览/, "supplier AI should render a reconcile preview popup");
  assert.match(pageSource, /\.reconcile-preview-dialog\s*\{[^}]*height:88vh;[^}]*max-height:88vh;/, "supplier AI preview popup should have a fixed height so the scroll body is visible");
  assert.match(pageSource, /流程节点/, "supplier AI should render reconcile workflow nodes");
  assert.match(pageSource, /approvalSteps\s*\|\|\s*payload\.approval_steps/, "supplier AI should read ERP approval steps");
  assert.match(pageSource, /operatorName[\s\S]*operator_name[\s\S]*approverName/, "supplier AI should render workflow operator cards");
  assert.match(pageSource, /archived-reconcile-actor-card/, "supplier AI workflow nodes should include actor cards");
  assert.match(pageSource, /对账明细/, "supplier AI should render reconcile detail rows");
  assert.match(pageSource, /查看单据链/, "supplier preview should expose the formal document chain for every detail");
  assert.match(supplierApiSource, /\/details\/\$\{encodeURIComponent\(detailId\)\}\/document-chain/, "document chain should use the formal endpoint");
  assert.match(pageSource, /确认对账[\s\S]*?提出异议/, "active supplier reconcile cards should expose the web confirmation and dispute actions");
  assert.match(supplierApiSource, /detailIds:[\s\S]*?detailItems:[\s\S]*?requestData\.scope[\s\S]*?requestedFinalAmount[\s\S]*?attachmentRefs[\s\S]*?businessRevision[\s\S]*?idempotencyKey[\s\S]*?\/external\/\$\{encodeURIComponent\(action\)\}/, "supplier external actions should submit the formal web payload");
  assert.match(supplierApiSource, /const requestData = \{\s*detailIds:[\s\S]*?detailItems:[\s\S]*?\}[\s\S]*?if \(action === 'dispute' && reason\) requestData\.reason = reason/, "confirm should only send the shared detail arrays while dispute adds dispute-only fields");
  assert.match(supplierApiSource, /requestData\.attachmentRefs = input\.attachmentRefs/, "reconcile attachments should follow the formal attachmentRefs contract");
  assert.doesNotMatch(supplierApiSource, /requestData\.attachments =/, "the legacy serialized attachment path should not coexist with attachmentRefs");
  assert.match(supplierApiSource, /function errorMessage\(value, fallback\)[\s\S]*?Array\.isArray\(value\)[\s\S]*?value\.message \?\? value\.msg \?\? value\.detail/, "structured backend validation errors should become readable text");
  assert.match(supplierApiSource, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(statementId\)\}\/export/, "supplier archive download should use the formal Excel endpoint");
  assert.doesNotMatch(pageSource, /\/pages\/reconcile\/statement\/index\?/, "supplier AI reconcile preview should not navigate to the z-paging reconcile page");
  assert.doesNotMatch(pageSource, /查看完整对账页/, "supplier AI preview should stay in the current page to avoid z-paging popup errors");
  assert.match(pageSource, /当前账户暂无已归档对账单。/, "archive empty state should match the web");
  assert.match(pageSource, /console\.warn\('\[supplier-ai\] load archived reconcile rows ignored:'/, "supplier reconcile sync failures should be logged for developers");
  assert.doesNotMatch(pageSource, /archivedReconcileError/, "supplier reconcile sync failures should not surface as interface errors");
});

test("supplier reconciliation rebuilds the web document chain and line-dispute workflow", () => {
  const chainBuilder = pageSource.match(/function buildReconcileDocumentChain\(detail = \{\}, rawNodes = \[\]\)[\s\S]*?\r?\n}\r?\n\r?\nfunction loadReconcileLineDisputeDraft/)?.[0] || "";
  assert.match(pageSource, /inspectionNo:\s*item\.inspectionNo \?\? item\.inspection_no/, "formal statement details should retain the inspection document number");
  assert.match(chainBuilder, /buildWebReconcileDocumentChain\([\s\S]*?reconcileDocumentChainExceptions/, "the page should use the shared web-aligned document chain");
  assert.match(chainUtilitySource, /label:\s*'采购下单'[\s\S]*?row\.purchaseOrderNo/, "the chain should derive purchase ordering from the authoritative detail");
  assert.match(chainUtilitySource, /label:\s*'供应商发货'[\s\S]*?row\.deliveryNo/, "the chain should derive supplier delivery from the authoritative detail");
  assert.match(chainUtilitySource, /label:\s*'仓库入库'[\s\S]*?row\.inboundNo/, "the chain should derive warehouse inbound from the authoritative detail");
  assert.match(chainUtilitySource, /label:\s*'品质检验'[\s\S]*?row\.inspectionNo/, "the fourth material chain node should be the inspection document returned by the formal detail");
  assert.doesNotMatch(chainUtilitySource, /rawNodes\.map/, "raw chain exception nodes must not replace the web business chain");
  assert.match(chainUtilitySource, /function reconcileDocumentChainExceptions[\s\S]*?flatMap[\s\S]*?groupLedgerId[\s\S]*?groupMatchesLedger/, "exception facts should match the current ledger or business material identity");
  assert.match(pageSource, /对账单位[\s\S]*?对账月份[\s\S]*?业务分类[\s\S]*?明细数量[\s\S]*?价税合计[\s\S]*?协商扣款[\s\S]*?抹零[\s\S]*?开票金额/, "mobile preview should expose the same statement summary as the web");
  assert.match(pageSource, /purchaseType === 'material'[\s\S]*?item\.materialName[\s\S]*?: `零件 \$\{\[firstText\(item\.partNo\), firstText\(item\.partName\)\]/, "raw material and outsource part labels should use the same business fields as the web");
  assert.match(pageSource, /此明细金额异议[\s\S]*?异议后的最终含税金额[\s\S]*?附件上传[\s\S]*?暂存本条异议/, "each detail chain should expose the web line-dispute controls and clearly identify the draft action");
  assert.match(disputeUtilitySource, /function reconcileDisputeAttachmentRefs[\s\S]*?detailId:[\s\S]*?contentType[\s\S]*?size[\s\S]*?refs\.length > 5/, "line-dispute attachments should use the same structured metadata contract and limit");
  assert.match(supplierApiSource, /async uploadReconcileAttachment[\s\S]*?url:\s*'\/common\/upload'/, "line-dispute attachments should use the same ERP upload endpoint as the web");
  assert.match(pageSource, /const reconcileLineDisputeTaskKey = ref\(''\)[\s\S]*?function reconcileLineDisputeCountForTask[\s\S]*?taskKey === reconcileLineDisputeTaskKey\.value \? reconcileLineDisputes\.value\.length : 0/, "line drafts should remain bound to their statement after the preview closes");
  assert.match(pageSource, /reconcileExternalDisputePayload\([\s\S]*?reconcileLineDisputes\.value/, "supplier submissions should use the shared web-aligned payload builder");
  assert.match(disputeUtilitySource, /detailItems\.length && requestedFinalAmount !== null[\s\S]*?整单金额异议与单条异议不能同时提交/, "whole-statement amounts and line disputes should remain mutually exclusive like the web");
});

test("supplier line disputes persist through the formal web workflow and show amount comparisons", () => {
  const normalizer = pageSource.match(/function normalizeSupplierReconcileTasks\(response = \{\}\)[\s\S]*?\n}/)?.[0] || "";
  assert.match(normalizer, /reconcile_external_progress/, "supplier mobile should keep formal dispute-progress tasks visible");
  assert.doesNotMatch(normalizer, /internal_confirmed/, "supplier mobile should not delete disputed tasks with a second status filter");
  assert.match(pageSource, /function supplierReconcileTaskIsActionable[\s\S]*?status === 'internal_confirmed'/, "only an internally confirmed statement should expose external actions");
  assert.match(pageSource, /reconcileLineDisputeCountForTask\(task\)[\s\S]*?openSupplierReconcileDispute\(task\)[\s\S]*?submitSupplierReconcileDispute\(task\)/, "line drafts should be submitted from the task card like the web workflow");
  assert.doesNotMatch(pageSource, /submitActiveReconcileLineDisputes|confirmActiveSupplierReconcile/, "the preview should not duplicate final external workflow actions");
  assert.match(pageSource, /saveReconcileLineDispute[\s\S]*?reconcileLineDisputeTaskKey\.value = supplierReconcileTaskKey\(activeReconcileTask\.value\)[\s\S]*?已暂存本条异议，请点击“提交异议”同步网页端/, "saving a row should preserve its task association and explain that it is not submitted yet");
  assert.doesNotMatch(pageSource, /verifySupplierReconcileAction|服务器尚未保存异议/, "mobile should follow web and accept the formal action response instead of reporting a false failure during eventual consistency");
  assert.match(pageSource, /submitReconcileExternalAction\([\s\S]*?loadRoleQueue\(\)/, "successful external actions should clear drafts and refresh the formal role queue");
  assert.match(pageSource, /reconcilePersistedLineDisputeFor[\s\S]*?reconcileDisputeLineComparison\(activeReconcileDisputeContext\.value,\s*item\)/, "reopened previews should rebuild submitted row disputes from formal detail data");
  assert.match(pageSource, /function loadReconcileLineDisputeDraft\(detail = \{\}\)[\s\S]*?reconcileLocalLineDisputeFor\(detail\)/, "a new supplier-confirmation round must not preload an accepted historical dispute as the current draft");
  assert.match(pageSource, /异议前对账金额[\s\S]*?异议后对账金额[\s\S]*?拟调整差额[\s\S]*?当前生效金额/, "statement totals should distinguish proposed and effective before/after amounts");
  assert.match(pageSource, /reconcile-preview-row--disputed[\s\S]*?border:2rpx solid #ef4444/, "disputed rows should be marked in red");
  assert.match(pageSource, /reconcile-preview-original-amount[\s\S]*?调整前[\s\S]*?异议后/, "each disputed row should show before and after amounts");
  assert.match(supplierApiSource, /data\.code !== undefined && Number\(data\.code\) !== 200/, "HTTP 200 business failures must not be reported as successful disputes");
});

test("mobile supplier AI shipment registration resolves ERP orders before opening", () => {
  assert.match(pageSource, /const SUPPLIER_ORDER_ERP_ID_KEYS = \[[\s\S]*?purchaseOrderErpId[\s\S]*?sourceOrderId[\s\S]*?poId/, "shipment registration should recognize nested ERP purchase order id fields");
  assert.match(pageSource, /function findSupplierOrderErpId\(source, depth = 0, seen = new Set\(\)\)[\s\S]*?Object\.values\(source\)/, "shipment registration should search nested order payloads");
  assert.match(pageSource, /async function resolveSupplierShipmentOrder\(order = \{\}\)[\s\S]*?supplierApi\.listPurchaseOrders\(\{[\s\S]*?purchaseOrderNo: targetOrderNo/, "shipment registration should fall back to ERP purchase order lookup by PO number");
  assert.match(pageSource, /async function openShipmentRegistration\(order\)[\s\S]*?const resolvedOrder = await resolveSupplierShipmentOrder\(order\)[\s\S]*?supplierApi\.getPurchaseOrder\(erpOrderId\)/, "shipment registration should resolve the ERP order before loading detail");
  assert.doesNotMatch(pageSource, /缺少订单标识，无法登记发货/, "shipment registration should not fail immediately when the order card only has a PO number");
});

test("mobile supplier AI reports supplier order exceptions through the web endpoint", () => {
  assert.match(pageSource, /<text>异常上报<\/text>/, "supplier order cards should expose exception report, not only consultation text");
  assert.match(pageSource, /@click\.stop="openSupplierOrderExceptionReport\(order\)"/, "order card exception action should open the report form directly");
  assert.match(pageSource, /ref="supplierOrderExceptionPopup"[\s\S]*?确认采购异常上报[\s\S]*?提交异常上报/, "mobile should render the web-style supplier order exception form");
  assert.match(pageSource, /async function openSupplierOrderExceptionReport\(order\)[\s\S]*?resolveSupplierExceptionOrder\(order\)[\s\S]*?supplierOrderExceptionPopup\.value\?\.open/, "opening the form should resolve authoritative order detail before rendering");
  assert.match(pageSource, /function shouldOpenSupplierOrderExceptionReport\(content = ''\)[\s\S]*?发货异常[\s\S]*?异常咨询/, "typed exception requests should be intercepted locally");
  assert.match(pageSource, /if \(shouldOpenSupplierOrderExceptionReport\(content\)\)[\s\S]*?openSupplierOrderExceptionReportFromContent\(content\)[\s\S]*?return/, "typed exception requests must not be sent to the AI messages endpoint");
  assert.match(pageSource, /async function submitSupplierOrderExceptionReport\(\)[\s\S]*?supplierApi\.reportSupplierOrderException\(actionTargetId, supplierOrderExceptionPayload\(\)\)/, "submission should call the web supplier-order exception endpoint");
  assert.match(supplierPortalApiSource, /reportSupplierOrderException\(orderSupplierId, data = \{\}\)[\s\S]*?\/api\/procurement\/supplier-orders\/\$\{encodeURIComponent\(orderSupplierId\)\}\/exceptions[\s\S]*?method:\s*'POST'/, "supplier portal API should expose the web exception endpoint");
  assert.doesNotMatch(pageSource, /createSupplierExceptionSession\([\s\S]*?反馈订单/, "exception report must not create a chat session and prefill a message");
});

test("mobile supplier AI exposes delivery list preview qr and export actions", () => {
  assert.match(pageSource, /supplierOrderCanRegisterShipment\(order\)[\s\S]*?发货登记/, "orders with remaining shippable lines should still expose shipment registration");
  assert.match(pageSource, /supplierOrderHasShipment\(order\)[\s\S]*?openDeliveryList\(order\)[\s\S]*?supplierOrderDeliveryButtonText\(order\)/, "order cards with deliveries should open an isolated delivery list");
  assert.match(pageSource, /ref="deliveryListPopup"[\s\S]*?发货单[\s\S]*?预览发货单[\s\S]*?二维码[\s\S]*?导出 Excel/, "delivery list rows should show the same button labels as web");
  assert.match(pageSource, /ref="deliveryListPopup"[\s\S]*?openDeliveryPreview\(delivery, deliveryListOrder\)[\s\S]*?openDeliveryQr\(delivery, deliveryListOrder\)[\s\S]*?exportOrderExcel\(deliveryListOrder, delivery\)/, "delivery list rows should own preview, QR, and export actions");
  assert.match(pageSource, /\.delivery-list-scroll\s*\{[^}]*height:min\(820rpx, calc\(100vh - 240rpx\)\)/, "delivery list popup should give uni scroll-view a real height so rows render below the header");
  assert.doesNotMatch(pageSource, /\.delivery-list-scroll\s*\{[^}]*height:0/, "delivery list popup must not collapse the scroll-view to header-only");
  assert.match(pageSource, /function supplierOrderHasRemainingShipment\(order = \{\}\)[\s\S]*?hasRemainingShipment[\s\S]*?shippedMaterialCount[\s\S]*?deliveredQuantity/, "shipment registration visibility should be based on remaining shippable content, not merely existing shipment records");
  assert.match(pageSource, /ref="deliveryPreviewPopup"[\s\S]*?发货单预览[\s\S]*?供应商发货单[\s\S]*?采购订单号[\s\S]*?发货总数/, "preview should render the web-style delivery document sheet");
  assert.match(pageSource, /明细列|序号[\s\S]*?模具号[\s\S]*?物料号[\s\S]*?物料名称[\s\S]*?零件号[\s\S]*?规格\/型号[\s\S]*?本次发货[\s\S]*?待收货/, "delivery preview should expose the web delivery detail columns");
  assert.match(pageSource, /async function openDeliveryPreview\(delivery = \{\}, order = \{\}\)[\s\S]*?deliveryPreviewPopup\.value\?\.open\?\.?\('center'\)[\s\S]*?loadSupplierDeliveryDetail\(delivery\)/, "preview should load the selected ERP delivery document instead of the readonly order detail flow");
  assert.match(pageSource, /function printDeliveryPreview\(\)[\s\S]*?请前往 Web 端进行打印/, "mobile print action should direct users to the web side");
  assert.doesNotMatch(pageSource, /window\.print|contentWindow\.print|frameWindow\.print/, "mobile delivery preview must not invoke browser printing");
  assert.match(pageSource, /ref="deliveryQrPopup"[\s\S]*?deliveryQrImage[\s\S]*?发货单号/, "QR action should render the QR image and delivery number");
  assert.doesNotMatch(pageSource, /复制链接|打开详情页/, "QR popup should not expose link-copy or in-app detail actions");
  assert.doesNotMatch(pageSource, /scanDeliveryQrCode|scanSupplierDeliveryCode|扫一扫/, "mobile supplier order center should not expose camera scan entry");
  assert.match(pageSource, /qrcodeGenerator\(0,\s*'M'\)[\s\S]*?createDataURL/, "QR popup should generate an in-page QR image instead of only showing text");
  assert.match(pageSource, /const deliveryQrDataUrlCache = new Map\(\)[\s\S]*?deliveryQrDataUrlCache\.get\(text\)[\s\S]*?if \(cachedDataUrl\) return cachedDataUrl[\s\S]*?deliveryQrDataUrlCache\.set\(text, dataUrl\)/, "reopening the same QR should reuse its data URL instead of writing another local file");
  assert.match(pageSource, /await qrFileSystemCall\(fileSystem, 'writeFile',[\s\S]*?catch \(error\) \{[\s\S]*?using data URL[\s\S]*?return dataUrl/, "QR rendering should fall back to its generated data URL when WeChat local storage is full");
  assert.match(pageSource, /function releaseDeliveryQrImage\(filePath = ''\)[\s\S]*?startsWith\(`\$\{userDataPath\}\/`\)[\s\S]*?unlink/, "QR cleanup should only unlink temporary files inside the WeChat user-data directory");
  assert.match(pageSource, /import \{[\s\S]*?supplierDeliveryQrContent[\s\S]*?\} from '\.\.\/utils\/supplierDeliveryWorkbook'/, "QR rendering should use the supplier subpackage scan URL builder");
  assert.match(pageSource, /supplierApi\.downloadDeliveryExport\(id\)/, "delivery export must use a real delivery ID");
  assert.match(supplierPortalApiSource, /downloadDeliveryExport\(deliveryId\)[\s\S]*?supplier\/delivery\/\$\{encodeURIComponent\(id\)\}\/export/, "download must call the ERP delivery export endpoint");
  assert.doesNotMatch(pageSource, /请前往网页端后台导出发货记录 Excel/);
  const exportAction = pageSource.slice(pageSource.indexOf('async function exportOrderExcel('), pageSource.indexOf('async function openShipmentRegistration('));
  assert.doesNotMatch(exportAction, /supplierApi\.downloadPurchaseOrder(?:DeliveryExport)?\(/, "delivery export must not call an order-level workbook endpoint");
  assert.match(pageSource, /\.supplier-quote-sheet \{ height:88vh; max-height:88vh; overflow:hidden;/, "the quote sheet should keep its content inside the mobile viewport");
  assert.match(pageSource, /\.supplier-quote-lines \{ flex:1 1 0; min-height:0; height:0; max-height:none;/, "quote lines should own the scrollable space instead of being covered by the remark field");
  assert.match(pageSource, /\.supplier-quote-total \+ \.supplier-quote-field textarea \{ height:82rpx; min-height:82rpx; max-height:82rpx;/, "the optional quote remark must stay compact");
  assert.match(supplierDeliveryWorkbookSource, /await import\('exceljs\/dist\/exceljs\.min\.js'\)/, "delivery workbook export should load ExcelJS only when building the workbook");
  assert.match(supplierDeliveryWorkbookSource, /await import\('qrcode'\)[\s\S]*?workbook\.addImage[\s\S]*?extension: 'png'/, "delivery workbook export should embed QR images without loading QRCode into the mini-program startup bundle");
  assert.match(supplierDeliveryWorkbookSource, /export async function buildSupplierOrderDeliveryWorkbook\(order = \{\}\)[\s\S]*?return workbook[\s\S]*?export async function exportSupplierOrderDeliveryWorkbook\(order = \{\}\)[\s\S]*?await buildSupplierOrderDeliveryWorkbook\(order\)/, "delivery workbook construction should be independently verifiable before browser download");
  assert.match(supplierDeliveryWorkbookSource, /import \{ ERP_WEB_URL \} from '\.\.\/\.\.\/\.\.\/constants\/app'/, "mobile QR links should use the configured ERP scan site rather than the Agent port");
  assert.match(supplierDeliveryWorkbookSource, /function scanQueryValue\(rawUrl = '', key = ''\)[\s\S]*?export function supplierDeliveryQrContent\(batch = \{\}, order = \{\}\)[\s\S]*?scanQueryValue\(rawUrl, 'token'\)[\s\S]*?purchaseOrderId=\$\{encodeURIComponent\(purchaseOrderId\)\}/, "QR content should work without browser URL APIs, preserve the ERP token, and append the matching purchase order id");
  assert.doesNotMatch(supplierDeliveryWorkbookSource, /new URL\(rawUrl|url\.searchParams/, "mini-program QR generation should not depend on browser URL APIs");
  assert.match(supplierDeliveryWorkbookSource, /export function supplierDeliveryExportBatches\(order = \{\}\)[\s\S]*?for \(const chain of chains\)[\s\S]*?deliveryBatches[\s\S]*?if \(batches\.length\)/, "delivery workbook export should use the current order's authoritative ERP delivery batches");
  assert.doesNotMatch(supplierDeliveryWorkbookSource, /AGENT_WEB_URL/, "supplier delivery QR links must not point at the Agent frontend port");
});

test("mobile supplier AI syncs pending quote and acceptance detail downloads", () => {
  assert.match(pageSource, /class="supplier-quote-actions"[\s\S]*?下载明细[\s\S]*?downloadActiveQuoteDetail[\s\S]*?提交报价/, "pending quote sheet should expose detail download without replacing submit");
  assert.match(pageSource, /async function downloadActiveQuoteDetail\(\)[\s\S]*?supplierQuoteApi\.downloadTaskDetail\(taskId\)[\s\S]*?下载报价明细失败/, "pending quote download should call the quote-task export API");
  assert.match(supplierQuoteApiSource, /downloadTaskDetail\(taskId\)[\s\S]*?\/supplier\/quote-task\/\$\{encodeURIComponent\(id\)\}\/export\?_t=\$\{Date\.now\(\)\}[\s\S]*?供应商报价明细_/, "supplier quote API should expose the non-cached ERP quote-task detail export");
  assert.match(pageSource, /:downloading="orderDetailDownloading"[\s\S]*?@download="downloadActiveSupplierOrderDetail"/, "supplier order detail sheet should route downloads back to the page");
  assert.match(acceptanceSheetSource, /defineEmits\(\['accept', 'reject', 'ship', 'download'\]\)/, "acceptance sheet should expose a download event");
  assert.match(acceptanceSheetSource, /readonly-actions[\s\S]*?下载明细[\s\S]*?登记发货/, "readonly order details should keep shipment and add download");
  assert.match(acceptanceSheetSource, /v-else class="sheet-actions"[\s\S]*?下载明细[\s\S]*?拒绝[\s\S]*?确认接单/, "pending acceptance details should keep accept/reject and add download");
  assert.match(supplierPortalApiSource, /downloadPurchaseOrder\(id\)[\s\S]*?supplierPurchaseOrderPath\(orderId, '\/export'\)\}\?_t=\$\{Date\.now\(\)\}/, "supplier purchase order detail export should be cache-busted");
  assert.match(pageSource, /async function downloadActiveSupplierOrderDetail\(order = activeSupplierOrderView\.value\)[\s\S]*?resolveSupplierShipmentOrder\(targetOrder\)[\s\S]*?supplierApi\.downloadPurchaseOrder\(orderId\)[\s\S]*?下载订单明细失败/, "pending acceptance download should resolve the ERP purchase order and use the purchase-order export");
});
test("mobile supplier AI drawer renders the same project tree levels as the web sidebar", () => {
  assert.match(supplierApiSource, /getProjectSidebarTree\(params = \{\}\)[\s\S]*?\/api\/supplier\/sidebar-tree/, "supplier AI drawer should use the same supplier project tree endpoint as web");
  assert.match(pageSource, /supplierResidentAiConversationApi\.getProjectSidebarTree\(\{ state: 'active' \}\)/, "supplier AI drawer should load the web-parity supplier sidebar tree first");
  assert.match(pageSource, /listSupplierOrderCenter\(\{[\s\S]*?shipmentStatus:\s*'all'[\s\S]*?includeDetails:\s*false[\s\S]*?\}\)/, "supplier AI drawer should keep order-center aggregation only as a fallback");
  assert.match(pageSource, /function buildProjectTreeRowsFromSupplierOrders\(orders = \[\]\)[\s\S]*?projectMap[\s\S]*?mold\.orders\.push/, "supplier AI drawer should still be able to aggregate supplier orders if the tree endpoint is unavailable");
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
