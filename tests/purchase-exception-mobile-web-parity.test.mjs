import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/purchase/aiConversation/index.vue', import.meta.url), 'utf8')
const runtimeApi = readFileSync(new URL('../pages/purchase/api/purchase/aiWorkbench.js', import.meta.url), 'utf8')

test('采购待办每十秒自动刷新', () => {
  assert.match(page, /const PURCHASE_WORKBENCH_REFRESH_INTERVAL = 10000/)
})

test('异常摘要始终显示并由卡片外侧展开收起详情', () => {
  assert.match(page, /class="supplier-exception-card-head" @click="toggleSupplierExceptionTodo\(item\)"/)
  assert.match(page, /v-if="supplierExceptionCardExpanded\(item\)" class="supplier-exception-card-body"/)
  assert.doesNotMatch(page, /supplier-exception-detail-toolbar/)
})

test('供应商异常卡片在窄屏内约束长单号和右侧操作区', () => {
  assert.match(page, /\.synced-todo-list\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/)
  assert.match(page, /\.synced-todo-card\s*\{[\s\S]*?max-width:\s*100%;[\s\S]*?min-width:\s*0;/)
  assert.match(page, /\.supplier-exception-card-title\s*\{[\s\S]*?flex:\s*1 1 0;[\s\S]*?overflow-wrap:\s*anywhere;/)
  assert.match(page, /\.supplier-exception-detail-grid text:last-child\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?overflow-wrap:\s*anywhere;/)
})

test('供应商异常展开区的详情、明细和表单不会撑出卡片', () => {
  assert.match(page, /\.supplier-exception-card\s*\{[\s\S]*?overflow:\s*hidden;/)
  assert.match(page, /\.supplier-exception-card-body > view,[\s\S]*?width:\s*100%;[\s\S]*?max-width:\s*100%;[\s\S]*?min-width:\s*0;/)
  assert.match(page, /\.supplier-exception-detail-section > text:last-child\s*\{[\s\S]*?box-sizing:\s*border-box;[\s\S]*?overflow-wrap:\s*anywhere;/)
  assert.match(page, /\.supplier-exception-line-list view text:first-child\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?overflow-wrap:\s*anywhere;/)
  assert.match(page, /\.supplier-exception-form > textarea,[\s\S]*?max-width:\s*100%;[\s\S]*?min-width:\s*0;/)
})

test('采购异常确认按钮按 Web 端处理结果动态显示', () => {
  assert.match(page, /确认并提交审批/)
  assert.match(page, /decision === 'replacement' \? '确认并生成补货单' : '确认并归档'/)
  assert.match(page, /return firstText\(item\.replacementDeliveryNo, item\.replacement_delivery_no\) \? '核对并归档' : '生成退货单'/)
})

test('换货补发尚未发货时与 Web 一致关闭归档入口', () => {
  assert.match(page, /function supplierExceptionReplacementAwaitingShipment\(item = \{\}\)/)
  assert.match(page, /decision === 'replacement' && collaborationMode !== 'deduction' && \([\s\S]*?subStatus\.includes\('仓库已退货'\)[\s\S]*?\) && !replacementDeliveryNo/)
  assert.match(page, /supplierExceptionActionKind\(supplierExceptionDetail\) === 'archive' && !supplierExceptionReplacementAwaitingShipment\(supplierExceptionDetail\)/)
  assert.match(page, /已确认补发，等待供应商发货；供应商发货并完成复检后，再进行归档。/)
})

test('换货流程同步 Web 的仓库退货与供应商补货双状态', () => {
  assert.match(page, /v-for="status in supplierExceptionStatusLabels\(item\)"/)
  assert.match(page, /function supplierExceptionStatusLabels\(item = \{\}\)/)
  assert.match(page, /return \['仓库已退货', replacementDeliveryNo \? '供应商已补货' : '待供应商补货'\]/)
  assert.match(page, /return \['待仓库退货', replacementDeliveryNo \? '供应商已补货' : '待供应商补货'\]/)
  assert.match(page, /if \(subStatus\.includes\('仓库已退货'\) && !replacementDeliveryNo\) return '待供应商补货'/)
})

test('执行阶段展示确认交期、已审批结果和供应商说明', () => {
  assert.match(page, /key: 'confirmedDeliveryAt', label: '确认交期'/)
  assert.match(page, /class="supplier-exception-approved-result"/)
  assert.match(page, />已审批结果<\/text>/)
  assert.match(page, />供应商说明<\/text>/)
  assert.match(page, /订单数量 \$\{orderQuantity\} · 涉及数量 \$\{affectedQuantity\} · 单位 \$\{unit\}/)
})

test('采购异常确认卡支持处理方式与金额协商选择', () => {
  assert.match(page, /<text><text class="supplier-exception-required">\*<\/text>处理方式<\/text>/)
  assert.match(page, /:range="supplierExceptionDecisionOptions\(supplierExceptionDetail\)"/)
  assert.match(page, /是否金额协商/)
  assert.match(page, /supplierExceptionDraft\.decision === 'refund_return'/)
  assert.match(page, /supplierExceptionDeliveryDateLabel\(supplierExceptionDetail\)/)
  assert.match(page, /确认退货日期/)
  assert.match(page, /仅办理退货，不走金额审批/)
  assert.match(page, /无赔偿\/补差金额/)
  assert.match(page, /class="supplier-exception-required">\*<\/text>币种/)
  assert.match(page, /赔偿\/补差金额/)
  assert.match(page, /supplierExceptionDraft\.decision === 'refund_return' \? '退货数量' : '处理数量'/)
  assert.match(page, /v-if="supplierExceptionDraftHasFinancialAdjustment && supplierExceptionDraftShowsQuoteBasis"/)
  assert.match(page, /const supplierExceptionDraftShowsQuoteBasis = computed\(\(\) => supplierExceptionDraft\.value\.decision === 'supplement_price'\)/)
  assert.match(page, /if \(decision === 'supplement_price'\) \{[\s\S]*?payload\.buyerConfirmedTaxIncluded/)
  assert.match(page, />供应商可见说明<\/text>/)
  assert.match(page, />内部备注<\/text>/)
  assert.match(page, /buildSupplierExceptionConfirmPayload\(item, supplierExceptionDraft\.value\)/)
  assert.match(page, /buyerConfirmedDecision: decision/)
  assert.match(page, /buyerConfirmedDeliveryAt: deliveryDate/)
})

test('退货不协商金额时不提交金额字段', () => {
  assert.match(page, /const hasMoney = \['line_amount', 'total_amount'\]\.includes\(settlementMode\) && supplierExceptionAmountNegotiationEnabled\(item, decision\)/)
  assert.match(page, /if \(supplierExceptionDraftHasFinancialAdjustment\.value && settlementMode === 'total_amount'/)
  assert.match(page, /function setSupplierExceptionAmountNegotiation\(enabled\)/)
})

test('采购异常审批中卡片在底部显示审批人', () => {
  assert.match(page, /if \(status === 'waiting_internal_approval'\) \{[\s\S]*?审批中，审批人：\$\{approverName\}/)
  assert.match(page, /'assigneeName',[\s\S]*?'deductionApproverName'/)
})

test('采购异常确认金额方案在底部显示审批人配置', () => {
  assert.match(page, /supplierExceptionActionKind\(supplierExceptionDetail\) === 'confirm' && supplierExceptionDraftHasFinancialAdjustment/)
  assert.match(page, /审批人：采购主管 · \{\{ supplierExceptionDeductionApproverName\(supplierExceptionDetail\) \}\}/)
  assert.match(page, /function supplierExceptionDeductionApproverName[\s\S]*?'deductionApproverName',[\s\S]*?\|\| '未配置'/)
})

test('确认方案说明和备注使用撑满卡片的紧凑输入框', () => {
  assert.match(page, /\.supplier-exception-form-row\.textarea-row\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/)
  assert.match(page, /\.supplier-exception-form > textarea,[\s\S]*?width:\s*100%;[\s\S]*?height:\s*112rpx;[\s\S]*?max-height:\s*112rpx;/)
  assert.match(page, />供应商可见说明<\/text>/)
  assert.match(page, />内部备注<\/text>/)
})

test('异常提交使用窄屏安全宽度确认弹窗并在失败时输出完整错误', () => {
  assert.match(page, /<uni-popup ref="supplierExceptionConfirmPopup" type="center" :is-mask-click="false" @change="handleSupplierExceptionConfirmChange">/)
  assert.match(page, /\.supplier-exception-confirm-dialog\s*\{[\s\S]*?width:\s*calc\(100vw - 48rpx\);[\s\S]*?max-width:\s*640rpx;[\s\S]*?min-width:\s*0;/)
  assert.match(page, /\.supplier-exception-confirm-actions\s*\{[\s\S]*?gap:\s*16rpx;[\s\S]*?padding:\s*18rpx 20rpx 20rpx;/)
  assert.match(page, /\.supplier-exception-confirm-actions button\s*\{[\s\S]*?display:\s*flex;[\s\S]*?align-items:\s*center;[\s\S]*?justify-content:\s*center;[\s\S]*?text-align:\s*center;/)
  assert.match(page, /\.supplier-exception-confirm-actions \.confirm\s*\{[\s\S]*?background:\s*#3f766b;[\s\S]*?color:\s*#fff;/)
  assert.match(page, /function settleSupplierExceptionConfirmation\(confirmed\)/)
  assert.match(page, /console\.error\('\[purchase-ai\]\[supplier-exception\] 异常处理提交失败'/)
  assert.match(page, /response:\s*error\?\.response \|\| error\?\.data \|\| null/)
})

test('采购页面运行时 API 提供异常确认和归档操作', () => {
  assert.match(runtimeApi, /async confirmProductionExceptionNegotiation\(payload = \{\}\)/)
  assert.match(runtimeApi, /production-exception-negotiation\/buyer-confirm/)
  assert.match(runtimeApi, /async archiveProductionExceptionNegotiation\(payload = \{\}\)/)
  assert.match(runtimeApi, /production-exception-negotiation\/archive/)
  assert.match(runtimeApi, /'Idempotency-Key': payload\.idempotencyKey/)
})

test('采购角色不显示异常 AI 按钮并统一协同类型', () => {
  assert.match(page, /const supplierExceptionCanUseAi = computed\(\(\) => !\['purchase_user', 'purchase_manager'\]\.includes\(roleKey\.value\)\)/)
  assert.match(page, /v-if="supplierExceptionCanUseAi" class="secondary"/)
  assert.match(page, /\{ label: '类型', value: supplierExceptionModeLabel\(item\) \}/)
  assert.match(page, /if \(mode === 'supplier_choice'\) return '供应商方案协商'/)
})
