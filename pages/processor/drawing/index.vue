<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="displayRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :show-loading-more-when-reload="false"
      :hide-empty-view="true"
      @query="queryList"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <text class="page-title">图纸查看</text>
            <text class="page-subtitle">{{ summaryText }}</text>

            <view v-if="routeNotice" class="route-notice">
              <uni-icons type="info" size="16" color="#2f7df6" />
              <text>已根据工单带入查询条件</text>
            </view>

            <view class="query-grid">
              <view class="query-pair">
                <view class="field-block">
                  <text class="field-label">项目编号</text>
                  <view class="picker-field" @click="openSelector('project')">
                    <text :class="query.projectNo ? 'picker-text' : 'placeholder'">{{ projectLabel || '全部项目' }}</text>
                    <uni-icons type="right" size="16" color="#94a3b8" />
                  </view>
                </view>
                <view class="field-block">
                  <text class="field-label">模具编号</text>
                  <view class="picker-field" @click="openSelector('mold')">
                    <text :class="query.moldCode ? 'picker-text' : 'placeholder'">{{ query.moldCode || '全部模具' }}</text>
                    <uni-icons type="right" size="16" color="#94a3b8" />
                  </view>
                </view>
              </view>
              <view class="field-block full">
                <text class="field-label">零件编号</text>
                <view class="picker-field" @click="openSelector('part')">
                  <text :class="query.partCode ? 'picker-text' : 'placeholder'">{{ query.partCode || '全部零件' }}</text>
                  <uni-icons type="right" size="16" color="#94a3b8" />
                </view>
              </view>
            </view>

            <view class="action-row">
              <button class="ghost-btn action-btn" :disabled="loading" @click="resetSearch">重置</button>
              <button class="primary-btn action-btn" :disabled="loading" @click="handleSearch">搜索</button>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && displayRows.length === 0" class="empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">{{ emptyTitle }}</text>
        <text class="empty-desc">请选择项目或调整筛选条件后重试</text>
      </view>

      <view v-else class="content-list">
        <view v-if="query.moldCode" class="current-mold-bar">
          <text class="current-mold-label">当前模具</text>
          <text class="current-mold-code">{{ query.moldCode }}</text>
          <button class="link-btn blue" @click="view2dMerged(query.moldCode)">查看2D大图</button>
          <button class="link-btn orange" @click="view3d(query.moldCode)">查看3D</button>
        </view>

        <view v-if="useMoldCollapseView" class="hint-card">
          <uni-icons type="info" size="16" color="#2f7df6" />
          <text>已选择全部模具，点击模具卡片展开查看对应图纸</text>
        </view>

        <template v-if="useMoldCollapseView">
          <view v-for="item in displayRows" :key="item.moldCode" class="mold-card">
            <view class="mold-head" @click="toggleMold(item.moldCode)">
              <view class="mold-main">
                <text class="mold-code">{{ item.moldCode }}</text>
                <text class="mold-subtitle">{{ moldSubtitle(item.moldCode) }}</text>
              </view>
              <view class="mold-actions" @click.stop>
                <button class="mini-btn blue" :disabled="moldLoading[item.moldCode]" @click="view2dMerged(item.moldCode)">2D</button>
                <button class="mini-btn orange" :disabled="moldLoading[item.moldCode]" @click="view3d(item.moldCode)">3D</button>
                <uni-icons :type="expandedMold === item.moldCode ? 'up' : 'down'" size="18" color="#64748b" @click="toggleMold(item.moldCode)" />
              </view>
            </view>

            <view v-if="expandedMold === item.moldCode" class="drawing-list">
              <view v-if="moldLoading[item.moldCode]" class="empty-box">
                <text class="empty-text">正在加载图纸...</text>
              </view>
              <view v-else-if="moldDrawings(item.moldCode).length === 0" class="empty-box">
                <text class="empty-text">该模具暂无图纸</text>
              </view>
              <view v-else>
                <view v-for="drawing in moldDrawings(item.moldCode)" :key="`${item.moldCode}-${drawing.id}`" class="mini-drawing-card">
                  <view class="drawing-head compact">
                    <view class="drawing-main">
                      <text class="drawing-title">{{ partText(drawing) }}</text>
                      <text class="drawing-subtitle">{{ displayText(drawing.fileName) }}</text>
                    </view>
                    <text class="size-text">{{ fileSize(drawing.fileSizeKb) }}</text>
                  </view>
                  <view class="card-actions">
                    <button class="ghost-btn action-btn" @click="preview(drawing)">预览</button>
                    <button class="primary-btn action-btn" @click="download(drawing)">下载</button>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </template>

        <template v-else>
          <view v-if="drawing3dList.length" class="download-3d-bar">
            <text class="download-3d-label">3D图纸</text>
            <button v-for="item in drawing3dList" :key="item.moldCode" class="prt-btn" @click="download3d(item)">
              {{ item.moldCode }}.prt
            </button>
          </view>

          <view v-for="item in displayRows" :key="item.id" class="drawing-card">
            <view class="drawing-head">
              <view class="drawing-main">
                <text class="drawing-title">{{ partText(item) }}</text>
                <text class="drawing-subtitle">{{ displayText(item.fileName) }}</text>
              </view>
              <view class="tag-column">
                <uni-tag v-if="isMergedDrawing(item)" text="合并图" type="success" size="small" :circle="true" />
                <uni-tag v-if="item.file3d" text="3D" type="warning" size="small" :circle="true" />
              </view>
            </view>
            <view class="meta-grid">
              <view class="meta-item">
                <text class="meta-label">模具编号</text>
                <text class="meta-value">{{ displayText(item.moldCode) }}</text>
              </view>
              <view class="meta-item">
                <text class="meta-label">文件大小</text>
                <text class="meta-value">{{ fileSize(item.fileSizeKb) }}</text>
              </view>
            </view>
            <view class="card-actions">
              <button class="ghost-btn action-btn" @click="preview(item)">预览</button>
              <button class="primary-btn action-btn" @click="download(item)">下载</button>
            </view>
          </view>
        </template>
      </view>
    </z-paging>

    <uni-popup ref="selectorPopup" type="bottom" background-color="#ffffff">
      <view class="selector-sheet">
        <view class="sheet-head">
          <view>
            <text class="sheet-title">{{ selectorTitle }}</text>
            <text class="sheet-subtitle">可输入关键字快速查找</text>
          </view>
          <uni-icons type="closeempty" size="26" color="#64748b" @click="closeSelector" />
        </view>
        <view class="selector-search">
          <input v-model="selectorKeyword" class="input" placeholder="搜索关键字" placeholder-class="placeholder" />
        </view>
        <scroll-view class="selector-list" scroll-y>
          <view
            v-for="item in filteredSelectorOptions"
            :key="`${selectorMode}-${item.value}`"
            :class="item.value === selectorValue ? 'selector-item active' : 'selector-item'"
            @click="selectOption(item)"
          >
            <text class="selector-label">{{ item.label }}</text>
            <uni-icons v-if="item.value === selectorValue" type="checkmarkempty" size="18" color="#2f7df6" />
          </view>
          <view v-if="filteredSelectorOptions.length === 0" class="selector-empty">
            <text>{{ selectorLoading ? '加载中...' : '暂无可选数据' }}</text>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { BASE_URL, STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO, API_CODE_SUCCESS } from '../constants/app'
