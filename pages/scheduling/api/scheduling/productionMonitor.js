import { API_CODE_SUCCESS } from '../../constants/app'
import { schedulingHttp } from '../request'

function success(response = {}) {
  const hasEnvelope = response && typeof response === 'object' && (
    Object.prototype.hasOwnProperty.call(response, 'code')
    || Object.prototype.hasOwnProperty.call(response, 'data')
  )
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    msg: response?.msg || response?.message || '操作成功',
    data: hasEnvelope ? (response.data || {}) : (response || {}),
  }
}

export const productionMonitorApi = {
  async data() {
    try {
      return success(await schedulingHttp.get('/scheduling/api/monitor/data/'))
    } catch (error) {
      console.error('加载运营看板失败', error)
      return { code: -1, msg: error?.message || '加载运营看板失败', data: {} }
    }
  },
}
