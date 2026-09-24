<template>
  <view class="page" :style="safeAreaStyle">
    <view class="nav" :style="{ paddingTop: statusBarHeight + 'px' }">
      <view class="nav-side" @tap="openDrawer">
        <view class="burger">
          <view class="burger-line"></view>
          <view class="burger-line"></view>
          <view class="burger-line"></view>
        </view>
      </view>
      <view class="nav-title">{{ navTitle }}</view>
      <view class="nav-actions">
        <view class="nav-action" @tap="newChat">
        <image class="new-icon" src="/static/agent/icons/plus.svg" mode="aspectFit"></image>
        </view>
      </view>
    </view>

    <view v-if="autoSettlementNotice" class="settlement-notice" @tap="openSettlementDetails(autoSettlementNotice)">
      <view class="notice-copy"><text class="notice-title">班次自动结算已完成</text><text class="notice-sub">{{ autoSettlementNotice.shift_name }} · {{ formatNoticeTime(autoSettlementNotice.finalizes_at) }}</text></view>
      <view class="notice-close" @tap.stop="dismissSettlementNotice(autoSettlementNotice)">×</view>
    </view>

    <view v-if="showSettlementList" class="settlement-popover-mask" @tap="showSettlementList = false">
      <view class="settlement-popover" @tap.stop>
        <view class="popover-head"><text>班次结算</text><text class="popover-close" @tap="showSettlementList = false">×</text></view>
        <view v-for="notice in settlementNotices" :key="notice.shift_id + '-' + notice.work_date" class="settlement-notice-item">
          <view class="notice-select" @tap="openSettlementDetails(notice)"><text>{{ formatNoticeTime(notice.settled_at || notice.finalizes_at || notice.closed_at) }}</text><text class="notice-shift">{{ notice.shift_name }} · {{ notice.work_date }} · {{ notice.settlement_status === 'settled' ? '已结算' : '未结算' }}</text></view>
          <text class="notice-remove" @tap="dismissSettlementNotice(notice)">×</text>
        </view>
        <view v-if="!settlementNotices.length" class="popover-empty">暂无班次结算记录</view>
      </view>
    </view>

    <view v-if="settlementDetailsVisible" class="settlement-detail-mask" @tap="settlementDetailsVisible = false">
      <view class="settlement-detail" @tap.stop>
        <view class="detail-head"><view><text class="detail-title">{{ selectedSettlement && selectedSettlement.shift_name }} 结算</text><text class="detail-sub">{{ selectedSettlement && selectedSettlement.work_date }}</text></view><text class="popover-close" @tap="settlementDetailsVisible = false">×</text></view>
        <scroll-view class="detail-table-wrap" scroll-x>
          <view class="detail-table">
            <view class="detail-row detail-row-head"><text>账号</text><text>产线</text><text>开启时间</text><text>结算时间</text><text>签到</text><text>签退</text><text>今日系数</text><text>工件数量</text><text>计件工资</text><text>状态</text></view>
            <view v-for="(row, index) in settlementDetailRows" :key="row.person_id + '-' + row.line_id + '-' + index" class="detail-row"><text>{{ row.account || row.person_name || '--' }}</text><text>{{ row.line_code || '--' }}</text><text>{{ formatNoticeTime(row.opened_at) }}</text><text>{{ formatNoticeTime((selectedSettlement && selectedSettlement.settled_at) || (selectedSettlement && selectedSettlement.finalizes_at) || row.closed_at) }}</text><text>{{ formatNoticeTime(row.check_in_at) }}</text><text>{{ formatNoticeTime(row.check_out_at) }}</text><text>{{ Number(row.coefficient || 0).toFixed(1) }}</text><text>{{ row.output_quantity || 0 }}</text><text>¥{{ Number(row.calculated_amount || 0).toFixed(2) }}</text><text>{{ selectedSettlement && selectedSettlement.settlement_status === 'settled' ? '已结算' : '未结算' }}</text></view>
            <view v-if="!settlementDetailRows.length" class="detail-empty">暂无员工工资分配记录</view>
          </view>
        </scroll-view>
        <view class="detail-foot"><text>结算时间：{{ selectedSettlement && formatNoticeTime(selectedSettlement.settled_at || selectedSettlement.finalizes_at || selectedSettlement.closed_at) }}</text><text>{{ settlementDetailLoading ? '加载中…' : '' }}</text></view>
      </view>
    </view>

    <scroll-view class="msgs" scroll-y :scroll-into-view="anchorId" :scroll-with-animation="true" :enhanced="true" :show-scrollbar="true" :bounces="true">
      <view v-if="!conv.messages.length" class="empty">
        <view class="welcome-text">
          <view class="hello">你好，我是组装线助手</view>
        </view>

        <view class="prompt-list">
          <view class="prompt-card" v-for="p in quickPrompts" :key="p.id" @tap="send(p.message)">
            <text class="prompt-text">{{ p.label }}</text>
            <text class="prompt-arrow">›</text>
          </view>
        </view>
      </view>

      <view v-for="m in conv.messages" :key="m.id">
        <MessageItem :msg="m" @confirm="confirmModification(m)" @open="handleUiAction"></MessageItem>
      </view>
      <view id="msg-bottom" class="anchor"></view>
    </scroll-view>

    <view class="inputbar">
      <scroll-view v-if="isManagement || isEmployee" class="mode-row" scroll-x :show-scrollbar="false">
        <view class="mode-content">
          <view
            class="tab-item"
            v-for="(t, i) in queryTabs"
            :key="i"
            :class="{ active: activeTab === i }"
            @tap="onTabTap(t.id, t.prompt, i)"
          >{{ t.label }}</view>
        </view>
      </scroll-view>

      <view class="input-row">
        <view class="mic" :class="{ on: voiceMode }" @tap="toggleVoiceMode">
          <image class="mic-icon" src="/static/agent/icons/mic.svg" mode="aspectFit"></image>
        </view>

        <textarea
          v-if="!voiceMode"
          class="input"
          v-model="inputText"
          :auto-height="true"
          :show-confirm-bar="false"
          confirm-type="send"
          :cursor-spacing="16"
          :maxlength="500"
          placeholder="输入你想了解的生产信息"
          placeholder-class="input-ph"
          @confirm="send()"
        ></textarea>

        <view
          v-else
          class="voice-btn"
          @touchstart="startRecord"
          @touchend="stopRecord"
          @touchcancel="stopRecord"
        >按住说话</view>

        <view class="send" :class="{ able: canSend }" @tap="send()">
          <image class="send-icon" src="/static/agent/icons/arrow-up.svg" mode="aspectFit"></image>
        </view>
      </view>
    </view>

    <view v-if="recording" class="rec-mask">
      <view class="rec-box">
        <view class="rec-wave">◉ ◉ ◉</view>
        <view class="rec-sec">{{ recSec }}″</view>
        <view v-if="recText" class="rec-text">{{ recText }}</view>
        <view class="rec-tip">{{ voiceSupported ? '松开发送 · 识别结果实时显示' : '松开结束 · 当前环境不支持语音识别' }}</view>
      </view>
    </view>

    <DrawerHistory
      v-if="drawerVisible"
      :conversations="chatState.conversations"
      :current-id="chatState.currentId"
      :settlement-notice-count="settlementNotices.length"
      @close="drawerVisible = false"
      @new="onDrawerNew"
      @scan="scanNow"
      @settlement="openSettlementList"
      @select="onDrawerSelect"
      @remove="onDrawerRemove"
    ></DrawerHistory>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import {
  chatState,
  initStore,
  createConversation,
  appendMessage,
  updateMessage,
  deleteConversation,
  selectConversation,
  persist,
  syncBackendConversations
} from '../../store/chatStore'
import { onLoad, onShow, onHide, onUnload } from '@dcloudio/uni-app'
import { sendAgentMessage } from '../../api/agent'
import {
  getBackendUiConfig,
  getBackendLines,
  getBackendPeople,
  getBackendPeopleCoefficients,
  getBackendProductionReport,
  getBackendProductionPlanReport,
  getBackendWorkerWageReport,
  getBackendAttendanceReport,
  getBackendRecentShiftSettlementNotifications,
  getBackendPayrollReport,
  getTransferWorkstations,
  transferToWorkstation,
  getBackendProducts
} from '../../api/agentback'
import { initUserStore, getCurrentUser, syncCurrentWorkAssignment } from '../../store/userStore'
import { isVoiceSupported, getVoiceSupportMessage, createVoiceRecognizer } from '../../utils/voice'
import { useAgentSafeArea } from '../../utils/safeArea'
import MessageItem from '../../components/MessageItem.vue'
import DrawerHistory from '../../components/DrawerHistory.vue'