import { authGuard, hasAnyPermission, hasAnyRole } from '../router/guard'
import { processorApi, processorDrawing3dDownloadUrl, processorDrawingDownloadUrl } from '../api/processor/processor'
import { useToast } from '../hooks/useToast'
import { displayText } from '../shared'

const toast = useToast()
const paging = ref(null)
const selectorPopup = ref(null)
const displayRows = ref([])
const drawingList = ref([])
const projectOptions = ref([])
const moldCodeOptions = ref([])
const partCodeOptions = ref([])
const moldDrawingsCache = ref({})
const moldLoading = reactive({})
const query = reactive({ projectNo: '', moldCode: '', partCode: '' })
const initialQuery = reactive({ projectNo: '', moldCode: '', partCode: '' })
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const routeNotice = ref(false)
const expandedMold = ref('')
const selectorMode = ref('')
const selectorKeyword = ref('')
const selectorLoading = ref(false)

const useMoldCollapseView = computed(() => !query.moldCode && !query.partCode)

const summaryText = computed(() => {
  if (useMoldCollapseView.value) return `模具 ${moldCodeOptions.value.length} 项`
  return `搜索结果 ${drawingList.value.length} 张`
})

const emptyTitle = computed(() => useMoldCollapseView.value ? '暂无模具图纸' : '暂无匹配图纸')

