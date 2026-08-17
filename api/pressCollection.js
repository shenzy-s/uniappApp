import {
  PRESS_COLLECTION_ALARM_API_URL,
  PRESS_COLLECTION_REPORT_API_URL
} from '../constants/app'

const REQUEST_TIMEOUT = 10000

function request({ url, method = 'GET', data = null }) {
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method,
      data,
      header: {
        'content-type': 'application/json'
      },
      timeout: REQUEST_TIMEOUT,
      success: (res) => resolve(res),
      fail: (err) => reject(err)
    })
  })
}

export function submitPressReport(data) {
  return request({
    url: PRESS_COLLECTION_REPORT_API_URL,
    method: 'POST',
    data
  })
}

export function getActivePressAlarm(deviceNo) {
  return request({
    url: `${PRESS_COLLECTION_ALARM_API_URL}/active?deviceNo=${encodeURIComponent(deviceNo)}`,
    method: 'GET'
  })
}

export function submitPressAlarm(data) {
  return request({
    url: PRESS_COLLECTION_ALARM_API_URL,
    method: 'POST',
    data
  })
}
