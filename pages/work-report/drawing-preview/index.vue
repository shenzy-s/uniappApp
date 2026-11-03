<template>
  <web-view :src="webUrl" />
</template>

<script>
// 图纸预览 web-view：内嵌 ERP Web 的独立 dxf 预览页（/part-drawing-dxf）。
// 通过 URL 传递模具号/零件号/token，H5 页落地 token 后自行请求原始 DXF 渲染。
import { ERP_WEB_URL, STORAGE_KEY_TOKEN } from '../../../constants/app'

export default {
  data() {
    return {
      webUrl: ''
    }
  },
  onLoad(query = {}) {
    const moldCode = String(query.mold_code || query.moldCode || '').trim()
    const partCode = String(query.part_code || query.partCode || '').trim()
    const token = String(uni.getStorageSync(STORAGE_KEY_TOKEN) || '').trim()
    if (!moldCode || !partCode) {
      uni.showToast({ title: '缺少图纸定位参数', icon: 'none' })
      setTimeout(() => uni.navigateBack(), 1200)
      return
    }
    const params = new URLSearchParams({ mold_code: moldCode, part_code: partCode })
    if (token) params.set('token', token)
    this.webUrl = `${String(ERP_WEB_URL || '').replace(/\/$/, '')}/part-drawing-dxf?${params.toString()}`
  }
}
</script>
