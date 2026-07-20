import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('委外 AI 对话支持选择审批人并提交下单审批', () => {
  const page = read('pages/purchase/outsourceAiConversation/index.vue')
  const api = read('api/purchase/outsourceAiConversation.js')

  assert.match(page, /isAwardInteraction\(message\.interaction\)/)
  assert.match(page, /action_type\) === 'outsource\.award\.confirm'/)
  assert.match(page, /entrustInquiryApi\.launchConfig\('outsource_order_approval'\)/)
  assert.match(page, /awardCandidateUsers/)
  assert.match(page, /approverOverrides/)
  assert.match(page, /outsourceAiConversationApi\.confirmOutsourceAward\(id,/)
  assert.match(page, />审批通过后通知加工商接单</)
  assert.match(api, /confirmOutsourceAward\(sessionId, payload = \{\}\)/)
  assert.match(api, /\/api\/sessions\/\$\{encodeURIComponent\(sessionId\)\}\/outsource\/award\/confirm/)
})

test('委外下单审批不误走排产交互接口', () => {
  const page = read('pages/purchase/outsourceAiConversation/index.vue')
  const awardHandler = page.slice(page.indexOf('async function submitAwardApproval'), page.indexOf('function riskClass'))

  assert.match(awardHandler, /confirmOutsourceAward/)
  assert.doesNotMatch(awardHandler, /submitSchedulingAction/)
  assert.match(awardHandler, /nodeCode:/)
  assert.match(awardHandler, /userIds:/)
  assert.match(awardHandler, /roleIds: \[\]/)
})
