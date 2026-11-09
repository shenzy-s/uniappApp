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

  async submit(payload) {
    return ensureSuccess(await http.post('/contact/sheet/submit', payload), '提交工程联络单失败')
  }
}
