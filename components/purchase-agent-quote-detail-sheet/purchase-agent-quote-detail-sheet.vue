<template>
  <view v-if="visible" class="quote-detail-layer">
    <view class="quote-detail-mask" @click="close"></view>
    <view class="quote-detail-sheet">
      <view class="quote-detail-head">
        <view class="quote-detail-heading">
          <text class="quote-detail-kicker">供应商报价明细</text>
          <text class="quote-detail-title">{{ candidate.supplierName || '供应商' }}</text>
        </view>
        <button class="quote-detail-close" aria-label="关闭" @click="close">
          <uni-icons type="closeempty" size="22" color="#64748b" />
        </button>
      </view>

      <scroll-view scroll-y class="quote-detail-body">
        <view class="quote-detail-summary">
          <view>
            <text>供应商</text>
            <text>{{ candidate.supplierName || '-' }}</text>
          </view>
          <view>
            <text>提交时间</text>
            <text>{{ formatDateTime(candidate.quotedAt) }}</text>
          </view>
          <view>
            <text>报价明细</text>
            <text>{{ detailLines.length }} 条</text>
          </view>
          <view>
            <text>总报价</text>
            <text>{{ candidate.priceLabel || '-' }}</text>
          </view>
          <view>
            <text>报价口径</text>
            <text>{{ candidate.taxLabel || '-' }}</text>
          </view>
          <view>
            <text>交期</text>
            <text>{{ formatDate(candidate.deliveryDate) }}</text>
          </view>
          <view class="wide">
            <text>备注</text>
            <text>{{ candidate.remark || '-' }}</text>
          </view>
        </view>

        <view class="quote-detail-lines">
          <view class="quote-detail-lines-head">
            <text>序号</text>
            <text>名称 / 规格</text>
            <text>数量</text>
            <text>供应商报价单价</text>
          </view>
          <view v-if="detailLines.length">
            <view v-for="(line, index) in detailLines" :key="`${candidate.key}:${line.requestDetailId || index}`" class="quote-detail-line">
              <text class="quote-detail-index">{{ index + 1 }}</text>
              <view class="quote-detail-material">
                <text>{{ line.materialName }}</text>
                <text>{{ line.specification }}</text>
                <view v-if="line.drawingLabel" class="quote-detail-drawing">
                  <text>{{ line.drawingLabel }}</text>
                  <button v-if="line.canPreview" @click.stop="previewDrawing(line)">预览图纸</button>
                  <button v-if="line.canDownload" @click.stop="downloadDrawing(line)">下载图纸</button>
                </view>
              </view>
              <text class="quote-detail-quantity">{{ line.quantity }}</text>
              <text class="quote-detail-unit-price">{{ line.unitPrice }}</text>
            </view>
          </view>
          <view v-else class="quote-detail-empty">当前供应商暂无逐项报价明细。</view>
        </view>
      </scroll-view>

      <view class="quote-detail-footer">
        <button class="quote-detail-secondary" @click="close">关闭</button>
        <button
          v-if="compareVisible"
          class="quote-detail-primary"
          :disabled="!compareEnabled"
          @click="compare"
        >
          <uni-icons type="paperplane" size="15" color="#fff" />
          <text>{{ compareLabel || '截单比价并下单' }}</text>
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
defineProps({
  visible: { type: Boolean, default: false },
  candidate: { type: Object, default: () => ({}) },
  detailLines: { type: Array, default: () => [] },
  compareVisible: { type: Boolean, default: false },
  compareEnabled: { type: Boolean, default: true },
  compareLabel: { type: String, default: '' }
})

const emit = defineEmits(['close', 'compare', 'preview-drawing', 'download-drawing'])

function close() {
  emit('close')
}

function compare() {
  emit('compare')
}

function previewDrawing(line = {}) {
  emit('preview-drawing', line)
}

function downloadDrawing(line = {}) {
  emit('download-drawing', line)
}

function formatDate(value) {
  const text = String(value || '').trim()
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 19).replace(/-/g, '/')
}

function formatDateTime(value) {
  return formatDate(value)
}
</script>

