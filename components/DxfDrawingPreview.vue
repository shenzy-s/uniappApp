<!--
  H5 专用：DXF 图纸渲染预览。
  ERP 图纸预览接口对 CAD 图纸返回 DXF 文本（application/dxf），浏览器无法直接显示，
  本组件用 dxf-viewer（three.js）在页面内渲染，与 Web 端 ERP 的 DxfPreview 一致。
  仅通过 #ifdef H5 引入，小程序 / App 构建不会编译本组件。
-->
<template>
  <view v-if="visible" class="dxf-overlay">
    <view class="dxf-panel">
      <view class="dxf-panel-head">
        <text class="dxf-panel-title">{{ title }}</text>
        <view class="dxf-panel-actions">
          <button v-if="canFit" class="dxf-action-btn" @click="fitView">适应窗口</button>
          <button class="dxf-action-btn" @click="handleClose">关闭</button>
        </view>
      </view>
      <view class="dxf-panel-body">
        <view v-show="!errorMsg" ref="containerRef" class="dxf-panel-canvas" />
        <view v-if="loading" class="dxf-panel-status">{{ progressText }}</view>
        <view v-if="errorMsg" class="dxf-panel-error">{{ errorMsg }}</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { DxfViewer } from 'dxf-viewer'
import * as THREE from 'three'

const props = defineProps({
  visible: { type: Boolean, default: false },
  url: { type: String, default: '' },
  fileName: { type: String, default: '' }
})
const emit = defineEmits(['update:visible'])

// dxf-viewer 按顺序查找字形：拉丁 → CAD 符号 → 简体中文（与 Web 端 ERP 一致）
const PREVIEW_FONTS = [
  staticFontUrl('noto-sans-latin-400-normal.woff'),
  staticFontUrl('seguisym.ttf'),
  staticFontUrl('noto-sans-sc-chinese-simplified-400-normal.woff')
]

function staticFontUrl(name) {
  const base = import.meta.env.BASE_URL || '/'
  return new URL(`static/fonts/${name}`, new URL(base, window.location.origin)).href
}

const title = computed(() => `图纸预览 — ${props.fileName || '未命名图纸'}`)
const containerRef = ref(null)
const loading = ref(false)
const progressText = ref('')
const errorMsg = ref('')
const canFit = ref(false)
let viewer = null

function destroyViewer() {
  if (viewer) {
    try {
      viewer.Destroy()
    } catch (error) {
      // 渲染器可能尚未初始化完成，忽略销毁异常
    }
    viewer = null
  }
  canFit.value = false
}

function fitView() {
  if (!viewer) return
  const bounds = viewer.GetBounds()
  if (!bounds) return
  const origin = viewer.GetOrigin()
  viewer.FitView(
    bounds.minX - origin.x,
    bounds.maxX - origin.x,
    bounds.minY - origin.y,
    bounds.maxY - origin.y,
    0.05
  )
  viewer.Render()
}

function onProgress(phase, processed, total) {
  const labels = { font: '加载字体', fetch: '下载图纸', parse: '解析 DXF', prepare: '准备渲染' }
  const label = labels[phase] || phase
  progressText.value = total ? `${label} ${Math.round((processed / total) * 100)}%` : label
}

function handleClose() {
  emit('update:visible', false)
}

async function loadPreview() {
  destroyViewer()
  if (!props.url) return
  loading.value = true
  errorMsg.value = ''
  progressText.value = '正在解析图纸…'
  await nextTick()
  // uni-app H5 中 <view> 的 ref 指向组件实例而非原生 DOM 节点，
  // 而 dxf-viewer 需要操作 container.style / clientWidth，故必须取 $el（原生节点）。
  const container = containerRef.value?.$el ?? containerRef.value
  if (!container) {
    loading.value = false
    return
  }
  try {
    viewer = new DxfViewer(container, {
      autoResize: true,
      antialias: true,
      clearColor: new THREE.Color(0xf5f5f5)
    })
    if (!viewer.HasRenderer()) throw new Error('无法创建 WebGL 渲染器，请检查浏览器设置')
    // 防御：若容器尺寸测量为 0（布局尚未稳定），强制按当前容器尺寸重建画布，避免空白
    if (!viewer.GetCanvas()?.width || !viewer.GetCanvas()?.height) {
      viewer.SetSize(container.clientWidth || 800, container.clientHeight || 600)
    }
    viewer.Subscribe('message', (ev) => {
      const { level, message } = ev?.detail || {}
      if (level === 'warn' && message) errorMsg.value = message
    })
    await viewer.Load({ url: props.url, fonts: PREVIEW_FONTS, progressCbk: onProgress })
    canFit.value = Boolean(viewer.GetBounds())
    if (viewer.hasMissingChars) {
      errorMsg.value = '部分文字无法显示（图纸使用了未包含的字形）'
    }
  } catch (error) {
    const raw = error?.message || '预览失败'
    errorMsg.value = raw === 'Empty file' ? 'DXF 内容无效（DWG 转 DXF 可能失败），请下载后用 CAD 软件查看' : raw
    destroyViewer()
  } finally {
    loading.value = false
    progressText.value = ''
  }
}

watch(
  () => [props.visible, props.url],
  ([visible]) => {
    if (visible) {
      loadPreview()
    } else {
      destroyViewer()
    }
  }
)

onBeforeUnmount(() => {
  destroyViewer()
})
</script>

<style scoped>
.dxf-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 9999;
  background: rgba(15, 23, 42, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.dxf-panel {
  width: 94%;
  max-width: 1200px;
  height: 88vh;
  background: #ffffff;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.35);
}
.dxf-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
  flex-shrink: 0;
}
.dxf-panel-title {
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
  margin-right: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dxf-panel-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.dxf-action-btn {
  margin: 0;
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 13px;
  line-height: 1.4;
}
.dxf-action-btn:active {
  background: #f1f5f9;
}
.dxf-panel-body {
  flex: 1;
  min-height: 0;
  position: relative;
  background: #f5f5f5;
}
.dxf-panel-canvas {
  /* dxf-viewer 构造时会强制把容器设为 position: relative，
     因此不能用 absolute 拉伸铺满（那会在覆盖后被压缩成 0 高度），
     必须给容器一个与父级等高的确定高度。 */
  width: 100%;
  height: 100%;
  position: relative;
}
.dxf-panel-status {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
  font-size: 14px;
}
.dxf-panel-error {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  color: #b91c1c;
  font-size: 14px;
  text-align: center;
}
</style>