const projectLabel = computed(() => {
  const item = projectOptions.value.find(option => option.projectNo === query.projectNo)
  return item ? formatProjectLabel(item) : query.projectNo
})

const drawing3dList = computed(() => {
  const seen = new Set()
  const result = []
  for (const item of drawingList.value) {
    if (item.file3d && !seen.has(item.moldCode)) {
      seen.add(item.moldCode)
      result.push({ moldCode: item.moldCode, drawingId: item.id })
    }
  }
  return result
})

const selectorTitle = computed(() => {
  if (selectorMode.value === 'project') return '选择项目编号'
  if (selectorMode.value === 'mold') return '选择模具编号'
  if (selectorMode.value === 'part') return '选择零件编号'
  return '请选择'
})

const selectorOptions = computed(() => {
  if (selectorMode.value === 'project') {
    return [{ label: '全部项目', value: '' }, ...projectOptions.value.map(item => ({ label: formatProjectLabel(item), value: item.projectNo }))]
  }
  if (selectorMode.value === 'mold') return [{ label: '全部模具（折叠查看）', value: '' }, ...moldCodeOptions.value.map(code => ({ label: code, value: code }))]
  if (selectorMode.value === 'part') return [{ label: '全部零件', value: '' }, ...partCodeOptions.value.map(code => ({ label: code, value: code }))]
  return []
})

const selectorValue = computed(() => {
  if (selectorMode.value === 'project') return query.projectNo
  if (selectorMode.value === 'mold') return query.moldCode
  if (selectorMode.value === 'part') return query.partCode
  return ''
})

const filteredSelectorOptions = computed(() => {
  const keyword = String(selectorKeyword.value || '').trim().toLowerCase()
  if (!keyword) return selectorOptions.value
  return selectorOptions.value.filter(item => String(item.label || '').toLowerCase().includes(keyword) || String(item.value || '').toLowerCase().includes(keyword))
})

function normalizeDrawing(item = {}) {
  return {
    ...item,
    id: item.id,
    projectNo: item.projectNo || item.project_no || '',
    moldCode: item.moldCode || item.mold_code || '',
    partCode: item.partCode || item.part_code || '',
    fileName: item.fileName || item.file_name || '',
    fileSizeKb: item.fileSizeKb || item.file_size_kb || item.fileSize || 0,
    sourceType: item.sourceType || item.source_type || '',
    isLatest: item.isLatest ?? item.is_latest,
    file3d: item.file3d || item.file_3d || item.file3D || '',
  }
}

function normalizeProject(item = {}) {
  const projectNo = item.projectNo || item.project_no || item.no || item.value || ''
  const projectName = item.projectName || item.project_name || item.name || item.label || ''
  return { projectNo, projectName }
}

function parseDrawingRows(res) {
  const payload = res?.data
  const rows = Array.isArray(payload) ? payload : (res?.rows || payload?.rows || payload?.data || [])
  return rows.map(normalizeDrawing)
}

function parseOptionRows(res) {
  const payload = res?.data
  const rows = Array.isArray(payload) ? payload : (payload?.data || payload?.rows || res?.rows || [])
  return rows.filter(value => value !== undefined && value !== null).map(value => String(value))
}

function parseProjectRows(res) {
  const payload = res?.data
  const rows = Array.isArray(payload) ? payload : (payload?.data || payload?.rows || res?.rows || [])
  return rows.map(normalizeProject).filter(item => item.projectNo)
}

