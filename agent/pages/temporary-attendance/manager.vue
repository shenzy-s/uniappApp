<template>
  <view class="qr-page">
    <view class="qr-frame">
      <image v-if="imageDataUrl" class="qr-image" :src="imageDataUrl" mode="aspectFit" />
      <view v-else class="qr-placeholder">{{ loading ? '二维码生成中' : '二维码暂不可用' }}</view>
    </view>
    <view v-if="errorMessage" class="qr-error">{{ errorMessage }}</view>
    <view class="qr-actions">
      <button class="action-button download-button" :disabled="!imageDataUrl || working" @tap="downloadQr">下载</button>
      <button class="action-button refresh-button" :disabled="working" @tap="refreshQr">刷新</button>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getTemporaryAttendanceQr, refreshTemporaryAttendanceQr } from '../../api/temporaryAttendance'

const imageDataUrl = ref('')
const loading = ref(false)
const working = ref(false)
const errorMessage = ref('')

onShow(() => loadQr())

async function loadQr() {
  if (loading.value) return
  loading.value = true
  try {
    imageDataUrl.value = (await getTemporaryAttendanceQr('fused')).image_data_url || ''
    errorMessage.value = ''
  } catch (error) {
    errorMessage.value = error.message || '二维码生成失败，请检查后端配置和网络。'
    uni.showToast({ title: errorMessage.value, icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function refreshQr() {
  if (working.value) return
  working.value = true
  try {
    imageDataUrl.value = (await refreshTemporaryAttendanceQr('fused')).image_data_url || ''
    errorMessage.value = ''
    uni.showToast({ title: '二维码已更新', icon: 'success' })
  } catch (error) {
    errorMessage.value = error.message || '二维码更新失败，请检查后端配置和网络。'
    uni.showToast({ title: errorMessage.value, icon: 'none' })
  } finally {
    working.value = false
  }
}

function downloadQr() {
  if (!imageDataUrl.value || working.value) return
  const base64 = imageDataUrl.value.split(',')[1] || ''
  if (!base64 || typeof wx === 'undefined' || !wx.getFileSystemManager) {
    uni.showToast({ title: '当前环境暂不支持下载二维码', icon: 'none' })
    return
  }
  working.value = true
  const filePath = `${wx.env.USER_DATA_PATH}/temporary-attendance-qr.png`
  wx.getFileSystemManager().writeFile({
    filePath,
    data: base64,
    encoding: 'base64',
    success: () => uni.saveImageToPhotosAlbum({
      filePath,
      success: () => uni.showToast({ title: '二维码已保存', icon: 'success' }),
      fail: (error) => {
        if (/auth deny|authorize|permission/i.test(String(error.errMsg || ''))) {
          uni.showModal({
            title: '需要相册权限',
            content: '请在设置中允许保存图片到相册。',
            success: (result) => result.confirm && uni.openSetting()
          })
        } else {
          uni.showToast({ title: '保存失败，请重试', icon: 'none' })
        }
      },
      complete: () => { working.value = false }
    }),
    fail: () => {
      working.value = false
      uni.showToast({ title: '二维码保存失败', icon: 'none' })
    }
  })
}
</script>

<style scoped>
.qr-page { min-height: 100vh; box-sizing: border-box; padding: 48rpx 40rpx; background: #f5f6f7; display: flex; flex-direction: column; align-items: center; }
.qr-frame { width: min(78vw, 620rpx); aspect-ratio: 1; padding: 20rpx; box-sizing: border-box; background: #fff; border: 1rpx solid #e3e7ec; border-radius: 12rpx; display: flex; align-items: center; justify-content: center; }
.qr-image { width: 100%; height: 100%; }
.qr-placeholder { color: #7b8490; font-size: 28rpx; }
.qr-error { width: min(78vw, 620rpx); margin-top: 20rpx; color: #a53a32; font-size: 24rpx; line-height: 1.5; overflow-wrap: anywhere; }
.qr-actions { width: min(78vw, 620rpx); display: flex; gap: 20rpx; margin-top: 32rpx; }
.action-button { flex: 1; height: 84rpx; line-height: 84rpx; border-radius: 8rpx; font-size: 30rpx; }
.action-button::after { border: 0; }
.download-button { color: #fff; background: #26845f; }
.refresh-button { color: #fff; background: #377bb5; }
.action-button[disabled] { opacity: 0.55; }
</style>
