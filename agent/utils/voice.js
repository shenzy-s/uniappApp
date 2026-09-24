// 语音识别依赖微信同声传译插件，需在真机上授权录音后使用。

const VOICE_PLUGIN_ENABLED = true

// #ifdef MP-WEIXIN
let siPlugin = null
let voicePluginError = ''
if (VOICE_PLUGIN_ENABLED) {
  try {
    siPlugin = requirePlugin('WechatSI')
  } catch (e) {
    siPlugin = null
    voicePluginError = e && e.message ? e.message : '微信同声传译插件未加载'
  }
}
// #endif

// 当前环境是否支持语音识别（仅微信小程序端且插件加载成功时为 true）
export function isVoiceSupported() {
  // #ifdef MP-WEIXIN
  return !!(siPlugin && siPlugin.getRecordRecognitionManager)
  // #endif
  // #ifndef MP-WEIXIN
  return false
  // #endif
}

export function getVoiceSupportMessage() {
  // #ifdef MP-WEIXIN
  if (siPlugin && siPlugin.getRecordRecognitionManager) return ''
  return voicePluginError || '微信同声传译插件未加载，请确认公众平台已添加插件并重新编译'
  // #endif
  // #ifndef MP-WEIXIN
  return '语音识别只支持微信小程序真机环境'
  // #endif
}

/**
 * 创建语音识别器
 * callbacks: { onStart, onResult(text, isFinal), onError(msg) }
 * onResult 在识别过程中持续回调中间结果（isFinal=false），结束时回调最终结果（isFinal=true）
 */
export function createVoiceRecognizer(callbacks = {}) {
  // #ifdef MP-WEIXIN
  if (!siPlugin || !siPlugin.getRecordRecognitionManager) return null
  const manager = siPlugin.getRecordRecognitionManager()
  let started = false
  let stopping = false
  manager.onStart = () => {
    started = true
    stopping = false
    if (callbacks.onStart) callbacks.onStart()
  }
  manager.onRecognize = (res) => {
    if (callbacks.onResult) callbacks.onResult((res && res.result) || '', false)
  }
  manager.onStop = (res) => {
    started = false
    stopping = false
    if (callbacks.onResult) callbacks.onResult((res && res.result) || '', true)
  }
  manager.onError = (res) => {
    started = false
    stopping = false
    console.error('[voice] WechatSI recognition error', res)
    if (callbacks.onError) callbacks.onError(formatVoiceError(res))
  }
  return {
    start(options = {}) {
      try {
        if (started || stopping) return
        // WechatSI uses a global manager; keep its official start contract.
        started = true
        manager.start(Object.assign({ lang: 'zh_CN' }, options))
      } catch (error) {
        started = false
        if (callbacks.onError) callbacks.onError(error.message || '无法开始录音')
      }
    },
    stop() {
      if (!started || stopping) return
      stopping = true
      try {
        manager.stop()
      } catch (error) {
        started = false
        stopping = false
        if (callbacks.onError) callbacks.onError(error.message || '无法结束录音')
      }
    },
    cancel() {
      if (!started && !stopping) return
      started = false
      stopping = true
      try {
        manager.stop()
      } catch (error) {
        stopping = false
        console.warn('[voice] failed to cancel recognition', error)
      }
    }
  }
  // #endif
  // #ifndef MP-WEIXIN
  return null
  // #endif
}

function formatVoiceError(error) {
  const message = error && (error.msg || error.errMsg || error.message)
  const code = error && (error.retcode || error.errCode || error.errno)
  const detail = message ? String(message) : '未知错误'
  return code === undefined || code === null || code === ''
    ? detail
    : detail + '（错误码：' + code + '）'
}