function fileSize(kb) {
  const value = Number(kb || 0)
  if (!value) return '-'
  return value > 1024 ? `${(value / 1024).toFixed(1)} MB` : `${value} KB`
}

function formatProjectLabel(item) {
  const no = item.projectNo || ''
  const name = item.projectName || ''
  if (!name || name === no) return no
  const shortName = name.length > 18 ? `${name.slice(0, 18)}...` : name
  return `${no} · ${shortName}`
}

function partText(item) {
  return isMergedDrawing(item) ? '全部零件合并图' : displayText(item.partCode)
}

function isMergedDrawing(item) {
  return String(item.partCode || '').toUpperCase() === 'MERGED'
}

function filterParams(extra = {}) {
  return {
    project_no: query.projectNo || undefined,
    mold_code: query.moldCode || undefined,
    part_code: query.partCode || undefined,
    ...extra,
  }
}

function clearMoldCache() {
  expandedMold.value = ''
  moldDrawingsCache.value = {}
  Object.keys(moldLoading).forEach(key => {
    delete moldLoading[key]
  })
}

function completePaging(success = true) {
  if (!paging.value) return
  if (success && typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(displayRows.value, true)
    return
  }
  if (success && typeof paging.value.complete === 'function') paging.value.complete(displayRows.value)
  if (!success && typeof paging.value.completeByError === 'function') paging.value.completeByError('加载失败')
}

function refreshList() {
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload()
    return
  }
  queryList()
}

async function queryList() {
  if (!initialized.value) {
    completePaging(true)
    return
  }
  loading.value = true
  try {
    if (useMoldCollapseView.value) await loadCollapseRows()
    else await loadDrawingRows()
    loaded.value = true
    completePaging(true)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载图纸失败')
    completePaging(false)
  } finally {
    loading.value = false
  }
}

async function loadProjectOptions() {
  const res = await processorApi.listDrawingProjectOptions()
  projectOptions.value = res.code === API_CODE_SUCCESS ? parseProjectRows(res) : []
}

async function loadMoldCodes() {
  const res = await processorApi.listDrawingMoldCodes(filterParams({ mold_code: undefined }))
  moldCodeOptions.value = res.code === API_CODE_SUCCESS ? parseOptionRows(res) : []
  if (query.moldCode && !moldCodeOptions.value.includes(query.moldCode)) query.moldCode = ''
}

async function loadPartCodes() {
  const res = await processorApi.listDrawingPartCodes(filterParams())
  partCodeOptions.value = res.code === API_CODE_SUCCESS ? parseOptionRows(res) : []
  if (query.partCode && !partCodeOptions.value.includes(query.partCode)) query.partCode = ''
}

async function loadCollapseRows() {
  await loadMoldCodes()
  drawingList.value = []
  displayRows.value = moldCodeOptions.value.map(moldCode => ({ moldCode }))
}

async function loadDrawingRows() {
  const res = await processorApi.listDrawings({
    ...filterParams(),
    page_num: 1,
    page_size: 500,
  })
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载图纸失败')
  drawingList.value = parseDrawingRows(res)
  displayRows.value = drawingList.value
}

async function loadMoldDrawings(moldCode) {
  if (!moldCode || moldDrawingsCache.value[moldCode] !== undefined) return
  moldLoading[moldCode] = true
  try {
    const res = await processorApi.listDrawings({
      project_no: query.projectNo || undefined,
      mold_code: moldCode,
      page_num: 1,
      page_size: 500,
    })
    moldDrawingsCache.value = {
      ...moldDrawingsCache.value,
      [moldCode]: res.code === API_CODE_SUCCESS ? parseDrawingRows(res) : [],
    }
  } finally {
    moldLoading[moldCode] = false
  }
}

function moldDrawings(moldCode) {
  return moldDrawingsCache.value[moldCode] || []
}