<style scoped>
.quote-detail-layer{position:fixed;inset:0;z-index:10040;display:flex;align-items:flex-end}.quote-detail-mask{position:absolute;inset:0;background:rgba(15,23,42,.42)}.quote-detail-sheet{position:relative;z-index:1;width:100%;height:94vh;max-height:94vh;border-radius:24rpx 24rpx 0 0;background:#f8fafc;overflow:hidden;display:flex;flex-direction:column}.quote-detail-head{flex:none;padding:22rpx 24rpx 16rpx;border-bottom:1rpx solid #e2e8f0;background:#fff;display:flex;align-items:flex-start;gap:16rpx}.quote-detail-heading{flex:1;min-width:0;display:grid;gap:5rpx}.quote-detail-kicker{color:#15803d;font-size:20rpx;font-weight:800}.quote-detail-title{color:#0f172a;font-size:30rpx;font-weight:900;overflow-wrap:anywhere;word-break:break-all}.quote-detail-close{flex:none;width:52rpx;height:52rpx;margin:0;padding:0;border:0;background:transparent;display:flex;align-items:center;justify-content:center}.quote-detail-body{flex:1;min-height:0;height:0;padding:16rpx 18rpx 22rpx;box-sizing:border-box}.quote-detail-summary{display:flex;flex-wrap:wrap;gap:8rpx;margin-bottom:14rpx}.quote-detail-summary>view{flex:1 1 210rpx;min-width:0;padding:10rpx 12rpx;border:1rpx solid #dbe4ef;border-radius:9rpx;background:#fff;display:flex;flex-direction:column;gap:3rpx}.quote-detail-summary>view.wide{flex-basis:100%}.quote-detail-summary text{display:block;overflow-wrap:anywhere}.quote-detail-summary text:first-child{color:#64748b;font-size:20rpx}.quote-detail-summary text:last-child{color:#0f172a;font-size:23rpx;font-weight:800}.quote-detail-lines{overflow:hidden;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff}.quote-detail-lines-head,.quote-detail-line{display:grid;grid-template-columns:56rpx minmax(0,1fr) 90rpx 140rpx;gap:8rpx;align-items:center;padding:10rpx 12rpx}.quote-detail-lines-head{background:#f1f5f9;color:#64748b;font-size:20rpx}.quote-detail-line{border-top:1rpx solid #e2e8f0;color:#334155;font-size:21rpx}.quote-detail-index,.quote-detail-quantity,.quote-detail-unit-price{text-align:center}.quote-detail-material{min-width:0;display:grid;gap:3rpx}.quote-detail-material>text:first-child{color:#0f172a;font-weight:800}.quote-detail-material>text:nth-child(2){color:#64748b}.quote-detail-drawing{display:flex;flex-wrap:wrap;align-items:center;gap:5rpx}.quote-detail-drawing>text{color:#15803d;font-size:19rpx}.quote-detail-drawing button{height:42rpx;margin:0;padding:0 8rpx;border:1rpx solid #bfdbfe;border-radius:6rpx;background:#eff6ff;color:#1d4ed8;font-size:18rpx;line-height:40rpx}.quote-detail-drawing button::after{border:0}.quote-detail-unit-price{color:#1d4ed8;font-weight:800}.quote-detail-empty{padding:28rpx 16rpx;color:#64748b;font-size:22rpx;text-align:center}.quote-detail-footer{flex:none;display:flex;gap:10rpx;padding:12rpx 18rpx calc(12rpx + env(safe-area-inset-bottom));border-top:1rpx solid #e2e8f0;background:#fff}.quote-detail-footer button{height:66rpx;margin:0;border-radius:9rpx;font-size:22rpx;font-weight:800}.quote-detail-secondary{flex:0 0 150rpx;border:1rpx solid #cbd5e1;background:#fff;color:#334155}.quote-detail-primary{flex:1;border:1rpx solid #166534;background:#166534;color:#fff;display:flex;align-items:center;justify-content:center;gap:5rpx}.quote-detail-primary:disabled{opacity:.5}.quote-detail-primary::after,.quote-detail-secondary::after{border:0}
</style>
