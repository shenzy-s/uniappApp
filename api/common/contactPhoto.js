import { BASE_URL, STORAGE_KEY_TOKEN } from '../../constants/app'
import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res.data == null ? res : res.data
  throw new Error(res.msg || res.message || fallbackMessage)
}

function buildUrl(path) {
  return `${BASE_URL}${path}`
}

function authHeader() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token
    ? { Accept: 'application/json', Authorization: `Bearer ${token}` }
    : { Accept: 'application/json' }
}

function parsePayload(data) {
  if (typeof data !== 'string') return data || {}
  try {
    return JSON.parse(data)
  } catch (error) {
    return { msg: data }
  }
}

function uploadError(statusCode, payload, fallback) {
  const message = payload?.msg || payload?.message || payload?.detail || fallback
  const error = new Error(
    Number(statusCode) === 502 ? '业务系统暂时无法连接'
      : Number(statusCode) === 504 ? '业务系统请求超时'
        : message
  )
  error.statusCode = Number(statusCode) || 0
  return error
}

/** 手机端工程联络单拍照识别：ERP 后端转发到 MoldPilot，客户端不持有识别服务凭据。 */
export const contactPhotoApi = {
  uploadPhoto({ filePath, fileName = '', requestKey }) {
    const query = `request_key=${encodeURIComponent(requestKey)}&filename=${encodeURIComponent(fileName)}`
    return new Promise((resolve, reject) => {
      uni.uploadFile({
        url: buildUrl(`/contact/photo-intakes?${query}`),
        filePath,
        name: 'file',
        header: authHeader(),
        timeout: 180000,
        success: (res) => {
          const payload = parsePayload(res.data)
          if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300) {
            try {
              resolve(ensureSuccess(payload, '照片上传失败'))
            } catch (error) {
              reject(error)
            }
            return
          }
          reject(uploadError(res.statusCode, payload, `照片上传失败 (${res.statusCode || '-'})`))
        },
        fail: (error) => {
          const raw = String(error?.errMsg || '')
          // 域名未配置与网络故障必须能区分：前者改代码无用，只能去小程序后台加白名单。
          const message = /timeout|超时/i.test(raw)
            ? '照片上传超时，请检查网络后重试'
            : /url not in domain list/i.test(raw)
              ? '照片上传域名未加入小程序 uploadFile 合法域名，请联系管理员配置后再试'
              : (raw || '照片上传失败')
          reject(new Error(message))
        }
      })
    })
  },

  async getIntake(intakeId) {
    return ensureSuccess(
      await http.get(`/contact/photo-intakes/${encodeURIComponent(intakeId)}`),
      '读取识别结果失败'
    )
  },

  async confirmIntake(intakeId, { classificationId, idempotencyKey }) {
    return ensureSuccess(
      await http.post(
        `/contact/photo-intakes/${encodeURIComponent(intakeId)}/confirm?idempotency_key=${encodeURIComponent(idempotencyKey)}`,
        { classification_id: classificationId }
      ),
      '确认识别结果失败'
    )
  },

  async retryIntake(intakeId) {
    return ensureSuccess(
      await http.post(`/contact/photo-intakes/${encodeURIComponent(intakeId)}/retry`),
      '重试识别失败'
    )
  }
}
