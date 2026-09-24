<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view>
        <view class="title">工位管理</view>
      </view>
    </view>

    <view class="section add-line-section">
      <view class="section-title">新增产线</view>
      <view class="field-label">产线名称</view>
      <input class="input" v-model="lineForm.name" placeholder="例如：D产线" />
      <button class="primary" @tap="createLine">新增产线</button>
    </view>

    <view class="section">
      <view v-if="!lines.length" class="empty">暂无产线</view>
      <view class="line-card" v-for="line in displayLines" :key="line.id">
        <view class="line-head">
          <view class="line-heading">
            <view class="line-title">{{ lineLabel(line) }}</view>
          </view>
          <view class="status" :class="line.status === 'active' ? 'active' : 'disabled'">{{ lineStatus(line.status) }}</view>
        </view>
        <view class="actions">
          <view class="action" @tap="toggleLine(line)">{{ line.status === 'active' ? '停用' : '启用' }}</view>
          <view class="action danger" @tap="removeLine(line)">删除</view>
        </view>

        <view class="station-title">工位列表</view>
        <view v-if="!stationsForLine(line.id).length" class="station-empty">暂无工位</view>
        <view class="station-row" v-for="station in stationsForLine(line.id)" :key="station.id">
          <view class="station-main">
            <view class="station-fields">
              <input class="station-input" v-model="stationDraft(station).code" placeholder="工位编码" />
              <input class="station-input" v-model="stationDraft(station).name" placeholder="工位名称" />
              <input class="station-input" v-model="stationDraft(station).process" placeholder="工序名称" />
            </view>
            <view class="station-actions">
              <view class="station-action primary-station" @tap="saveStation(station)">保存</view>
              <view class="station-action" @tap="showQr(station)">二维码</view>
              <view class="station-action danger-text" @tap="removeStation(station)">删除</view>
            </view>
          </view>
        </view>
        <view class="new-station">
          <view class="new-station-title">添加工位</view>
          <view class="station-fields">
            <input class="station-input" v-model="newStation(line.id).code" placeholder="工位编码" />
            <input class="station-input" v-model="newStation(line.id).name" placeholder="工位名称" />
            <input class="station-input" v-model="newStation(line.id).process" placeholder="工序名称" />
          </view>
          <view class="station-action primary-station add-station" @tap="createStation(line)">添加工位</view>
        </view>
      </view>
    </view>
  </view>

  <view v-if="qrVisible" class="qr-mask" @tap="closeQr">
    <view class="qr-dialog" @tap.stop>
      <view class="qr-title">工位二维码</view>
      <view class="qr-details">
        <view class="qr-detail-row"><text>产线</text><text>{{ selectedLineName }}</text></view>
        <view class="qr-detail-row"><text>工位名称</text><text>{{ selectedStation.name }}</text></view>
        <view class="qr-detail-row"><text>扫描时间</text><text>{{ selectedScanTime }}</text></view>
      </view>
      <image class="qr-image" :src="codeImageUrl('qr', selectedStation.qr_payload)" mode="aspectFit"></image>
      <view class="qr-actions">
        <view class="qr-button secondary" @tap="closeQr">关闭</view>
        <view class="qr-button primary-button" @tap="saveCodeImage(selectedStation.qr_payload, selectedStation.name)">下载</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import {
  getManagementOverview,
  createBackendLine,
  updateBackendLine,
  deleteBackendLine,
  createBackendWorkstation,
  updateBackendWorkstation,
  deleteBackendWorkstation
} from '../../api/agentback'
import { getBackendApiBaseUrl } from '../../api/config'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'system_admin', 'manager'].includes(user.role)))
const lines = ref([])
const workstations = ref([])
const activeSegments = ref([])
const lineDrafts = reactive({})
const stationDrafts = reactive({})
const stationForms = reactive({})
const lineForm = ref({ name: '', type: 'large' })
const qrVisible = ref(false)
const selectedStation = ref(null)
const selectedLineName = ref('')
const selectedScanTime = ref('暂无扫描记录')

