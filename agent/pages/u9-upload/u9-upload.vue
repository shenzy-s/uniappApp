<template>
  <view class="page">
    <view v-if="loading" class="state">正在安全登录 U9...</view>
    <view v-else-if="error" class="state">
      <view>{{ error }}</view>
      <button class="retry" @tap="openU9">重试</button>
    </view>
    <web-view v-else class="u9-webview" :src="u9Url"></web-view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { createBackendU9WarehouseReceiptLaunch } from '../../api/agentback'

// Production U9 proxy is served through the dedicated HTTPS upload entry.
const U9_WEB_BASE_URL = 'https://www.2007rlj.com:8720'

const u9Url = ref('')
const loading = ref(false)
const error = ref('')
const receiptIds = ref([])

onLoad((options) => {
  uni.setNavigationBarTitle({ title: 'U9 入库' })
  receiptIds.value = String(options && options.receiptIds || '')
    .split(',')
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0)
  void openU9()
})

async function openU9() {
  if (!receiptIds.value.length) {
    error.value = '未找到待上传的入库单'
    return
  }
  loading.value = true
  error.value = ''
  try {
    const result = await createBackendU9WarehouseReceiptLaunch(receiptIds.value)
    const launchPath = String(result && result.launch_path || '')
    if (!launchPath) throw new Error('U9 登录地址生成失败')
    u9Url.value = U9_WEB_BASE_URL + launchPath
  } catch (requestError) {
    error.value = requestError.message || 'U9 登录失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
</script>

<style>
.page { width: 100vw; height: 100vh; background: #fff; }
.u9-webview { width: 100%; height: 100%; }
.state { padding: 120rpx 48rpx; color: #4b535c; font-size: 28rpx; text-align: center; }
.retry { width: 220rpx; margin-top: 40rpx; background: #1f2329; color: #fff; font-size: 26rpx; }
</style>
