import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/purchase/aiConversation/index.vue', import.meta.url), 'utf8')

test('mobile quote approval displays the ERP block reason like Web', () => {
  assert.match(page, /priceApprovalIsSubmissionMode \? '正式报价送审'/)
  assert.match(page, /priceApprovalIsSubmissionMode \? priceApprovalSubmissionGuidance/)
  assert.match(page, /const priceApprovalSubmissionGuidance = computed\(\(\) => \{/)
  assert.match(page, /firstText\(preview\.statusMessage, preview\.status_message\)/)
  assert.match(page, /if \(!priceApprovalPreviewCanSubmit\(preview\)\)/)
  assert.match(page, /firstText\(preview\.blockReason, preview\.block_reason\)/)
  assert.doesNotMatch(page, /报价价格需要提交审批后才能下单。/)
  assert.match(page, /\.approval-target text:last-child \{\s*color: #b45309;/)
})