const { statusBarHeight, safeAreaStyle, updateSafeArea } = useAgentSafeArea()
const drawerVisible = ref(false)
const settlementNotices = ref([])
const autoSettlementNotice = ref(null)
const showSettlementList = ref(false)
const settlementDetailsVisible = ref(false)
const settlementDetailLoading = ref(false)
const selectedSettlement = ref(null)
const settlementDetailRows = ref([])
const inputText = ref('')
const sending = ref(false)
const voiceMode = ref(false)
const recording = ref(false)
const recSec = ref(0)
const recText = ref('')
const anchorId = ref('')
const activeTab = ref(0)
const initialTabPrompt = ref('')
let recordPermissionError = ''

initUserStore()
const currentUser = computed(() => getCurrentUser())
const isEmployee = computed(() => !!(currentUser.value && currentUser.value.role === 'employee'))
const isManagement = computed(() => !!(
  currentUser.value && ['admin', 'administrator', 'system_admin', 'manager'].includes(currentUser.value.role)
))
const configuredQuickPrompts = ref([])
const employeeHiddenQuickPrompts = new Set(['今日产量', '今日工资'])
const quickPrompts = computed(() => {
  return configuredQuickPrompts.value.filter((item) => (
    item
    && item.enabled !== false
    && item.label
    && item.message
    && (!isEmployee.value || !employeeHiddenQuickPrompts.has(String(item.label).trim()))
  ))
})

const configuredChatTabs = ref([])

const queryTabs = computed(() => !isManagement.value
  ? [
      { id: 'attendance_check_in', label: '签到', prompt: '签到' },
      { id: 'attendance_check_out', label: '签退', prompt: '签退' },
      {
        id: 'my_wage_today',
        label: '今日工资',
        prompt: '查询我今天的工资'
      }
    ]
  : [
      ...configuredChatTabs.value.filter((item) => item.enabled !== false && item.id !== 'settlement'),
      { id: 'more', label: '更多', prompt: '' }
    ])

const conv = computed(() => {
  const c = chatState.conversations.find((x) => x.id === chatState.currentId)
  return c || { messages: [] }
})

const navTitle = computed(() => {
  if (!conv.value.messages || !conv.value.messages.length) return '组装线agent'
  const t = chatState.conversations.find((x) => x.id === chatState.currentId)
  return t && t.title !== '新对话' ? t.title : '组装线agent'
})

const canSend = computed(() => inputText.value.trim().length > 0 && !sending.value)

const voiceSupported = isVoiceSupported()
const voiceSupportMessage = getVoiceSupportMessage()
let recognizer = null
let recTimer = null
let recordStartTimer = null
let closeQuickPromptSync = () => {}
let conversationSyncTimer = null
let settlementNoticeTimer = null

onLoad((options = {}) => {
  if (options.prompt) {
    try {
      initialTabPrompt.value = decodeURIComponent(String(options.prompt))
    } catch (error) {
      initialTabPrompt.value = String(options.prompt)
    }
  }
  const pages = getCurrentPages()
  const current = pages[pages.length - 1]
  const duplicated = current && pages.slice(0, -1).some((page) => page.route === current.route)
  if (duplicated) {
    uni.navigateBack({ delta: 1 })
  }
})

onMounted(() => {
  initStore()
  scheduleBackendConversationSync()
  if (voiceSupported) {
    recognizer = createVoiceRecognizer({
      onResult: (text, isFinal) => {
        recText.value = text
        if (isFinal) {
          const finalText = String(text || '').trim()
          recText.value = ''
          if (finalText) {
            send(finalText)
          } else {
            uni.showToast({ title: '未识别到语音内容，请重试', icon: 'none' })
          }
        }
      },
      onError: (msg) => {
        recText.value = ''
        recording.value = false
        if (recTimer) {
          clearInterval(recTimer)
          recTimer = null
        }
        uni.showToast({ title: '语音识别失败：' + msg, icon: 'none' })
      }
    })
  } else {
    console.error('[voice] ' + voiceSupportMessage)
  }
  if (initialTabPrompt.value) {
    nextTick(() => send(initialTabPrompt.value))
  } else {
    consumePendingTabPrompt()
  }
})

function applyQuickPrompts(prompts) {
  configuredQuickPrompts.value = (prompts || []).map((item, index) => ({
    id: String(item.id || ('quick-' + index)),
    label: String(item.label || ''),
    message: String(item.message || ''),
    enabled: item.enabled !== false
  }))
}

function applyUiConfig(config) {
  if (config && Array.isArray(config.quick_prompts)) applyQuickPrompts(config.quick_prompts)
  if (config && Array.isArray(config.chat_tabs)) {
    configuredChatTabs.value = config.chat_tabs
      .filter((item) => item && item.id && item.label && item.prompt)
      .map((item) => ({
        id: String(item.id),
        label: String(item.label),
        prompt: String(item.prompt),
        enabled: item.enabled !== false
      }))
  }
}

async function refreshQuickPrompts() {
  try {
    const config = await getBackendUiConfig()
    applyUiConfig(config)
  } catch (error) {
    console.warn('[ui-config] quick prompts refresh failed', error)
  }
}

function startQuickPromptSync() {
  // Quick prompts are refreshed through HTTP on page display. Avoid opening
  // an optional SocketTask in WeChat releases with an incompatible API.
  stopQuickPromptSync()
}

function stopQuickPromptSync() {
  closeQuickPromptSync()
  closeQuickPromptSync = () => {}
}

function consumePendingTabPrompt() {
  const prompt = String(uni.getStorageSync('zjx_pending_chat_tab_prompt') || '').trim()
  if (!prompt) return
  uni.removeStorageSync('zjx_pending_chat_tab_prompt')
  nextTick(() => send(prompt))
}

function resetVoiceState() {
  if (recordStartTimer) {
    clearTimeout(recordStartTimer)
    recordStartTimer = null
  }
  if (recognizer && recognizer.cancel) recognizer.cancel()
  recording.value = false
  if (recTimer) {
    clearInterval(recTimer)
    recTimer = null
  }
}