function moldSubtitle(moldCode) {
  if (moldLoading[moldCode]) return '正在加载图纸...'
  if (moldDrawingsCache.value[moldCode]) return `${moldDrawingsCache.value[moldCode].length} 个文件`
  return '点击展开查看图纸'
}

async function toggleMold(moldCode) {
  if (expandedMold.value === moldCode) {
    expandedMold.value = ''
    return
  }
  expandedMold.value = moldCode
  await loadMoldDrawings(moldCode)
}

async function ensureMoldDrawingsLoaded(moldCode) {
  await loadMoldDrawings(moldCode)
  return moldDrawings(moldCode)
}

async function view2dMerged(moldCode) {
  if (!moldCode) return
  try {
    const rows = await ensureMoldDrawingsLoaded(moldCode)
    const row = rows.find(isMergedDrawing)
    if (!row) {
      toast.showToast('该模具暂无2D合并大图')
      return
    }
    preview(row)
  } catch {
    toast.showErrorToast('加载2D大图失败')
  }
}

async function view3d(moldCode) {
  if (!moldCode) return
  try {
    const rows = await ensureMoldDrawingsLoaded(moldCode)
    const row = rows.find(item => item.file3d)
    if (!row) {
      toast.showToast('该模具暂无3D图纸')
      return
    }
    download3d({ moldCode, drawingId: row.id })
  } catch {
    toast.showErrorToast('加载3D图纸失败')
  }
}

function buildApiUrl(path) {
  if (String(path || '').startsWith('http')) return path
  const base = String(BASE_URL || '').replace(/\/$/, '')
  const target = String(path || '').startsWith('/') ? path : `/${path}`
  return `${base}${target}`
}

function downloadFromPath(path, options = {}) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  uni.downloadFile({
    url: buildApiUrl(path),
    header: token ? { Authorization: `Bearer ${token}` } : {},
    success: (res) => {
      if (res.statusCode !== 200) {
        toast.showErrorToast('下载失败')
        return
      }
      if (options.openAfterDownload) {
        uni.openDocument({
          filePath: res.tempFilePath,
          showMenu: true,
          fail: () => toast.showToast('文件已下载，当前设备可能不支持直接预览'),
        })
        return
      }
      uni.saveFile({
        tempFilePath: res.tempFilePath,
        success: () => toast.showSuccessToast(options.successText || '图纸已保存'),
        fail: () => toast.showToast('文件已下载，可在系统下载记录中查看'),
      })
    },
    fail: () => toast.showErrorToast('下载失败'),
  })
}

function preview(item) {
  downloadFromPath(processorDrawingDownloadUrl(item.id), { openAfterDownload: true })
}

function download(item) {
  downloadFromPath(processorDrawingDownloadUrl(item.id), { fileName: item.fileName, successText: '图纸已保存' })
}

function download3d(item) {
  downloadFromPath(processorDrawing3dDownloadUrl(item.drawingId), { fileName: `${item.moldCode}.prt`, successText: '3D图纸已保存' })
}

function handleSearch() {
  clearMoldCache()
  refreshList()
}

async function resetSearch() {
  query.projectNo = initialQuery.projectNo
  query.moldCode = ''
  query.partCode = ''
  routeNotice.value = false
  clearMoldCache()
  await Promise.all([loadMoldCodes(), loadPartCodes()])
  refreshList()
}

function openSelector(mode) {
  selectorMode.value = mode
  selectorKeyword.value = ''
  selectorPopup.value?.open?.()
}

function closeSelector() {
  selectorPopup.value?.close?.()
  selectorKeyword.value = ''
}

async function selectOption(item) {
  const value = item?.value || ''
  selectorLoading.value = true
  try {
    if (selectorMode.value === 'project') {
      query.projectNo = value
      query.moldCode = ''
      query.partCode = ''
      clearMoldCache()
      await Promise.all([loadMoldCodes(), loadPartCodes()])
      refreshList()
    } else if (selectorMode.value === 'mold') {
      query.moldCode = value
      query.partCode = ''
      clearMoldCache()
      await loadPartCodes()
      refreshList()
    } else if (selectorMode.value === 'part') {
      query.partCode = value
      clearMoldCache()
      refreshList()
    }
  } finally {
    selectorLoading.value = false
    closeSelector()
  }
}

