import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res.data == null ? res : res.data
  throw new Error(res.msg || res.message || fallbackMessage)
}

/** 工程联络单审批：列表/详情/决策意图/人工动作确认，协议与 Web 完全一致。 */
export const contactApprovalApi = {
  async list() {
    return ensureSuccess(await http.get('/contact/approvals'), '读取待审批失败')
  },

  async detail(instanceId) {
    return ensureSuccess(
      await http.get(`/contact/approvals/${encodeURIComponent(instanceId)}`),
      '读取审批详情失败'
    )
  },

  async decisionIntent(payload) {
    return ensureSuccess(
      await http.post('/contact/approvals/decision-intent', payload),
      '提交审批意见失败'
    )
  },

  async confirm(intentId, challenge) {
    return ensureSuccess(
      await http.post(
        `/contact/approvals/human-actions/${encodeURIComponent(intentId)}/confirm`,
        { challenge }
      ),
      '确认审批失败'
    )
  }
}