onShow(() => {
  updateSafeArea()
  void refreshQuickPrompts()
  startQuickPromptSync()
  scheduleBackendConversationSync(1200)
  consumePendingTabPrompt()
  if (isManagement.value) {
    void refreshSettlementNotices()
    if (settlementNoticeTimer) clearInterval(settlementNoticeTimer)
    settlementNoticeTimer = setInterval(refreshSettlementNotices, 30000)
  }
})
onHide(() => {
  resetVoiceState()
  stopQuickPromptSync()
  stopBackendConversationSync()
  if (settlementNoticeTimer) clearInterval(settlementNoticeTimer)
  settlementNoticeTimer = null
})
onUnload(() => {
  resetVoiceState()
  stopQuickPromptSync()
  stopBackendConversationSync()
  if (settlementNoticeTimer) clearInterval(settlementNoticeTimer)
  settlementNoticeTimer = null
})

async function refreshSettlementNotices() {
  if (!isManagement.value) return
  try {
    const rows = await getBackendRecentShiftSettlementNotifications(20)
    const dismissed = new Set(uni.getStorageSync('zjx_dismissed_settlement_notices') || [])
    settlementNotices.value = (rows || []).filter((item) => item && item.settlement_status === 'settled' && item.is_finalized)
      .filter((item) => !dismissed.has(`${item.shift_id}-${item.work_date}`))
    const latestAutoSettlement = settlementNotices.value.find((item) => item.auto_settled)
    if (!autoSettlementNotice.value && latestAutoSettlement) {
      autoSettlementNotice.value = latestAutoSettlement
    }
  } catch (error) {
    console.warn('[settlement] notification refresh failed', error)
  }
}

function openSettlementList() {
  showSettlementList.value = true
  void refreshSettlementNotices()
}

function dismissSettlementNotice(item) {
  const key = `${item.shift_id}-${item.work_date}`
  const dismissed = new Set(uni.getStorageSync('zjx_dismissed_settlement_notices') || [])
  dismissed.add(key)
  uni.setStorageSync('zjx_dismissed_settlement_notices', [...dismissed].slice(-100))
  settlementNotices.value = settlementNotices.value.filter((notice) => `${notice.shift_id}-${notice.work_date}` !== key)
  if (autoSettlementNotice.value && `${autoSettlementNotice.value.shift_id}-${autoSettlementNotice.value.work_date}` === key) {
    autoSettlementNotice.value = settlementNotices.value.find((notice) => notice.auto_settled) || null
  }
}

async function openSettlementDetails(notice) {
  selectedSettlement.value = notice
  settlementDetailsVisible.value = true
  showSettlementList.value = false
  settlementDetailLoading.value = true
  settlementDetailRows.value = []
  try {
    const report = await getBackendPayrollReport({ scope: 'day', workDate: notice.work_date, shiftId: notice.shift_id })
    settlementDetailRows.value = report && Array.isArray(report.rows) ? report.rows : []
  } catch (error) {
    uni.showToast({ title: error.message || '班次结算详情加载失败', icon: 'none' })
  } finally {
    settlementDetailLoading.value = false
  }
}

function formatNoticeTime(value) {
  if (!value) return '--'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).replace('T', ' ').slice(0, 16)
  const pad = (item) => String(item).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function scheduleBackendConversationSync(delay = 600) {
  stopBackendConversationSync()
  conversationSyncTimer = setTimeout(() => {
    conversationSyncTimer = null
    if (sending.value) {
      scheduleBackendConversationSync(1000)
      return
    }
    syncBackendConversations({ limit: 20, detailLimit: 8 })
      .then(() => scrollToBottom())
      .catch((error) => console.warn('[chat-sync] conversation sync failed', error))
  }, delay)
}

function stopBackendConversationSync() {
  if (!conversationSyncTimer) return
  clearTimeout(conversationSyncTimer)
  conversationSyncTimer = null
}

function scrollToBottom() {
  anchorId.value = ''
  nextTick(() => {
    anchorId.value = 'msg-bottom'
  })
}

function parseScanPayload(value) {
  const text = String(value || '').trim()
  if (!text) return null
  const workstation = text.match(/^assembly-line:\/\/workstation\/([^/]+)\/([^/]+)$/i)
  if (workstation) return { type: 'workstation', lineKey: decodeURIComponent(workstation[1]), code: decodeURIComponent(workstation[2]) }
  const product = text.match(/^assembly-line:\/\/product\/(.+)$/i)
  if (product) return { type: 'product', code: decodeURIComponent(product[1]) }
  if (/^assembly-line:\/\//i.test(text)) return null
  return { type: 'product', code: text }
}

async function scanNow() {
  uni.scanCode({
    onlyFromCamera: true,
    scanType: ['qrCode', 'barCode'],
    success: async (result) => {
      const parsed = parseScanPayload(result.result)
      if (!parsed) {
        uni.showModal({ title: '无法识别', content: '二维码或条形码不是本系统的工位码或产品码。', showCancel: false })
        return
      }
      try {
        if (parsed.type === 'workstation') {
          if (!isEmployee.value) throw new Error('工位二维码仅供员工绑定')
          const workstations = await getTransferWorkstations()
          const workstation = workstations.find((item) => (
            (String(item.line_id) === parsed.lineKey
              || String(item.line_code || '').toUpperCase() === String(parsed.lineKey).toUpperCase())
            && String(item.code) === parsed.code
          ))
          if (!workstation) throw new Error('工位不存在或当前不可用')
          const location = await scanLocation()
          const segment = await transferToWorkstation(workstation, location)
          syncCurrentWorkAssignment(workstation, segment && segment.started_at)
          uni.showModal({
            title: '工位绑定成功',
            content: `产线：${workstationLineLabel(workstation)}\n工位名称：${workstation.name}\n扫描时间：${formatScanTime(segment && segment.started_at ? segment.started_at : new Date())}`,
            showCancel: false
          })
          return
        }
        const products = await getBackendProducts()
        const product = (products || []).find((item) => String(item.code) === parsed.code)
        if (!product) throw new Error('产品不存在或当前未启用')
        uni.setStorageSync('zjx_current_scan_product', product)
        uni.showModal({
          title: '产品识别成功',
          content: `产品：${product.name}\n产品编号：${product.code}\n扫描时间：${formatScanTime(new Date())}`,
          showCancel: false
        })
      } catch (error) {
        uni.showToast({ title: error.message || '扫码处理失败', icon: 'none' })
      }
    },
    fail: (error) => {
      if (!String(error && error.errMsg || '').includes('cancel')) {
        uni.showToast({ title: '扫码失败，请重试', icon: 'none' })
      }
    }
  })
}

function scanLocation() {
  return new Promise((resolve) => {
    uni.getLocation({
      type: 'gcj02',
      success: (location) => resolve({ latitude: location.latitude, longitude: location.longitude }),
      fail: () => resolve(null)
    })
  })
}

function requestAgentLocation() {
  return new Promise((resolve) => {
    const wxApi = typeof wx !== 'undefined' ? wx : uni
    const readLocation = () => {
      if (typeof uni.getLocation !== 'function') {
        resolve(null)
        return
      }
      uni.getLocation({
        type: 'gcj02',
        success: (location) => {
          const latitude = Number(location && location.latitude)
          const longitude = Number(location && location.longitude)
          if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            resolve(null)
            return
          }
          resolve({
            latitude,
            longitude,
            address: location && location.address ? String(location.address) : ''
          })
        },
        fail: (error) => {
          console.warn('[agent-location] unable to read current location', error)
          resolve(null)
        }
      })
    }

    // New WeChat runtimes can require privacy authorization before a
    // location API is allowed to run. A failed optional location read must
    // not block ordinary Agent queries; attendance tools will return the
    // backend's explicit location requirement when coordinates are absent.
    if (typeof wxApi.requirePrivacyAuthorize !== 'function') {
      readLocation()
      return
    }
    wxApi.requirePrivacyAuthorize({
      success: readLocation,
      fail: (error) => {
        console.warn('[agent-location] privacy authorization unavailable', error)
        resolve(null)
      }
    })
  })
}