async function initPage(options = {}) {
  const passed = await authGuard()
  if (!passed) return
  if (!hasAnyPermission(['entrust:drawing:query', 'entrust:processor:view']) && !hasAnyRole(['processor'])) {
    console.warn('[processor/drawing] access denied', {
      userInfo: uni.getStorageSync(STORAGE_KEY_USER_INFO) || {},
      requiredPermissions: ['entrust:drawing:query', 'entrust:processor:view'],
      requiredRoles: ['processor'],
      routeOptions: options,
    })
    uni.showToast({ title: '无权访问该页面', icon: 'none' })
    uni.redirectTo({ url: '/pages/index/index' })
    return
  }
  const projectNo = options.projectNo || options.project_no || options.keyword || ''
  const moldCode = options.moldCode || options.mold_code || ''
  const partCode = options.partCode || options.part_code || ''
  initialQuery.projectNo = projectNo
  initialQuery.moldCode = moldCode
  initialQuery.partCode = partCode
  query.projectNo = projectNo
  query.moldCode = moldCode
  query.partCode = partCode
  routeNotice.value = Boolean(projectNo || moldCode || partCode)
  await loadProjectOptions()
  await Promise.all([loadMoldCodes(), loadPartCodes()])
  initialized.value = true
  nextTick(refreshList)
}

