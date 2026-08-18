import { BASE_URL,API_CODE_SUCCESS } from '../constants/app'
import { appVersionApi } from '../api/common/appVersion'
import { showPlatformNotice } from './platformNotice'

let hasCheckedUpdate = false
let isCheckingUpdate = false

function normalizePlatform(platform) {
  const value = String(platform || '').toLowerCase()
  if (value === 'android' || value === 'ios') {
    return value
  }
  return ''
}

function buildUpdateContent(updateInfo) {
  const lines = []
  if (updateInfo.versionName) {
    lines.push(`发现新版本：${updateInfo.versionName}`)
  } else {
    lines.push('发现新版本')
  }
  if (updateInfo.releaseNotes) {
    lines.push('', updateInfo.releaseNotes)
  }
  return lines.join('\n')
}

function getRuntimeAppInfo() {
  const systemInfo = typeof uni.getSystemInfoSync === 'function' ? uni.getSystemInfoSync() : {}
  const baseInfo = typeof uni.getAppBaseInfo === 'function' ? uni.getAppBaseInfo() : {}

  return {
    appCode: baseInfo.appId || systemInfo.appId || '',
    platform: normalizePlatform(systemInfo.platform),
    currentVersionName: baseInfo.appVersion || systemInfo.appVersion || '',
    currentVersionCode: Number(baseInfo.appVersionCode || systemInfo.appVersionCode || 0),
  }
}

function showUpdateError(message, error) {
  console.error('[app-update]', message, error || '')
  showPlatformNotice(message, { icon: 'none', duration: 2500 })
}

function openIosInstallUrl(installUrl) {
  if (typeof plus === 'undefined' || !installUrl) {
    showUpdateError('安装地址无效')
    return
  }
  plus.runtime.openURL(installUrl, (error) => {
    showUpdateError('打开安装地址失败', error)
  })
}

function installAndroidPackage(filePath) {
  if (typeof plus === 'undefined' || !filePath) {
    showUpdateError('安装包路径无效')
    return
  }
  plus.runtime.install(
    filePath,
    {},
    () => {
      uni.showModal({
        title: '更新完成',
        content: '新版本已安装完成，请重新打开应用开始使用。',
        showCancel: false,
      })
    },
    (error) => {
      showUpdateError('安装更新失败', error)
    }
  )
}

function downloadAndInstallAndroidPackage(downloadUrl) {
  if (typeof plus === 'undefined' || !downloadUrl) {
    showUpdateError('下载地址无效')
    return
  }

// http://192.168.3.178:9099
// http://192.168.3.178:9099/dev-api/app/android/__UNI__502F1B1__20260426095437.apk
  var appUrl = BASE_URL + downloadUrl
  console.log('[appUrl] download AndroidPackage', appUrl)
  
  const waiting = plus.nativeUI.showWaiting('正在下载更新包...')
  const task = plus.downloader.createDownload(
    appUrl,
    { filename: '_doc/update/' },
    (download, status) => {
      waiting.close()
      if (status === 200) {
        installAndroidPackage(download.filename)
        return
      }
      showUpdateError(`下载更新失败(${status})`)
    }
  )

  task.addEventListener('statechanged', (download) => {
    if (download.totalSize > 0) {
      const percent = Math.floor((download.downloadedSize / download.totalSize) * 100)
      waiting.setTitle(`正在下载更新包...${percent}%`)
    }
  })

  task.start()
}

function triggerAppUpdate(updateInfo, platform) {
  if (platform === 'android') {
    downloadAndInstallAndroidPackage(updateInfo.downloadUrl)
    return
  }

  if (platform === 'ios') {
    openIosInstallUrl(updateInfo.installUrl)
  }
}

function promptAppUpdate(updateInfo, platform) {
  uni.showModal({
    title: '发现新版本',
    content: buildUpdateContent(updateInfo),
    confirmText: platform === 'ios' ? '立即安装' : '下载更新',
    cancelText: '稍后',
    success: (res) => {
      if (res.confirm) {
        triggerAppUpdate(updateInfo, platform)
      }
    },
  })
}

export async function checkForAppUpdateOnLaunch() {
  if (hasCheckedUpdate || isCheckingUpdate) {
    return
  }

  const appInfo = getRuntimeAppInfo()
  if (!appInfo.appCode || !appInfo.platform || appInfo.currentVersionCode <= 0) {
    console.warn('[app-update] skip check because runtime app info is incomplete', appInfo)
    return
  }



  isCheckingUpdate = true
  try {
    const response = await appVersionApi.checkUpdate({
      appCode: appInfo.appCode,
      platform: appInfo.platform,
      currentVersionCode: appInfo.currentVersionCode,
      currentVersionName: appInfo.currentVersionName,
    })
	console.log('[app-update] skip check because runtime app info is incomplete', response)

    if (response?.code !== API_CODE_SUCCESS || response?.success !== true) {
      console.error('[app-update] check update failed', response)
      return
    }

    const updateInfo = response.data || {}
    hasCheckedUpdate = true

    if (updateInfo.hasUpdate === true) {
      promptAppUpdate(updateInfo, appInfo.platform)
    }
  } catch (error) {
    console.error('[app-update] check update request failed', error)
  } finally {
    isCheckingUpdate = false
  }
}
