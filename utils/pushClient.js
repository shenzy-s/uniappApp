import { STORAGE_KEY_USER_INFO } from '../constants/app'

const DEFAULT_RETRY_TIMES = 6
const DEFAULT_RETRY_DELAY = 800
const PUSH_BINDING_SIGNATURE_KEY = 'push_client_binding_signature'
const PUSH_FUNCTION_NAMES = ['pushMessage', 'pushMsg']

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function waitPlusReady() {
  return new Promise((resolve) => {
    if (typeof plus !== 'undefined') {
      resolve()
      return
    }

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('plusready', () => resolve(), false)
      setTimeout(resolve, 1500)
      return
    }

    resolve()
  })
}

function pickCid(info = {}) {
  return info.cid || info.clientid || info.clientId || ''
}

function pickUniPushCid(info = {}) {
  return info.cid || ''
}

function text(value) {
  return value === undefined || value === null ? '' : String(value).trim()
}

function uniqueList(values = []) {
  return Array.from(new Set(values.map(text).filter(Boolean)))
}

function canUseUniMethod(method) {
  try {
    return typeof uni !== 'undefined'
      && typeof uni[method] === 'function'
      && (typeof uni.canIUse !== 'function' || uni.canIUse(method))
  } catch (error) {
    return false
  }
}

function getDeviceInfo() {
  try {
    return canUseUniMethod('getDeviceInfo') ? (uni.getDeviceInfo() || {}) : {}
  } catch (error) {
    return {}
  }
}

function getStoredUserInfo() {
  try {
    return uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}
  } catch (error) {
    return {}
  }
}

function pickUserKeys(userInfo = {}) {
  return uniqueList([
    userInfo.userId,
    userInfo.user_id,
    userInfo.id,
    userInfo.uid,
    userInfo.userName,
    userInfo.username
  ])
}

function pickDisplayName(userInfo = {}) {
  return text(userInfo.nickName || userInfo.nick_name || userInfo.userName || userInfo.username || userInfo.name)
}

function getAppId() {
  const normalizeAppId = (value) => {
    const appid = text(value)
    return /^__UNI__/i.test(appid) ? appid : ''
  }

  try {
    if (typeof plus !== 'undefined' && plus.runtime && plus.runtime.appid) {
      const appid = normalizeAppId(plus.runtime.appid)
      if (appid) return appid
    }
  } catch (error) {}

  try {
    const baseInfo = canUseUniMethod('getAppBaseInfo') ? uni.getAppBaseInfo() : {}
    return normalizeAppId(baseInfo.appId || baseInfo.appid)
  } catch (error) {
    return ''
  }
}

function getDeviceId() {
  const deviceInfo = getDeviceInfo()
  return text(deviceInfo.deviceId || deviceInfo.deviceID || deviceInfo.device_id)
}

function normalizePushPlatform(value) {
  const platform = text(value).toLowerCase()
  if (!platform) return ''
  if (platform.includes('ios')) return 'app-ios'
  if (platform.includes('android') || platform.includes('harmony') || platform.includes('openharmony') || platform.includes('hmos')) {
    return 'app-android'
  }
  return ''
}

function getPushPlatform() {
  const deviceInfo = getDeviceInfo()
  const platform = normalizePushPlatform([
    deviceInfo['os' + 'Name'],
    deviceInfo['plat' + 'form'],
    deviceInfo.system,
    deviceInfo['os' + 'Version'],
    deviceInfo['device' + 'Brand'],
    deviceInfo['device' + 'Model']
  ].filter(Boolean).join(' '))
  if (platform) return platform

  try {
    if (typeof plus !== 'undefined' && plus.os && plus.os.name) {
      const osName = normalizePushPlatform(plus.os.name)
      if (osName) return osName
    }
  } catch (error) {}

  return ''
}

function canCallCloudFunction() {
  return typeof uniCloud !== 'undefined' && typeof uniCloud.callFunction === 'function'
}