function formatScanTime(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value || '').replace('T', ' ').slice(0, 19)
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function promptText(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim()
  if (!value || typeof value !== 'object') return ''
  const candidate = value.prompt || value.message || value.text || value.content
  return typeof candidate === 'string' || typeof candidate === 'number'
    ? String(candidate).trim()
    : ''
}

function workstationLineLabel(workstation) {
  const code = String(workstation.line_code || '').toUpperCase()
  const codeMatch = code.match(/(?:LINE[-_])?([A-Z])$/)
  if (codeMatch) return `${codeMatch[1]}产线`
  const name = String(workstation.line_name || '')
  const nameMatch = name.match(/^([A-Za-z])(?:产线)?$/)
  if (nameMatch) return `${nameMatch[1].toUpperCase()}产线`
  return name || code || String(workstation.line_id || '未指定产线')
}

function shouldRequestAgentLocation(text) {
  return /签到|签退|打卡|绑定工位|调配工位|工位调配|转移工位|当前位置|定位/.test(String(text || ''))
}

function formatReportDate(value) {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addReportDays(value, days) {
  const next = new Date(value.getFullYear(), value.getMonth(), value.getDate())
  next.setDate(next.getDate() + days)
  return next
}

function parseReportDate(year, month, day) {
  const value = new Date(Number(year), Number(month) - 1, Number(day))
  return value.getFullYear() === Number(year)
    && value.getMonth() === Number(month) - 1
    && value.getDate() === Number(day)
    ? value
    : null
}

function productionDateRangeFromText(message) {
  const text = String(message || '')
  const compact = text.replace(/\s+/g, '')
  const today = new Date()
  const dateMatches = [...text.matchAll(/(20\d{2})[.\-/年](\d{1,2})[.\-/月](\d{1,2})日?/g)]
    .map((match) => parseReportDate(match[1], match[2], match[3]))
    .filter(Boolean)

  if (dateMatches.length >= 2) {
    const [first, second] = dateMatches
    const start = first <= second ? first : second
    const end = first <= second ? second : first
    return { scope: 'range', startDate: formatReportDate(start), endDate: formatReportDate(end) }
  }
  if (dateMatches.length === 1) {
    return { scope: 'day', workDate: formatReportDate(dateMatches[0]) }
  }
  if (/前天/.test(compact)) return { scope: 'day', workDate: formatReportDate(addReportDays(today, -2)) }
  if (/昨天/.test(compact)) return { scope: 'day', workDate: formatReportDate(addReportDays(today, -1)) }
  if (/(去年|上一年)/.test(compact)) {
    return { scope: 'range', startDate: `${today.getFullYear() - 1}-01-01`, endDate: `${today.getFullYear() - 1}-12-31` }
  }
  if (/(今年|本年)/.test(compact)) {
    return { scope: 'range', startDate: `${today.getFullYear()}-01-01`, endDate: formatReportDate(today) }
  }
  if (/(最近|近)(?:一|1)年|一年/.test(compact)) {
    return { scope: 'range', startDate: formatReportDate(new Date(today.getFullYear() - 1, today.getMonth() + 1, 1)), endDate: formatReportDate(today) }
  }
  if (/上(?:一)?周/.test(compact)) {
    const monday = addReportDays(today, -((today.getDay() + 6) % 7))
    return { scope: 'range', startDate: formatReportDate(addReportDays(monday, -7)), endDate: formatReportDate(addReportDays(monday, -1)) }
  }
  if (/(本周|这周)/.test(compact)) {
    return { scope: 'range', startDate: formatReportDate(addReportDays(today, -((today.getDay() + 6) % 7))), endDate: formatReportDate(today) }
  }
  if (/(最近|近)?(?:一周|1周|7天)/.test(compact)) {
    return { scope: 'range', startDate: formatReportDate(addReportDays(today, -6)), endDate: formatReportDate(today) }
  }
  if (/上(?:个)?月/.test(compact)) {
    const start = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    const end = new Date(today.getFullYear(), today.getMonth(), 0)
    return { scope: 'range', startDate: formatReportDate(start), endDate: formatReportDate(end) }
  }
  if (/(本月|这个月)/.test(compact)) {
    return { scope: 'range', startDate: formatReportDate(new Date(today.getFullYear(), today.getMonth(), 1)), endDate: formatReportDate(today) }
  }
  const monthMatch = compact.match(/(?:最近|近)?([1-9]\d*)个?月/)
    || compact.match(/(?:最近|近)?([一二三四五六七八九十])个?月/)
  if (monthMatch) {
    const chineseMonths = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
    const months = Number(monthMatch[1]) || chineseMonths[monthMatch[1]] || 1
    const start = new Date(today.getFullYear(), today.getMonth() - months + 1, 1)
    return { scope: 'range', startDate: formatReportDate(start), endDate: formatReportDate(today) }
  }
  return { scope: 'day', workDate: formatReportDate(today) }
}

function isProductionReportQuery(message) {
  const text = String(message || '').replace(/\s+/g, '')
  return /(产量|产出|生产数量|完成件数)/.test(text)
    && !/(排产|计划|工资|单价|系数|不良)/.test(text)
}

async function directProductionReportQuery(message) {
  if (!isManagement.value || !isProductionReportQuery(message)) return null
  const compact = String(message || '').replace(/\s+/g, '').toUpperCase()
  const lineMatch = compact.match(/(?:产线|生产线)([ABC])|([ABC])(?:产线|生产线)/)
  const lineCode = lineMatch && (lineMatch[1] || lineMatch[2])
  const query = productionDateRangeFromText(message)
  if (lineCode) {
    const lines = await getBackendLines()
    const line = (lines || []).find((item) => {
      const code = String(item.code || '').toUpperCase()
      const name = String(item.name || '').toUpperCase()
      return code === lineCode || code === `LINE-${lineCode}` || name.includes(lineCode)
    })
    if (!line) throw new Error(`未找到${lineCode}产线`)
    query.lineId = line.id
    query.requestedLineName = line.name || `${lineCode}产线`
  }
  return query
}

function isProductionPlanReportQuery(message) {
  const text = String(message || '').replace(/\s+/g, '')
  return /(排产|排程|生产计划|生产安排)/.test(text)
    && !/(新增|创建|下达|发布|修改|删除|停止|继续|恢复|设置|录入)/.test(text)
}

function isOpenProductionPlanRequest(message) {
  const text = String(message || '').replace(/\s+/g, '')
  return /^(?:我要|我想|打开|进入|去|进行)?(?:排产|排程)(?:计划)?(?:页面|界面|管理)?$/.test(text)
}

async function directProductionPlanReportQuery(message) {
  if (!isManagement.value || !isProductionPlanReportQuery(message)) return null
  const compact = String(message || '').replace(/\s+/g, '').toUpperCase()
  const lineMatch = compact.match(/(?:产线|生产线)([ABC])|([ABC])(?:产线|生产线)/)
  const lineCode = lineMatch && (lineMatch[1] || lineMatch[2])
  const dateQuery = productionDateRangeFromText(message)
  const query = dateQuery.scope === 'range'
    ? { startDate: dateQuery.startDate, endDate: dateQuery.endDate }
    : { workDate: dateQuery.workDate }
  if (lineCode) {
    const lines = await getBackendLines()
    const line = (lines || []).find((item) => {
      const code = String(item.code || '').toUpperCase()
      const name = String(item.name || '').toUpperCase()
      return code === lineCode || code === `LINE-${lineCode}` || name.includes(lineCode)
    })
    if (!line) throw new Error(`未找到${lineCode}产线`)
    query.lineId = line.id
  }
  return query
}

function isAttendanceReportQuery(message) {
  if (!isManagement.value) return false
  const compact = String(message || '').replace(/\s+/g, '')
  if (!/(出勤|考勤|签到人员|打卡人员)/.test(compact)) return false
  return !/^(签到|签退)$/.test(compact)
    && !/(给.+(签到|签退)|帮.+(签到|签退)|办理.+考勤)/.test(compact)
}

async function directAttendanceReportQuery(message) {
  if (!isAttendanceReportQuery(message)) return null
  const compact = String(message || '').replace(/\s+/g, '').toUpperCase()
  const query = productionDateRangeFromText(message)
  const lineMatch = compact.match(/(?:产线|生产线)([ABC])|([ABC])(?:产线|生产线)/)
  const lineCode = lineMatch && (lineMatch[1] || lineMatch[2])
  if (lineCode) {
    const lines = await getBackendLines()
    const line = (lines || []).find((item) => {
      const code = String(item.code || '').toUpperCase()
      const name = String(item.name || '').toUpperCase()
      return code === lineCode || code === `LINE-${lineCode}` || name.includes(lineCode)
    })
    if (!line) throw new Error(`未找到${lineCode}产线`)
    query.lineId = line.id
  }
  const people = await getBackendPeople()
  const personCandidates = Array.isArray(people) ? people : []
  const person = personCandidates
    .filter((item) => item && (item.account || item.name))
    .sort((left, right) => String(right.account || right.name).length - String(left.account || left.name).length)
    .find((item) => {
      const account = String(item.account || '').toUpperCase()
      const name = String(item.name || '').toUpperCase()
      return (account && compact.includes(account)) || (name && compact.includes(name))
    })
  if (person) {
    query.personId = person.id
    query.personName = person.name || ''
    query.personAccount = person.account || ''
  }
  const accountMatch = compact.match(/(?:账号|账户|员工账号)[:：]?([A-Z0-9_-]{2,})/)
  if (accountMatch) query.personAccount = accountMatch[1]
  if (/(已签到|签到中)/.test(String(message || ''))) query.attendanceStatus = 'checked_in'
  if (/(已签退|签退完成)/.test(String(message || ''))) query.attendanceStatus = 'checked_out'
  return query
}

function isWorkerWageReportQuery(message) {
  if (!isManagement.value) return false
  const compact = String(message || '').replace(/\s+/g, '')
  if (!/(工资|薪资|计件)/.test(compact)) return false
  return !/^(我|本人|我的)/.test(compact)
}

async function directWorkerWageReportQuery(message) {
  if (!isWorkerWageReportQuery(message)) return null
  const compact = String(message || '').replace(/\s+/g, '').toUpperCase()
  const [lines, people] = await Promise.all([getBackendLines(), getBackendPeople()])
  const query = productionDateRangeFromText(message)
  const lineMatch = compact.match(/(?:产线|生产线)([ABC])|([ABC])(?:产线|生产线)/)
  const lineCode = lineMatch && (lineMatch[1] || lineMatch[2])
  if (lineCode) {
    const line = (lines || []).find((item) => {
      const code = String(item.code || '').toUpperCase()
      const name = String(item.name || '').toUpperCase()
      return code === lineCode || code === `LINE-${lineCode}` || name.includes(lineCode)
    })
    if (!line) throw new Error(`未找到${lineCode}产线`)
    query.lineId = line.id
  }
  const candidates = Array.isArray(people) ? people : []
  const matchedPerson = candidates
    .filter((person) => person && (person.account || person.name))
    .sort((left, right) => String(right.account || right.name).length - String(left.account || left.name).length)
    .find((person) => {
      const account = String(person.account || '').toUpperCase()
      const name = String(person.name || '').toUpperCase()
      return (account && compact.includes(account)) || (name && compact.includes(name))
    })
  if (matchedPerson) query.personId = matchedPerson.id
  return query
}

function isCoefficientReportQuery(message) {
  if (!isManagement.value) return false
  const compact = String(message || '').replace(/\s+/g, '')
  if (!/(工资系数|计薪系数|人员系数|系数查询|查询.*系数|系数.*查询)/.test(compact)) return false
  return !/(修改|改成|改为|设置|设为|调整|变为)/.test(compact)
}

async function directCoefficientReportQuery(message) {
  if (!isCoefficientReportQuery(message)) return null
  const compact = String(message || '').replace(/\s+/g, '').toUpperCase()
  const [lines, people] = await Promise.all([getBackendLines(), getBackendPeople()])
  const dateQuery = productionDateRangeFromText(message)
  const query = dateQuery.scope === 'range'
    ? { startDate: dateQuery.startDate, endDate: dateQuery.endDate }
    : { workDate: dateQuery.workDate }
  const lineMatch = compact.match(/(?:产线|生产线)?([ABC])(?:产线|生产线)/)
  const lineCode = lineMatch && lineMatch[1]
  if (lineCode) {
    const line = (lines || []).find((item) => {
      const code = String(item.code || '').toUpperCase()
      const name = String(item.name || '').toUpperCase()
      return code === lineCode || code === `LINE-${lineCode}` || name.includes(lineCode)
    })
    if (!line) throw new Error(`未找到${lineCode}产线`)
    query.lineId = line.id
  }
  const candidates = Array.isArray(people) ? people : []
  const matchedPerson = candidates
    .filter((person) => person && person.name)
    .sort((left, right) => String(right.name).length - String(left.name).length)
    .find((person) => compact.includes(String(person.name).toUpperCase()))
  if (matchedPerson) query.personName = matchedPerson.name
  const accountMatch = compact.match(/(?:账号|账户|员工账号)[：: ]*([A-Z0-9_-]{3,})/)
  if (accountMatch) query.personAccount = accountMatch[1]
  return query
}

async function send(preset, agentOptions = {}) {
  const text = promptText(preset) || promptText(inputText.value)
  if (!text || sending.value) return
  inputText.value = ''
  sending.value = true

  if (!chatState.conversations.find((x) => x.id === chatState.currentId)) {
    createConversation()
  }
  const convId = chatState.currentId

  appendMessage(convId, {
    id: 'm' + Date.now(),
    role: 'user',
    content: text,
    createdAt: Date.now()
  })
  scrollToBottom()

  const aiId = 'm' + Date.now() + 'a'
  appendMessage(convId, {
    id: aiId,
    role: 'assistant',
    content: '',
    status: 'thinking',
    cards: [],
    thinking: '',
    createdAt: Date.now()
  })
  scrollToBottom()

  try {
    const shouldOpenProductionPlan = !agentOptions.resumeTaskId
      && !agentOptions.confirmedAction
      && isManagement.value
      && isOpenProductionPlanRequest(text)
    if (shouldOpenProductionPlan) {
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已打开排产计划。',
        backend: true
      })
      persist()
      setTimeout(() => uni.navigateTo({ url: '/agent/pages/production-batch/production-batch' }), 120)
      return
    }
    const planQuery = (!agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directProductionPlanReportQuery(text)
      : null
    if (planQuery) {
      const report = await getBackendProductionPlanReport(planQuery)
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已生成排产计划表。',
        backend: true,
        productionPlanReport: report
      })
      persist()
      return
    }
    const attendanceQuery = (!agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directAttendanceReportQuery(text)
      : null
    if (attendanceQuery) {
      const report = await getBackendAttendanceReport(attendanceQuery)
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已生成出勤人员表。',
        backend: true,
        attendanceReport: report
      })
      persist()
      return
    }
    const coefficientQuery = (!agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directCoefficientReportQuery(text)
      : null
    if (coefficientQuery) {
      const report = await getBackendPeopleCoefficients(coefficientQuery)
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已生成工资系数表。',
        backend: true,
        coefficientReport: report
      })
      persist()
      return
    }
    const workerWageQuery = (!agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directWorkerWageReportQuery(text)
      : null
    if (workerWageQuery) {
      const report = await getBackendWorkerWageReport(workerWageQuery)
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已生成工人工资明细表。',
        backend: true,
        workerWageReport: report
      })
      persist()
      return
    }
    const productionQuery = (!agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directProductionReportQuery(text)
      : null
    if (productionQuery) {
      const report = await getBackendProductionReport(productionQuery)
      report.requested_line_id = productionQuery.lineId || null
      report.requested_line_name = productionQuery.requestedLineName || ''
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已生成产量报表。',
        backend: true,
        productionReport: report
      })
      persist()
      return
    }
    const currentConversation = chatState.conversations.find((item) => item.id === convId)
    const waitingTask = !agentOptions.resumeTaskId && !agentOptions.confirmedAction
      ? [...(currentConversation && currentConversation.messages || [])]
        .reverse()
        .find((message) => (
          message
          && message.role === 'assistant'
          && message.taskId
          && message.taskStatus === 'waiting_input'
        ))
      : null
    const taskOptions = {
      conversationId: currentConversation && currentConversation.backendConversationId,
      useRealtime: true,
      ...agentOptions
    }
    if (!taskOptions.resumeTaskId && waitingTask) taskOptions.resumeTaskId = waitingTask.taskId
    taskOptions.onTaskUpdate = (snapshot) => {
      if (!snapshot) return
      const status = String(snapshot.status || 'running')
      updateMessage(convId, aiId, {
        status: ['waiting_input', 'waiting_confirmation', 'paused', 'completed', 'failed', 'cancelled'].includes(status)
          ? 'streaming'
          : 'thinking',
        taskId: snapshot.public_id || null,
        taskStatus: status
      })
      persist()
      scrollToBottom()
    }
    taskOptions.onTaskEvent = (event) => {
      if (!event) return
      const current = chatState.conversations
        .find((item) => item.id === convId)
        ?.messages.find((message) => message.id === aiId)
      const events = Array.isArray(current && current.taskEvents)
        ? current.taskEvents.filter((item) => item && item.sequence !== event.sequence)
        : []
      updateMessage(convId, aiId, {
        taskEvents: [...events, event].sort((left, right) => (
          Number(left.sequence || 0) - Number(right.sequence || 0)
        ))
      })
      persist()
    }
    if (
      !Object.prototype.hasOwnProperty.call(taskOptions, 'location')
      && shouldRequestAgentLocation(text)
    ) {
      taskOptions.location = await requestAgentLocation()
    }
    const reply = await sendAgentMessage(text, taskOptions)
    if (currentConversation && reply.conversationId) currentConversation.backendConversationId = reply.conversationId
    const coefficientUpdateSucceeded = agentOptions.confirmedAction?.tool_name === 'person_coefficient_update'
      && (reply.toolCalls || []).some((call) => (
        call && call.name === 'person_coefficient_update'
        && call.result
        && !call.result.error
      ))
    updateMessage(convId, aiId, {
      status: 'done',
      content: coefficientUpdateSucceeded
        ? `系数修改完成。${reply.text || ''}`
        : (reply.text || ''),
      thinking: reply.thinking || '',
      cards: reply.cards || [],
      backend: !!reply.backend,
      backendError: reply.backendError || '',
      toolCalls: reply.toolCalls || [],
      productionReport: reply.productionReport || null,
      productionPlanReport: reply.productionPlanReport || null,
      attendanceReport: reply.attendanceReport || null,
      defectReport: reply.defectReport || null,
      payrollReport: reply.payrollReport || null,
      workerWageReport: reply.workerWageReport || null,
      personalWageReport: reply.personalWageReport || null,
      coefficientReport: reply.coefficientReport || null,
      auditReport: reply.auditReport || null,
      shiftSettlementReport: reply.shiftSettlementReport || null,
      materialIssueReport: reply.materialIssueReport || null,
      warehouseReceiptReport: reply.warehouseReceiptReport || null,
      retrievedContext: reply.retrievedContext || [],
      sources: reply.sources || [],
      pendingConfirmation: reply.pendingConfirmation || null,
      taskId: reply.taskId || null,
      taskStatus: reply.taskStatus || null,
      uiAction: reply.uiAction || null,
      taskEvents: reply.taskEvents || []
    })
    persist()
    if (reply.uiAction) handleUiAction(reply.uiAction)
  } catch (e) {
    updateMessage(convId, aiId, {
      status: 'done',
      content: (reply0(convId, aiId) || '') + '请求失败：' + (e.message || '未知错误')
    })
    persist()
  } finally {
    sending.value = false
    scrollToBottom()
  }
}

