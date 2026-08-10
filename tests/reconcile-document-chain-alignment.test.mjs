import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const utilitySource = readFileSync(
  new URL("../utils/reconcileDocumentChain.js", import.meta.url),
  "utf8",
);
const utility = await import(
  `data:text/javascript;base64,${Buffer.from(utilitySource).toString("base64")}`
);

const roleConsumers = [
  "../pages/purchase/managerAiConversation/index.vue",
  "../pages/supplier/residentAiConversation/index.vue",
  "../components/external-reconcile-task-panel/external-reconcile-task-panel.vue",
  "../pages/warehouse/aiConversation/index.vue",
  "../pages/quality/aiConversation/index.vue",
  "../pages/finance/aiConversation/index.vue",
  "../pages/generalManager/aiConversation/index.vue",
];

test("shared mobile document chain follows the web fixed order and labels", () => {
  const detail = {
    ledgerId: 501,
    purchaseRequestNo: "PR-001",
    purchaseOrderNo: "PO-001",
    outsourceOrderNo: "OUT-001",
    deliveryNo: "SHIP-001",
    inboundNo: "RCV-001",
    inspectionNo: "QC-001",
    returnNo: "RTN-001",
  };
  const rawNodes = [
    { type: "purchase_request", createdAt: "2026-03-01T08:00:00" },
    { type: "purchase_order", createdAt: "2026-03-02T08:00:00" },
    { type: "outsource_order", createdAt: "2026-03-03T08:00:00" },
    { type: "delivery", createdAt: "2026-03-04T08:00:00" },
    { type: "inbound", createdAt: "2026-03-05T08:00:00" },
    { type: "inspection", createdAt: "2026-03-06T08:00:00" },
    { type: "return", createdAt: "2026-03-07T08:00:00" },
  ];
  const context = {
    exceptionGroups: [
      {
        ledgerId: 501,
        items: [
          {
            id: 91,
            type: "supplier_refund",
            relatedDocNo: "EX-91",
            settlementImpactType: "deduction",
            settlementImpactStatus: "confirmed_to_reconcile",
            settlementAmount: 100,
            archiveStatus: "archived",
            archivedAt: "2026-03-08T08:00:00",
          },
          {
            id: 92,
            type: "quality_exception",
            settlementImpactType: "none",
            status: "closed",
            createdAt: "2026-03-09T08:00:00",
          },
        ],
      },
      {
        ledgerId: 999,
        items: [{ id: 999, type: "processor_refund" }],
      },
    ],
  };

  const exceptions = utility.reconcileDocumentChainExceptions(context, detail);
  const nodes = utility.buildReconcileDocumentChain(
    detail,
    rawNodes,
    exceptions,
    { formatMoney: (value) => `¥${Number(value).toFixed(2)}` },
  );

  assert.deepEqual(
    nodes.map((node) => node.label),
    [
      "采购申请",
      "采购下单",
      "委外任务",
      "供应商发货",
      "仓库入库",
      "品质检验",
      "退货处理",
      "品质异常处理",
      "品质异常处理",
    ],
  );
  assert.equal(nodes[0].timeLabel, "申请时间");
  assert.equal(nodes[6].tone, "deduction");
  assert.equal(nodes[7].status, "已归档");
  assert.equal(nodes[7].note, "本次对账扣款 ¥100.00");
  assert.equal(nodes[8].status, "已完成");
  assert.equal(nodes[8].note, "已确认，不影响本次对账金额");
  assert.equal(nodes.some((node) => node.value === "异常记录 999"), false);
});

test("role-scoped authoritative detail limits mobile nodes exactly like web", () => {
  const warehouseNodes = utility.buildReconcileDocumentChain(
    { inboundNo: "RCV-001", returnNo: "RTN-001" },
    [
      { type: "inbound", createdAt: "2026-03-05T08:00:00" },
      { type: "return", createdAt: "2026-03-07T08:00:00" },
    ],
  );
  assert.deepEqual(
    warehouseNodes.map((node) => node.label),
    ["仓库入库", "退货处理"],
  );
});

test("every reconciliation role consumes the shared web-aligned chain builder", () => {
  for (const relativePath of roleConsumers) {
    const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
    assert.match(
      source,
      /utils\/reconcileDocumentChain|buildReconcileDocumentChain/,
      `${relativePath} must use the shared document-chain contract`,
    );
  }

  for (const relativePath of [
    "../pages/warehouse/aiConversation/index.vue",
    "../pages/quality/aiConversation/index.vue",
    "../pages/finance/aiConversation/index.vue",
    "../pages/generalManager/aiConversation/index.vue",
  ]) {
    const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
    assert.match(source, /payload\.detail/);
    assert.match(source, /reconcileDocumentChainExceptions/);
    assert.match(source, /buildReconcileDocumentChain\(/);
    assert.match(source, /流转概览/);
    assert.match(source, /node\.note/);
  }
});

test("all role APIs use the formal statement-detail document-chain endpoint", () => {
  for (const relativePath of [
    "../api/purchase/managerAiConversation.js",
    "../api/supplier/residentAiConversation.js",
    "../api/processor/aiConversation.js",
    "../api/warehouse/aiConversation.js",
    "../api/quality/aiConversation.js",
    "../api/finance/aiConversation.js",
    "../api/generalManager/aiConversation.js",
  ]) {
    const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
    assert.match(
      source,
      /\/details\/\$\{encodeURIComponent\((?:String\()?detailId\)?\)\}\/document-chain/,
      `${relativePath} must call the formal document-chain endpoint`,
    );
  }
});