const displayLines = computed(() => [...lines.value].sort((a, b) => {
  const rank = (line) => {
    const code = String(line.code || '').toUpperCase()
    const match = code.match(/(?:LINE[-_])?([ABC])$/)
    return match ? 'ABC'.indexOf(match[1]) : 10
  }
  return rank(a) - rank(b) || String(a.code || '').localeCompare(String(b.code || ''))
}))

onShow(async () => {
  if (!canAccess.value) return uni.navigateBack()
  await loadData()
})

async function loadData() {
  try {
    const overview = await getManagementOverview()
    lines.value = overview.lines || []
    workstations.value = overview.workstations || []
    activeSegments.value = overview.latest_workstation_scans || overview.active_segments || []
    lines.value.forEach((line) => {
      lineDrafts[line.id] = { code: line.code, name: line.name, type: line.line_type }
      if (!stationForms[line.id]) stationForms[line.id] = { code: '', name: '', process: '' }
    })
    workstations.value.forEach((station) => {
      stationDrafts[station.id] = { code: station.code, name: station.name, process: station.process_name }
    })
  } catch (error) {
    uni.showToast({ title: error.message || '产线数据加载失败', icon: 'none' })
  }
}

function draftForLine(line) {
  if (!lineDrafts[line.id]) lineDrafts[line.id] = { code: line.code, name: line.name, type: line.line_type }
  return lineDrafts[line.id]
}

function stationDraft(station) {
  if (!stationDrafts[station.id]) stationDrafts[station.id] = { code: station.code, name: station.name, process: station.process_name }
  return stationDrafts[station.id]
}

function newStation(lineId) {
  if (!stationForms[lineId]) stationForms[lineId] = { code: '', name: '', process: '' }
  return stationForms[lineId]
}

function stationsForLine(lineId) { return workstations.value.filter((station) => station.line_id === lineId) }

async function createLine() {
  const form = lineForm.value
  if (!form.name.trim()) return uni.showToast({ title: '请填写产线名称', icon: 'none' })
  try {
    const code = lineCodeFromName(form.name)
    await createBackendLine({ code, name: form.name.trim(), line_type: 'assembly', status: 'active' })
    lineForm.value = { name: '', type: 'large' }
    await loadData()
  } catch (error) { uni.showToast({ title: error.message || '新增产线失败', icon: 'none' }) }
}

function lineCodeFromName(name) {
  const normalized = String(name || '').trim().toUpperCase()
  const codePart = normalized.replace(/[\s\u4e00-\u9fff]/g, '').replace(/[^A-Z0-9_-]/g, '')
  return `LINE-${codePart || Date.now()}`
}

async function saveLine(line) {
  const draft = draftForLine(line)
  if (!draft.code.trim() || !draft.name.trim()) return uni.showToast({ title: '产线编码和名称不能为空', icon: 'none' })
  try {
    await updateBackendLine(line.id, { code: draft.code.trim(), name: draft.name.trim(), line_type: draft.type.trim() || 'general' })
    await loadData()
    uni.showToast({ title: '产线已保存', icon: 'success' })
  } catch (error) { uni.showToast({ title: error.message || '保存产线失败', icon: 'none' }) }
}

async function toggleLine(line) {
  try { await updateBackendLine(line.id, { status: line.status === 'active' ? 'disabled' : 'active' }); await loadData() }
  catch (error) { uni.showToast({ title: error.message || '产线状态更新失败', icon: 'none' }) }
}

function removeLine(line) {
  uni.showModal({
    title: '删除产线',
    content: '有历史业务数据时系统会拒绝删除，确认删除“' + line.name + '”？',
    success: async (result) => {
      if (!result.confirm) return
      try { await deleteBackendLine(line.id); await loadData() }
      catch (error) { uni.showToast({ title: error.message || '删除失败，可能存在历史数据', icon: 'none' }) }
    }
  })
}

