import { http } from '../request'

export const appVersionApi = {
  checkUpdate(params) {
    return http.get('/app/version/check', params)
  }
}
