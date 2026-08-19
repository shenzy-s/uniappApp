import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from './helpers/entrust-source.mjs'

test('三个内部审批入口展示完整委外价格依据', () => {
  const detail = read('components/entrust/OutsourcePricingDetail.vue')
  for (const label of ['工单号', '加工商', '要求交期', '计价模式', '核算价', '采购报价', '加工商报价', '成交价', '直接接单区间']) assert.match(detail, new RegExp(label))
  assert.match(read('pages/workflow/todo/index.vue'), /OutsourcePricingDetail/)
  const manager = read('pages/purchase/managerAiConversation/index.vue')
  assert.match(manager, /OutsourcePricingDetail/)
  assert.ok(manager.indexOf('<OutsourcePricingDetail :data="outsourceApprovalPricing"') < manager.indexOf('class="approval-actions"'))
  const generalManager = read('pages/generalManager/aiConversation/index.vue')
  for (const field of ['schedulingReferenceAmount', 'buyerQuoteAmount', 'quoteTotalPrice', 'finalDealAmount']) assert.match(generalManager, new RegExp(field))
})