function handleUiAction(action) {
  if (!action || !action.name) return
  const tab = action.arguments && (action.arguments.tab || action.arguments.page)
  const managementPages = {
    'line-shift-settings': '/agent/pages/line-settings/line-settings',
    'people-management': '/agent/pages/users/users',
    'person-registration': '/agent/pages/person-entry/person-entry',
    'production-plans': '/agent/pages/production-batch/production-batch',
    'product-import': '/agent/pages/product-management/product-management',
    'product-management': '/agent/pages/product-management/product-management',
    'payroll-rules': '/agent/pages/wage-settings/wage-settings',
    'defects': '/agent/pages/defects/defects',
    'warehouse-receipts': '/agent/pages/warehouse-receipts/warehouse-receipts',
    'shift-settlement': '/agent/pages/shift-settlement/shift-settlement',
    'feedback': '/agent/pages/feedback/feedback',
    'checkin-settings': '/agent/pages/checkin-settings/checkin-settings'
  }
  let url = ''
  if (action.name === 'open_interface_settings') url = '/agent/pages/api-settings/api-settings'
  if (action.name === 'open_emergency_production_plan_dialog') url = '/agent/pages/production-plan/production-plan'
  if (action.name === 'open_report_dialogs') {
    const reports = Array.isArray(action.arguments && action.arguments.reports)
      ? action.arguments.reports
      : []
    if (reports.length === 1 && reports[0] === 'production_summary') {
      url = '/agent/pages/production-report/production-report'
    } else if (reports.length === 1 && reports[0] === 'payroll_report') {
      url = '/agent/pages/payroll-report/payroll-report'
    } else {
      url = '/agent/pages/report-more/report-more'
    }
  }
  if (action.name === 'open_management_dialog') url = managementPages[tab] || ''
  if (!url) return
  uni.navigateTo({ url })
}