async function callPushFunction(data) {
  if (!canCallCloudFunction()) {
    return { errCode: 'UNI_CLOUD_UNAVAILABLE', errMsg: 'uniCloud is unavailable' }
  }

  let lastError = null
  for (const name of PUSH_FUNCTION_NAMES) {
    try {
      const response = await uniCloud.callFunction({ name, data })
      const result = response?.result || response
      if (result && !['FUNCTION_NOT_FOUND', 'INVALID_ACTION'].includes(result.errCode)) return result
    } catch (error) {
      lastError = error
    }
  }

  throw lastError || new Error('push cloud function unavailable')
}

function requestAndroidNotificationPermission() {
  try {
    if (typeof plus === 'undefined' || !plus.android) return
    const Build = plus.android.importClass('android.os.Build')
    if (!Build || Number(Build.VERSION.SDK_INT) < 33) return
    const permission = 'android.permission.POST_NOTIFICATIONS'
    const main = plus.android.runtimeMainActivity()
    const PackageManager = plus.android.importClass('android.content.pm.PackageManager')
    const granted = main.checkSelfPermission(permission) === PackageManager.PERMISSION_GRANTED
    if (!granted) {
      main.requestPermissions([permission], 10086)
    }
  } catch (error) {
    console.warn('request notification permission failed', error)
  }
}

function getPlusPushCid() {
  try {
    if (typeof plus === 'undefined' || !plus.push || typeof plus.push.getClientInfo !== 'function') {
      return ''
    }
    return pickCid(plus.push.getClientInfo() || {})
  } catch (error) {
    return ''
  }
}

function getUniPushClientIdOnce() {
  return new Promise((resolve) => {
    if (typeof uni.getPushClientId !== 'function') {
      resolve('')
      return
    }

    uni.getPushClientId({
      success: (res = {}) => resolve(pickUniPushCid(res)),
      fail: () => resolve('')
    })
  })
}

export async function getPushClientId(options = {}) {
  const retryTimes = Number(options.retryTimes || DEFAULT_RETRY_TIMES)
  const retryDelay = Number(options.retryDelay || DEFAULT_RETRY_DELAY)
  const allowPlusFallback = options.allowPlusFallback === true

  await waitPlusReady()
  requestAndroidNotificationPermission()

  for (let index = 0; index < retryTimes; index += 1) {
    const cid = await getUniPushClientIdOnce()
    if (cid) return cid
    if (index < retryTimes - 1) {
      await sleep(retryDelay)
    }
  }

  return allowPlusFallback ? getPlusPushCid() : ''
}

export async function syncPushClientId(options = {}) {
  const userInfo = options.userInfo || getStoredUserInfo()
  const userKeys = pickUserKeys(userInfo)
  if (!userKeys.length) return { bound: false, skipped: true, reason: 'missing_user' }

  const cid = await getPushClientId({ ...options, allowPlusFallback: false })
  if (!cid) return { bound: false, skipped: true, reason: 'missing_cid' }

  const appid = getAppId()
  const platform = getPushPlatform()
  const signature = [appid, platform, cid, ...userKeys].join('|')
  if (options.force !== true && uni.getStorageSync(PUSH_BINDING_SIGNATURE_KEY) === signature) {
    return { bound: true, cached: true, cid }
  }

  const result = await callPushFunction({
    action: 'bind',
    appid,
    platform,
    cid,
    push_clientid: cid,
    device_id: getDeviceId(),
    user_id: userKeys[0],
    user_keys: userKeys,
    user_name: pickDisplayName(userInfo)
  })

  if (result?.errCode === 0) {
    uni.setStorageSync(PUSH_BINDING_SIGNATURE_KEY, signature)
  }

  return { ...result, cid }
}

export async function unbindPushClientId(options = {}) {
  const userInfo = options.userInfo || getStoredUserInfo()
  const userKeys = pickUserKeys(userInfo)
  const cid = await getPushClientId({ ...options, allowPlusFallback: false })
  uni.removeStorageSync(PUSH_BINDING_SIGNATURE_KEY)

  if (!cid || !userKeys.length) {
    return { unbound: false, skipped: true }
  }

  return callPushFunction({
    action: 'unbind',
    appid: getAppId(),
    platform: getPushPlatform(),
    cid,
    push_clientid: cid,
    user_id: userKeys[0],
    user_keys: userKeys
  })
}