async function createStation(line) {
  const form = newStation(line.id)
  if (!form.code.trim() || !form.name.trim() || !form.process.trim()) return uni.showToast({ title: '请填写工位编码、名称和工序', icon: 'none' })
  try {
    await createBackendWorkstation({ line_id: line.id, code: form.code.trim(), name: form.name.trim(), process_name: form.process.trim() })
    stationForms[line.id] = { code: '', name: '', process: '' }
    await loadData()
  } catch (error) { uni.showToast({ title: error.message || '新增工位失败', icon: 'none' }) }
}

async function saveStation(station) {
  const draft = stationDraft(station)
  if (!draft.code.trim() || !draft.name.trim() || !draft.process.trim()) return uni.showToast({ title: '工位信息不能为空', icon: 'none' })
  try {
    await updateBackendWorkstation(station.id, { code: draft.code.trim(), name: draft.name.trim(), process_name: draft.process.trim() })
    await loadData()
    uni.showToast({ title: '工位已保存', icon: 'success' })
  } catch (error) { uni.showToast({ title: error.message || '保存工位失败', icon: 'none' }) }
}

function removeStation(station) {
  uni.showModal({
    title: '删除工位',
    content: '有历史业务数据时系统会拒绝删除，确认删除“' + station.name + '”？',
    success: async (result) => {
      if (!result.confirm) return
      try { await deleteBackendWorkstation(station.id); await loadData() }
      catch (error) { uni.showToast({ title: error.message || '删除失败，可能存在历史数据', icon: 'none' }) }
    }
  })
}

function lineStatus(status) { return status === 'active' ? '启用' : '停用' }

function lineLabel(line) {
  const code = String(line.code || '').toUpperCase()
  const match = code.match(/(?:LINE[-_])?([ABC])$/)
  return match ? `${match[1]}产线` : (line.name || line.code || '未命名产线')
}

function formatDateTime(value) {
  if (!value) return '暂无扫描记录'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).replace('T', ' ').slice(0, 19)
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function showQr(station) {
  selectedStation.value = station
  const line = lines.value.find((item) => item.id === station.line_id)
  selectedLineName.value = line ? lineLabel(line) : '产线'
  const segment = activeSegments.value.find((item) => Number(item.workstation_id) === Number(station.id))
  selectedScanTime.value = formatDateTime(segment && segment.started_at)
  qrVisible.value = true
}

function closeQr() {
  qrVisible.value = false
  selectedStation.value = null
  selectedLineName.value = ''
  selectedScanTime.value = '暂无扫描记录'
}

function codeImageUrl(kind, payload) {
  return `${String(getBackendApiBaseUrl() || '').replace(/\/$/, '')}/codes/${kind}?payload=${encodeURIComponent(payload || '')}`
}

function copyPayload(payload) {
  uni.setClipboardData({ data: payload || '', success: () => uni.showToast({ title: '编码内容已复制', icon: 'success' }) })
}

function saveCodeImage(payload, name) {
  uni.downloadFile({
    url: codeImageUrl('qr', payload),
    success: (result) => {
      if (result.statusCode !== 200) return uni.showToast({ title: '二维码下载失败', icon: 'none' })
      uni.saveImageToPhotosAlbum({
        filePath: result.tempFilePath,
        success: () => uni.showToast({ title: `${name || '工位'}二维码已保存`, icon: 'success' }),
        fail: () => uni.showToast({ title: '请允许保存图片到相册', icon: 'none' })
      })
    },
    fail: () => uni.showToast({ title: '二维码下载失败', icon: 'none' })
  })
}
</script>