function reply0(convId, msgId) {
  const c = chatState.conversations.find((x) => x.id === convId)
  if (!c) return ''
  const m = c.messages.find((x) => x.id === msgId)
  return m ? m.content : ''
}

function newChat() {
  createConversation()
  scrollToBottom()
}

function openDrawer() {
  drawerVisible.value = true
}

function onDrawerNew() {
  createConversation()
  drawerVisible.value = false
}

function onDrawerSelect(id) {
  selectConversation(id)
  drawerVisible.value = false
  scrollToBottom()
}

function onDrawerRemove(id) {
  uni.showModal({
    title: '删除对话',
    content: '删除后无法恢复，确认删除？',
    success: (res) => {
      if (res.confirm) {
        deleteConversation(id)
        scrollToBottom()
      }
    }
  })
}

function onTabTap(tabId, tabPrompt, i) {
  activeTab.value = i
  const id = typeof tabId === 'string' || typeof tabId === 'number' ? String(tabId) : ''
  const prompt = promptText(tabPrompt)
  if (id === 'more') {
    uni.navigateTo({ url: '/agent/pages/report-more/report-more' })
    return
  }
  if (id === 'defects') {
    send(prompt || '查询今天加工不良品和来件不良品，分别用表格显示明细和汇总。')
    return
  }
  if (['defect_incoming', 'defect_processing', 'defect_write_off'].includes(id)) {
    const kind = id === 'defect_processing' ? 'processing' : 'incoming'
    uni.navigateTo({ url: '/agent/pages/defects/defects?kind=' + kind + '&mode=' + id })
    return
  }
  if (id === 'product_receipt') {
    uni.navigateTo({ url: '/agent/pages/product-receipts/product-receipts' })
    return
  }
  if (prompt) send(prompt)
}

