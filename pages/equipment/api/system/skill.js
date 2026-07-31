import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) {
    throw new Error(fallbackMessage)
  }

  if (res.code == null || res.code === 200) {
    return res
  }

  throw new Error(res.msg || res.message || fallbackMessage)
}

export const skillApi = {
  async list(params) {
    return ensureSuccess(await http.get('/system/skill/list', params), '加载技能列表失败')
  }
}