onLoad(initPage)
onShow(() => {
  if (initialized.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card, .mold-card, .drawing-card, .empty-card, .hint-card, .current-mold-bar, .download-3d-bar { background:#fff; border:2rpx solid #e6ebf2; border-radius:16rpx; box-shadow:0 10rpx 26rpx rgba(15,23,42,.06); }
.summary-card { padding:24rpx; }
.page-title { display:block; font-size:38rpx; line-height:1.25; font-weight:800; color:#162033; }
.page-subtitle, .drawing-subtitle, .mold-subtitle, .empty-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.route-notice { margin-top:16rpx; padding:14rpx; border-radius:12rpx; background:#eef4ff; display:flex; align-items:center; }
.route-notice text { margin-left:8rpx; font-size:23rpx; color:#2f7df6; }
.query-grid { display:flex; flex-direction:column; width:100%; margin-top:18rpx; }
.query-pair { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; width:100%; }
.field-block { min-width:0; }
.field-block.full { width:100%; margin-top:12rpx; box-sizing:border-box; }
.field-label { display:block; margin-bottom:10rpx; font-size:24rpx; color:#334155; font-weight:800; }
.picker-field, .input { width:100%; box-sizing:border-box; height:72rpx; padding:0 18rpx; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; color:#162033; font-size:26rpx; }
.picker-field { display:flex; align-items:center; justify-content:space-between; }
.picker-text, .placeholder { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.placeholder { color:#94a3b8; }
.action-row, .card-actions, .drawing-head, .mold-head, .mold-actions, .current-mold-bar, .download-3d-bar, .hint-card, .selector-item, .sheet-head { display:flex; align-items:center; }
.action-row { gap:12rpx; margin-top:18rpx; }
.content-list { padding:10rpx 24rpx 44rpx; }
.hint-card, .current-mold-bar, .download-3d-bar { margin-top:16rpx; padding:18rpx 20rpx; }
.hint-card text { margin-left:8rpx; font-size:23rpx; color:#2f7df6; }
.current-mold-bar, .download-3d-bar { flex-wrap:wrap; gap:12rpx; }
.current-mold-label, .download-3d-label { font-size:23rpx; color:#64748b; font-weight:800; }
.current-mold-code { font-size:26rpx; color:#162033; font-weight:900; }
.link-btn, .prt-btn, .mini-btn { min-height:0; margin:0; border:none; border-radius:999rpx; font-weight:800; display:flex; align-items:center; justify-content:center; }
.link-btn { height:48rpx; padding:0 18rpx; font-size:22rpx; background:#eef4ff; }
.link-btn.blue { color:#2f7df6; }
.link-btn.orange { color:#d97706; background:#fff7ed; }
.prt-btn { height:50rpx; padding:0 18rpx; font-size:22rpx; color:#d97706; background:#fff7ed; border:2rpx solid #fed7aa; }
.mold-card, .drawing-card { padding:22rpx; margin-top:16rpx; }
.mold-head, .drawing-head { justify-content:space-between; gap:16rpx; }
.mold-main, .drawing-main { flex:1; min-width:0; }
.mold-code, .drawing-title { display:block; font-size:28rpx; line-height:1.35; font-weight:800; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mold-actions { flex-shrink:0; gap:10rpx; }
.mini-btn { width:58rpx; height:44rpx; font-size:21rpx; }
.mini-btn.blue { color:#2f7df6; background:#eef4ff; }
.mini-btn.orange { color:#d97706; background:#fff7ed; }
.tag-column { flex-shrink:0; display:flex; flex-direction:column; align-items:flex-end; gap:8rpx; }
.meta-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:16rpx; }
.meta-item { min-width:0; padding:14rpx; border-radius:12rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.meta-label { display:block; font-size:21rpx; color:#94a3b8; }
.meta-value { display:block; margin-top:6rpx; font-size:24rpx; font-weight:800; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawing-list { margin-top:18rpx; }
.mini-drawing-card { padding:18rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.mini-drawing-card + .mini-drawing-card { margin-top:14rpx; }
.drawing-head.compact { align-items:flex-start; }
.size-text { flex-shrink:0; font-size:22rpx; color:#64748b; }
.card-actions { gap:12rpx; margin-top:16rpx; }
.primary-btn, .ghost-btn { height:64rpx; min-height:0; margin:0; border:none; border-radius:12rpx; font-size:24rpx; font-weight:800; display:flex; align-items:center; justify-content:center; }
.primary-btn { background:#2f7df6; color:#fff; }
.ghost-btn { background:#fff; color:#334155; border:2rpx solid #dbe3ee; }
.action-btn { flex:1; min-width:0; }
.empty-card { min-height:300rpx; margin:16rpx 24rpx 0; padding:22rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { margin-top:14rpx; font-size:28rpx; font-weight:800; color:#334155; }
.empty-box { min-height:120rpx; margin-top:18rpx; border-radius:14rpx; background:#f8fafc; border:2rpx dashed #dbe3ee; display:flex; align-items:center; justify-content:center; }
.empty-text { font-size:24rpx; color:#94a3b8; }
.selector-sheet { max-height:78vh; padding:24rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.sheet-head { justify-content:space-between; }
.sheet-title { display:block; font-size:32rpx; font-weight:900; color:#162033; }
.sheet-subtitle { display:block; margin-top:6rpx; font-size:23rpx; color:#94a3b8; }
.selector-search { margin-top:18rpx; }
.selector-list { max-height:56vh; margin-top:14rpx; }
.selector-item { min-height:78rpx; padding:0 6rpx; border-bottom:2rpx solid #f1f5f9; justify-content:space-between; }
.selector-label { flex:1; min-width:0; font-size:26rpx; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-item.active .selector-label { color:#2f7df6; font-weight:900; }
.selector-empty { min-height:160rpx; display:flex; align-items:center; justify-content:center; }
.selector-empty text { font-size:24rpx; color:#94a3b8; }
button::after { border:none; }

/* #ifdef APP-PLUS */
.query-pair, .action-row, .card-actions, .drawing-head, .mold-head, .mold-actions, .current-mold-bar, .download-3d-bar, .meta-grid, .tag-column { gap:0; }
.query-pair > * + *, .meta-grid > *:not(:nth-child(2n + 1)) { margin-left:12rpx; }
.action-row > * + *, .card-actions > * + *, .drawing-head > * + *, .mold-head > * + *, .mold-actions > * + *, .current-mold-bar > * + *, .download-3d-bar > * + * { margin-left:12rpx; }
.tag-column > * + * { margin-top:8rpx; }
.hint-card text { margin-left:8rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