function confirmModification(message) {
  const pending = message && message.pendingConfirmation
  if (!pending || sending.value) return
  message.pendingConfirmation = null
  send(pending.action_label || '确认修改', {
    resumeTaskId: message.taskId || null,
    allowDbWrite: true,
    confirmedAction: {
      tool_name: pending.tool_name,
      arguments: pending.arguments || {}
    }
  })
}

async function toggleVoiceMode() {
  if (recording.value) stopRecord()
  if (voiceMode.value) {
    voiceMode.value = false
    return
  }
  const granted = await ensureRecordPermission()
  if (!granted) {
    uni.showModal({
      title: '无法使用麦克风',
      content: recordPermissionError || '请在微信小程序设置中允许使用麦克风。',
      confirmText: '去设置',
      success: (modal) => {
        if (!modal.confirm) return
        const wxApi = typeof wx !== 'undefined' ? wx : uni
        wxApi.openSetting({})
      }
    })
    return
  }
  voiceMode.value = true
}

function ensureRecordPermission() {
  recordPermissionError = ''
  const wxApi = typeof wx !== 'undefined' ? wx : uni
  return new Promise((resolve) => {
    ensurePrivacyAuthorization(wxApi, () => {
      wxApi.getSetting({
      success: (setting) => {
        if (setting.authSetting && setting.authSetting['scope.record'] === true) {
          resolve(true)
          return
        }
        if (setting.authSetting && setting.authSetting['scope.record'] === false) {
          uni.showModal({
            title: '需要麦克风权限',
            content: '请在设置中开启麦克风权限后使用语音输入。',
            confirmText: '去设置',
            success: (modal) => {
              if (!modal.confirm) {
                resolve(false)
                return
              }
              wxApi.openSetting({
                success: (result) => resolve(!!(result.authSetting && result.authSetting['scope.record'])),
                fail: (error) => {
                  recordPermissionError = getApiErrorMessage(error)
                  resolve(false)
                }
              })
            }
          })
          return
        }
        resolve(true)
      },
      fail: (error) => {
        recordPermissionError = getApiErrorMessage(error)
        console.error('[voice] unable to read microphone permission', error)
        resolve(false)
      }
      })
    }, resolve)
  })
}

function ensurePrivacyAuthorization(wxApi, proceed, resolve) {
  if (!wxApi.requirePrivacyAuthorize) {
    proceed()
    return
  }
  wxApi.requirePrivacyAuthorize({
    success: proceed,
    fail: (error) => {
      recordPermissionError = getApiErrorMessage(error)
      console.error('[voice] privacy authorization failed', error, getRuntimeAppId(wxApi))
      resolve(false)
    }
  })
}

function getRuntimeAppId(wxApi) {
  try {
    const account = wxApi.getAccountInfoSync && wxApi.getAccountInfoSync()
    return account && account.miniProgram && account.miniProgram.appId
      ? '运行 AppID: ' + account.miniProgram.appId
      : ''
  } catch (error) {
    return ''
  }
}

function getApiErrorMessage(error) {
  const message = error && (error.errMsg || error.message)
  const wxApi = typeof wx !== 'undefined' ? wx : uni
  const appId = getRuntimeAppId(wxApi)
  return message ? String(message) + (appId ? '\n' + appId : '') : '请在微信小程序设置中允许使用麦克风。'
}

async function startRecord() {
  if (recording.value) return
  if (!voiceSupported || !recognizer) {
    uni.showModal({
      title: '语音识别不可用',
      content: voiceSupportMessage || '请使用微信真机预览并允许麦克风权限',
      showCancel: false
    })
    return
  }
  recording.value = true
  recSec.value = 0
  recText.value = ''
  recordStartTimer = setTimeout(() => {
    recordStartTimer = null
    if (!recording.value) return
    recTimer = setInterval(() => {
      recSec.value++
    }, 1000)
    recognizer.start()
  }, 100)
}

function stopRecord() {
  if (!recording.value) return
  recording.value = false
  if (recordStartTimer) {
    clearTimeout(recordStartTimer)
    recordStartTimer = null
  }
  if (recTimer) {
    clearInterval(recTimer)
    recTimer = null
  }
  if (recognizer) {
    try {
      recognizer.stop()
    } catch (e) {
      console.error('stop recognition failed', e)
    }
  } else {
    uni.showToast({ title: '语音识别待接入（当前环境不支持）', icon: 'none' })
  }
}
</script>

<style>
.page {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #ffffff;
}

.nav {
  box-sizing: content-box;
  background: #ffffff;
  border-bottom: 1rpx solid #f0f1f3;
  display: flex;
  align-items: center;
  height: 96rpx;
  flex-shrink: 0;
}

.nav-side {
  width: 96rpx;
  height: 96rpx;
  display: flex;
  justify-content: center;
  align-items: center;
}