<style>
.page { min-height: 100vh; background: #f5f6f8; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); box-sizing: border-box; }
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.section { background: #fff; border-radius: 14rpx; padding: 24rpx; margin-bottom: 18rpx; }
.section-title { color: #1f2329; font-size: 29rpx; font-weight: 700; margin-bottom: 18rpx; }
.input { width: 100%; height: 72rpx; line-height: 72rpx; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; padding: 0 16rpx; box-sizing: border-box; margin-bottom: 12rpx; }
.field-label { margin: 12rpx 0 8rpx; color: #68717c; font-size: 22rpx; }
.section-hint { margin: -8rpx 0 12rpx; color: #9aa0a6; font-size: 21rpx; }
.primary { width: 100%; height: 72rpx; line-height: 72rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 26rpx; }
.primary::after { border: 0; }
.empty, .station-empty { color: #9aa0a6; font-size: 24rpx; text-align: center; padding: 22rpx 0; }
.line-card { padding: 22rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.line-card:last-child { border-bottom: 0; }
.line-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.line-heading { min-width: 0; flex: 1; }
.line-title { color: #1f2329; font-size: 30rpx; font-weight: 700; }
.status { padding: 8rpx 14rpx; border-radius: 999rpx; font-size: 21rpx; white-space: nowrap; }
.status.active { background: #e7f8ee; color: #16a34a; }
.status.disabled { background: #f0f1f3; color: #8c8c8c; }
.actions { display: flex; gap: 10rpx; margin: 12rpx 0 18rpx; }
.action { padding: 12rpx 16rpx; border-radius: 8rpx; background: #f0f1f3; color: #5a5f66; font-size: 22rpx; }
.primary-action { background: #edf1ff; color: #4d6bfe; }
.action.danger { background: #fff0f0; color: #d64545; }
.station-title { color: #5a5f66; font-size: 24rpx; font-weight: 600; margin-bottom: 8rpx; }
.station-row { margin-top: 12rpx; padding: 14rpx; border-radius: 10rpx; background: #f7f8fa; }
.station-main { min-width: 0; }
.station-fields { display: flex; gap: 10rpx; }
.station-input { min-width: 0; flex: 1; height: 58rpx; line-height: 58rpx; padding: 0 10rpx; border-radius: 8rpx; background: #ffffff; color: #333; font-size: 21rpx; box-sizing: border-box; }
.station-actions { display: flex; gap: 18rpx; align-items: center; margin-top: 10rpx; }
.station-action { color: #4d6bfe; font-size: 21rpx; white-space: nowrap; padding: 8rpx 4rpx; }
.primary-station { padding: 9rpx 16rpx; border-radius: 8rpx; background: #edf1ff; }
.danger-text { color: #d64545; }
.new-station { margin-top: 18rpx; padding-top: 18rpx; border-top: 1rpx dashed #e5e7eb; }
.new-station-title { margin-bottom: 10rpx; color: #5a5f66; font-size: 24rpx; font-weight: 600; }
.add-station { display: inline-flex; margin-top: 10rpx; }
.qr-mask { position: fixed; left: 0; top: 0; right: 0; bottom: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 36rpx; box-sizing: border-box; background: rgba(0, 0, 0, .48); }
.qr-dialog { width: 100%; max-width: 600rpx; padding: 32rpx 28rpx 24rpx; border-radius: 16rpx; background: #fff; box-sizing: border-box; }
.qr-title { color: #1f2329; font-size: 31rpx; font-weight: 700; text-align: center; }
.qr-details { margin-top: 20rpx; border-top: 1rpx solid #eef1f4; border-bottom: 1rpx solid #eef1f4; }
.qr-detail-row { display: flex; align-items: center; justify-content: space-between; gap: 20rpx; min-height: 64rpx; color: #64748b; font-size: 23rpx; }
.qr-detail-row text:last-child { min-width: 0; color: #1f2937; font-weight: 600; text-align: right; word-break: break-all; }
.qr-image { width: 360rpx; height: 360rpx; display: block; margin: 20rpx auto 10rpx; background: #fff; }
.qr-actions { display: flex; gap: 14rpx; margin-top: 24rpx; }
.qr-button { flex: 1; height: 72rpx; display: flex; align-items: center; justify-content: center; border-radius: 10rpx; font-size: 26rpx; }
.secondary { background: #f1f3f5; color: #5d6570; }
.primary-button { background: #1f2329; color: #fff; }
</style>
