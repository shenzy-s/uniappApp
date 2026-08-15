import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/purchase/aiConversation/index.vue', import.meta.url), 'utf8')

test('异常摘要始终显示并由卡片外侧展开收起详情', () => {
  assert.match(page, /class="supplier-exception-card-head" @click="toggleSupplierExceptionTodo\(item\)"/)
  assert.match(page, /v-if="supplierExceptionCardExpanded\(item\)" class="supplier-exception-card-body"/)
  assert.doesNotMatch(page, /supplier-exception-detail-toolbar/)
})

test('采购异常确认按钮按 Web 端处理结果动态显示', () => {
  assert.match(page, /确认并提交审批/)
  assert.match(page, /decision === 'replacement' \? '确认并生成补货单' : '确认并归档'/)
  assert.match(page, /return firstText\(item\.subStatus, item\.sub_status\)\.includes\('补发'\) \? '核对并归档' : '生成退货单'/)
})

test('采购异常确认卡提供 Web 端关键编辑字段并提交草稿值', () => {
  assert.match(page, />处理方式<\/text>/)
  assert.match(page, />确认交期<\/text>/)
  assert.match(page, />报价口径<\/text>/)
  assert.match(page, />供应商可见说明<\/text>/)
  assert.match(page, />内部备注<\/text>/)
  assert.match(page, /buildSupplierExceptionConfirmPayload\(item, supplierExceptionDraft\.value\)/)
  assert.match(page, /buyerConfirmedDecision: decision/)
  assert.match(page, /buyerConfirmedDeliveryAt: deliveryDate/)
})

test('采购角色不显示异常 AI 按钮并统一协同类型', () => {
  assert.match(page, /const supplierExceptionCanUseAi = computed\(\(\) => !\['purchase_user', 'purchase_manager'\]\.includes\(roleKey\.value\)\)/)
  assert.match(page, /v-if="supplierExceptionCanUseAi" class="secondary"/)
  assert.match(page, /\{ label: '类型', value: supplierExceptionModeLabel\(item\) \}/)
  assert.match(page, /if \(mode === 'supplier_choice'\) return '供应商方案协商'/)
})
