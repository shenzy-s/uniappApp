import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res.data == null ? res : res.data
  throw new Error(res.msg || res.message || fallbackMessage)
}

/** 工程联络单：字典与提交都走 ERP 代理，字段与校验全部由 MoldPilot 同一份实现决定。 */
export const contactSheetApi = {
  async options() {
    return ensureSuccess(await http.get('/contact/sheet/options'), '读取联络单字段失败')
  },

  /**
   * 填完模具号回填「客户」：与 Web 端 customer-by-mold 同一份匹配实现。
   * 权限过滤、歧义判定都在后端，这里只负责把唯一结果带回来。
   */
  async customerByMold(moldNumber) {
    const value = String(moldNumber || '').trim()
    if (!value) return { lookup_mold_number: '', customer_name: '', ambiguous: false }
    return ensureSuccess(
      await http.get(`/contact/sheet/customer-by-mold?mold_number=${encodeURIComponent(value)}`),
      '匹配模号客户失败'
    )
  },

  async submit(payload) {
    return ensureSuccess(await http.post('/contact/sheet/submit', payload), '提交工程联络单失败')
  }
}