.nav-actions {
  width: 192rpx;
  height: 96rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-action {
  width: 80rpx;
  height: 96rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.burger {
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 36rpx;
}

.burger-line {
  height: 3rpx;
  background: #333333;
  border-radius: 3rpx;
  margin: 5rpx 0;
}

.nav-title {
  flex: 1;
  text-align: center;
  font-size: 28rpx;
  font-weight: 500;
  color: #1a1a1a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.new-icon {
  width: 34rpx;
  height: 34rpx;
}

.settlement-notice { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; margin: 10rpx 20rpx 0; padding: 14rpx 18rpx; border-radius: 10rpx; background: #eef8f6; color: #145f59; }
.notice-copy { display: flex; flex-direction: column; min-width: 0; }
.notice-title { font-size: 23rpx; font-weight: 600; }
.notice-sub { margin-top: 4rpx; font-size: 20rpx; color: #6f8582; }
.notice-close, .notice-remove, .popover-close { width: 48rpx; height: 48rpx; color: #737d88; font-size: 38rpx; line-height: 44rpx; text-align: center; flex-shrink: 0; }
.settlement-popover-mask, .settlement-detail-mask { position: fixed; inset: 0; z-index: 40; display: flex; align-items: center; justify-content: center; padding: 24rpx; box-sizing: border-box; background: rgba(20, 29, 42, .18); }
.settlement-popover { width: 560rpx; max-width: 92vw; max-height: 72vh; overflow-y: auto; padding: 20rpx 22rpx; box-sizing: border-box; border-radius: 14rpx; background: #fff; box-shadow: 0 8rpx 30rpx rgba(20, 29, 42, .16); }
.popover-head, .detail-head { display: flex; align-items: center; justify-content: space-between; color: #1f2937; font-size: 26rpx; font-weight: 600; }
.settlement-notice-item { display: flex; align-items: center; justify-content: space-between; min-height: 76rpx; border-bottom: 1rpx solid #edf0f2; }
.notice-select { display: flex; flex: 1; flex-direction: column; gap: 4rpx; color: #435365; font-size: 22rpx; }
.notice-shift { color: #8b949e; font-size: 19rpx; }
.popover-empty, .detail-empty { padding: 30rpx 12rpx; color: #8b949e; font-size: 22rpx; text-align: center; }
.settlement-detail-mask { align-items: center; justify-content: center; padding: 24rpx; background: rgba(20, 29, 42, .36); }
.settlement-detail { width: 100%; max-width: 1000rpx; max-height: 82vh; padding: 24rpx 18rpx 16rpx; box-sizing: border-box; border-radius: 14rpx; background: #fff; }
.detail-title { display: block; color: #1f2937; font-size: 28rpx; font-weight: 700; }
.detail-sub { display: block; margin-top: 5rpx; color: #8b949e; font-size: 20rpx; font-weight: 400; }
.detail-table-wrap { width: 100%; max-height: 62vh; margin-top: 18rpx; border: 1rpx solid #e7eaee; border-radius: 8rpx; }
.detail-table { min-width: 1500rpx; }
.detail-row { display: grid; grid-template-columns: 130rpx 100rpx 190rpx 190rpx 170rpx 170rpx 110rpx 120rpx 140rpx 120rpx; min-height: 68rpx; border-bottom: 1rpx solid #edf0f2; }
.detail-row text { display: flex; align-items: center; padding: 10rpx; box-sizing: border-box; color: #4e5969; font-size: 19rpx; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.detail-row-head text { background: #f6f7f9; color: #1f2937; font-weight: 600; }
.detail-foot { display: flex; justify-content: space-between; margin-top: 12rpx; color: #89929c; font-size: 19rpx; }

.scan-icon {
  width: 42rpx;
  height: 42rpx;
}

.msgs {
  width: 100%;
  flex: 1;
  height: 0;
  min-height: 0;
  box-sizing: border-box;
  -webkit-overflow-scrolling: touch;
}

.anchor {
  height: 48rpx;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 76rpx 40rpx 48rpx;
  box-sizing: border-box;
}

.welcome-text {
  display: flex;
  flex-direction: column;
}

.hello {
  font-size: 40rpx;
  font-weight: 700;
  color: #1a1a1a;
  line-height: 1.3;
}

.sub {
  font-size: 27rpx;
  color: #8b919a;
  margin-top: 14rpx;
}

.tab-list {
  display: flex;
  flex-wrap: wrap;
  margin-top: 48rpx;
  gap: 16rpx;
}

.tab-item {
  font-size: 26rpx;
  color: #5a5f66;
  background: #f5f6f7;
  border-radius: 999rpx;
  padding: 14rpx 28rpx;
  transition: all 0.2s;
}

.tab-item.active {
  background: #4d6bfe;
  color: #ffffff;
}

.prompt-list {
  width: 100%;
  max-width: 640rpx;
  margin-top: 40rpx;
  margin-left: 0;
  margin-right: auto;
  align-self: flex-start;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}

.prompt-card {
  box-sizing: border-box;
  min-height: 76rpx;
  background: #f7f8fa;
  border: 1rpx solid #eef0f3;
  border-radius: 12rpx;
  padding: 14rpx 16rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.prompt-text {
  flex: 1;
  min-width: 0;
  font-size: 23rpx;
  color: #333333;
  line-height: 1.4;
  word-break: break-all;
}

.prompt-arrow {
  color: #b8bec8;
  font-size: 34rpx;
  margin-left: 8rpx;
}

.inputbar {
  position: relative;
  z-index: 2;
  background: #ffffff;
  border-top: 1rpx solid #f0f1f3;
  padding: 18rpx 24rpx;
  padding-bottom: calc(env(safe-area-inset-bottom) + 22rpx);
  padding-bottom: calc(var(--agent-safe-area-bottom, 0px) + 22rpx);
  flex-shrink: 0;
}

.mode-row {
  overflow: hidden;
  margin-bottom: 24rpx;
  box-sizing: border-box;
}

.mode-content {
  display: flex;
  align-items: center;
  gap: 9rpx;
  width: max-content;
  min-width: 100%;
  padding-right: 4rpx;
  box-sizing: border-box;
  white-space: nowrap;
}

.tab-item {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  flex: 0 0 auto;
  background: #f4f5f6;
  border-radius: 999rpx;
  min-height: 68rpx;
  box-sizing: border-box;
  padding: 10rpx 14rpx;
  color: #656b74;
  font-size: 23rpx;
  line-height: 32rpx;
}

.tab-item.active {
  background: #1f2329;
  color: #ffffff;
}

.input-row {
  display: flex;
  align-items: flex-end;
}

.mic {
  width: 64rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.mic.on {
  background: #f0f2ff;
  border-radius: 50%;
}

.mic-icon {
  width: 32rpx;
  height: 32rpx;
}

.input {
  flex: 1;
  min-height: 72rpx;
  max-height: 220rpx;
  background: #f5f6f7;
  border-radius: 28rpx;
  padding: 17rpx 26rpx;
  font-size: 29rpx;
  line-height: 1.5;
  color: #1a1a1a;
  box-sizing: border-box;
}

.input-ph {
  color: #b0b3ba;
}

.voice-btn {
  flex: 1;
  height: 72rpx;
  background: #f5f6f7;
  border-radius: 36rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  color: #333333;
}

.send {
  width: 68rpx;
  height: 68rpx;
  border-radius: 50%;
  background: #dfe2e7;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-left: 12rpx;
  flex-shrink: 0;
}

.send.able {
  background: #1f2329;
}

.send-icon {
  width: 30rpx;
  height: 30rpx;
}

.rec-mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.rec-box {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 24rpx;
  padding: 50rpx 70rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.rec-wave {
  color: #4d6bfe;
  font-size: 44rpx;
  letter-spacing: 8rpx;
}

.rec-sec {
  font-size: 44rpx;
  font-weight: 700;
  color: #1a1a1a;
  margin-top: 20rpx;
}

.rec-text {
  max-width: 480rpx;
  margin-top: 20rpx;
  font-size: 28rpx;
  color: #333333;
  line-height: 1.5;
  text-align: center;
  word-break: break-all;
}

.rec-tip {
  font-size: 24rpx;
  color: #8c8c8c;
  margin-top: 16rpx;
}
</style>
