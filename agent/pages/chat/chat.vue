<template>
  <view class="page">
    <view class="nav" :style="{ paddingTop: statusBarHeight + 'px' }">
      <view class="nav-side" @tap="openDrawer">
        <view class="burger">
          <view class="burger-line"></view>
          <view class="burger-line"></view>
          <view class="burger-line"></view>
        </view>
      </view>
      <ExpandableText class="nav-title" :value="navTitle" />
      <view class="nav-actions" aria-hidden="true"></view>
    </view>

    <view
      v-for="notice in topNotices"
      :key="notice.id"
      class="settlement-notice"
      :class="'notice-' + notice.kind"
      @tap="openTopNotice(notice)"
    >
      <view class="notice-copy">
        <text class="notice-title">{{ notice.title }}</text>
        <text v-if="notice.message" class="notice-sub">{{ notice.message }}</text>
      </view>
      <view class="notice-close" @tap.stop="dismissTopNotice(notice)">×</view>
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
        <view v-if="settlementDetailPeriod" class="detail-period">{{ settlementDetailPeriod }}</view>
        <scroll-view class="detail-table-wrap" scroll-x>
          <view class="detail-table">
            <view class="detail-row detail-row-head"><text>产线</text><text>姓名</text><text>签到时间</text><text>签退时间</text><text>默认系数</text><text>出勤系数</text><text>完工数量</text><text>计件工资</text><text>结算时间</text><text>结算人</text></view>
            <view v-for="(row, index) in settlementDetailRows" :key="row.person_id + '-' + row.line_id + '-' + index" class="detail-row"><text>{{ settlementLineLabel(row) }}</text><text>{{ settlementPersonLabel(row) }}</text><text>{{ formatNoticeTime(row.check_in_at) }}</text><text>{{ formatNoticeTime(row.check_out_at) }}</text><text>{{ Number(row.default_coefficient ?? 1).toFixed(1) }}</text><text>{{ Number(row.coefficient || 0).toFixed(1) }}</text><text>{{ row.output_quantity ?? 0 }}</text><text>{{ Number(row.calculated_amount || 0).toFixed(2) }}</text><text>{{ formatNoticeTime(row.finalizes_at || (selectedSettlement && selectedSettlement.finalizes_at)) }}</text><text>{{ settlementMethodLabel(row) }}</text></view>
            <view v-if="!settlementDetailRows.length" class="detail-empty">暂无员工工资分配记录</view>
          </view>
        </scroll-view>
        <view v-if="settlementExceptionReports.length" class="detail-exceptions"><view class="detail-exception-title">异常上报</view><view v-for="item in settlementExceptionReports" :key="item.id" class="detail-exception-item">{{ item.remark || '未填写异常上报内容' }}</view></view>
      </view>
    </view>

    <scroll-view class="msgs" scroll-y :scroll-into-view="anchorId" :scroll-with-animation="true" :enhanced="true" :show-scrollbar="true" :bounces="true">
      <view v-if="!conv.messages.length" class="empty">
        <view class="welcome-text">
          <view class="hello">你好，我是组装线助手</view>
        </view>

        <view class="prompt-list">
          <view class="prompt-card" v-for="p in quickPrompts" :key="p.id" @tap="sendFixedPrompt(p.message, 'quick_prompt', p.id)">
            <text class="prompt-text">{{ p.label }}</text>
            <text class="prompt-arrow">›</text>
          </view>
        </view>
      </view>

      <view v-for="m in conv.messages" :key="m.id">
        <MessageItem :msg="m" @confirm="confirmModification(m)" @open="handleUiAction" @copy-to-input="copyMessageToInput"></MessageItem>
      </view>
      <LineCheckinPicker
        :visible="lineCheckinVisible"
        :selected="lineCheckinSelected"
        :loading="lineCheckinLoading"
        :completed="lineCheckinCompleted"
        :mode="lineSelectionMode"
        :current-line="currentEmployeeLine"
        @select="confirmLineCheckin"
      />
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
        <view class="rec-wave">● ● ●</view>
        <view class="rec-sec">{{ recSec }}s</view>
        <view v-if="recText" class="rec-text">{{ recText }}</view>
        <view class="rec-tip">{{ voiceSupported ? '松开发送，识别结果实时显示' : '松开结束，当前环境不支持语音识别' }}</view>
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
  syncBackendConversations,
  getShortTermMemory
} from '../../store/chatStore'
import { onLoad, onShow, onHide, onUnload } from '@dcloudio/uni-app'
import {
  getBackendUiConfig,
  getBackendLines,
  getBackendPeople,
  getBackendAttendanceNotices,
  getBackendPeopleCoefficients,
  getBackendProductionReport,
  getBackendProductionPlanReport,
  getBackendShiftProfitLoss,
  getBackendWorkerWageReport,
  getBackendAttendanceReport,
  getBackendRecentShiftSettlementNotifications,
  getBackendPayrollReport,
  getBackendExceptionReports,
  checkInToBackend,
  checkOutFromBackend,
  getTransferWorkstations,
  switchBackendAttendanceLine,
  transferToWorkstation,
  getBackendProducts,
  getBackendDefects
} from '../../api/agentback'
import { sendAgentMessage } from '../../api/agent'
import { initUserStore, getCurrentUser, syncCurrentWorkAssignment, syncCurrentWorkLine } from '../../store/userStore'
import { isVoiceSupported, getVoiceSupportMessage, createVoiceRecognizer } from '../../utils/voice'
import {
  parseShiftProfitLossDateParams,
  isShiftProfitLossDateFollowUp,
  hasShiftProfitLossContext
} from '../../utils/shiftProfitLoss'
import MessageItem from '../../components/MessageItem.vue'
import DrawerHistory from '../../components/DrawerHistory.vue'
import ExpandableText from '../../components/ExpandableText.vue'
import LineCheckinPicker from '../../components/LineCheckinPicker.vue'

const statusBarHeight = ref(0)
const drawerVisible = ref(false)
const settlementNotices = ref([])
const autoSettlementNotice = ref(null)
const attendanceNotices = ref([])
const registrationNotices = ref([])
const showSettlementList = ref(false)
const settlementDetailsVisible = ref(false)
const settlementDetailLoading = ref(false)
const selectedSettlement = ref(null)
const settlementDetailRows = ref([])
const settlementExceptionReports = ref([])
const lineCheckinVisible = ref(false)
const lineCheckinSelected = ref('')
const lineCheckinLoading = ref(false)
const lineCheckinCompleted = ref(false)
const lineSelectionMode = ref('checkin')
const settlementDetailPeriod = computed(() => {
  const row = settlementDetailRows.value[0] || {}
  const notice = selectedSettlement.value || {}
  const start = row.opened_at || notice.shift_started_at
  const end = row.finalizes_at || notice.finalizes_at || notice.settled_at
  if (!start || !end) return ''
  const startText = formatNoticeTime(start)
  const endText = formatNoticeTime(end)
  const endLabel = startText.slice(0, 10) === endText.slice(0, 10)
    ? endText.slice(11)
    : endText
  return `班次结算时间：${startText} - ${endLabel}`
})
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
const currentEmployeeLine = computed(() => String(currentUser.value && currentUser.value.line || '').trim().toUpperCase())
const isEmployee = computed(() => !!(currentUser.value && currentUser.value.role === 'employee'))
const isManagement = computed(() => !!(
  currentUser.value && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(currentUser.value.role)
))
const topNotices = computed(() => {
  const rows = [...attendanceNotices.value, ...registrationNotices.value]
  if (autoSettlementNotice.value) {
    const settlement = autoSettlementNotice.value
    rows.push({
      id: `settlement-${settlement.shift_id}-${settlement.work_date}`,
      kind: 'settlement',
      title: '班次自动结算已完成',
      message: `${settlement.shift_name} · ${formatNoticeTime(settlement.finalizes_at || settlement.settled_at)}`,
      created_at: settlement.settled_at || settlement.finalizes_at || settlement.closed_at,
      settlement
    })
  }
  return rows.sort((left, right) => noticeTimestamp(right) - noticeTimestamp(left))
})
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

const attendanceTabs = [
  { id: 'attendance_check_in', label: '签到', prompt: '签到' },
  { id: 'attendance_check_out', label: '签退', prompt: '签退' }
]
const employeeAttendanceTabs = [
  ...attendanceTabs,
  { id: 'attendance_switch_line', label: '切换产线', prompt: '' }
]
const queryTabs = computed(() => {
  if (!isManagement.value) {
    return [
      ...employeeAttendanceTabs,
      {
        id: 'my_wage_today',
        label: '今日工资',
        prompt: '查询我今天的计件工资'
      }
    ]
  }
  const allConfigured = configuredChatTabs.value.filter((item) => (
    item && item.id !== 'settlement'
  ))
  const configured = allConfigured.filter((item) => (
    item.enabled !== false && item.id !== 'settlement'
  ))
  // 有配置但被管理员关闭的“签到/签退”不应再被临时页签补回，
  // 否则“更多”页面里的开关看起来无法生效。
  const configuredIds = new Set(allConfigured.map((item) => item.id))
  return [
    ...attendanceTabs.filter((item) => !configuredIds.has(item.id)),
    ...(!configuredIds.has('adjustment_order') ? [{ id: 'adjustment_order', label: '调整单', prompt: '' }] : []),
    ...(!configuredIds.has('shift_profit_loss') ? [{ id: 'shift_profit_loss', label: '班次盈亏', prompt: '' }] : []),
    { id: 'exception_reports', label: '异常上报', prompt: '打开异常上报。' },
    ...configured.filter((item) => item.id !== 'exception_reports'),
    { id: 'more', label: '更多', prompt: '' }
  ]
})

const conv = computed(() => {
  const c = chatState.conversations.find((x) => x.id === chatState.currentId)
  return c || { messages: [] }
})

const navTitle = computed(() => '瑞利杰组装线Agent')

// A task can continue on the backend while the user starts another request.
// The newest request owns the visible progress state in the chat.
const canSend = computed(() => inputText.value.trim().length > 0)

const voiceSupported = isVoiceSupported()
const voiceSupportMessage = getVoiceSupportMessage()
let recognizer = null
let recTimer = null
let recordStartTimer = null
let closeQuickPromptSync = () => {}
let conversationSyncTimer = null
let settlementNoticeTimer = null
let latestSendId = 0

function detachPreviousTasks() {
  let changed = false
  chatState.conversations.forEach((conversation) => {
    ;(conversation.messages || []).forEach((message) => {
      if (message && message.role === 'assistant' && message.status === 'thinking') {
        // Keep a backend task message alive so its eventual report can still
        // be merged into this message after another request is started.
        if (message.taskId) {
          message.taskDetached = true
          return
        }
        message.status = 'done'
        message.content = message.content || '\u4e0a\u4e00\u4e2a\u4efb\u52a1\u5df2\u8f6c\u5165\u540e\u53f0\u6267\u884c\uff0c\u5f53\u524d\u5bf9\u8bdd\u5df2\u5f00\u59cb\u65b0\u4efb\u52a1\u3002'
        message.thinking = ''
        message.taskDetached = true
        changed = true
      }
    })
  })
  if (changed) persist()
}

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
  uni.$on('chat-tabs-updated', onChatTabsUpdated)
})

onMounted(() => {
  initStore()
  scheduleBackendConversationSync()
  try {
    const info = uni.getSystemInfoSync()
    statusBarHeight.value = info.statusBarHeight || 0
  } catch (e) {
    statusBarHeight.value = 0
  }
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
        label: item.id === 'payroll' ? '计件工资' : String(item.label),
        prompt: String(item.prompt),
        enabled: item.enabled !== false
      }))
  }
}

function onChatTabsUpdated(config) {
  applyUiConfig(config)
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
  void refreshQuickPrompts()
  startQuickPromptSync()
  scheduleBackendConversationSync(1200)
  consumePendingTabPrompt()
  void refreshTopNotices()
  if (settlementNoticeTimer) clearInterval(settlementNoticeTimer)
  settlementNoticeTimer = setInterval(refreshTopNotices, 30000)
})
onHide(() => {
  resetVoiceState()
  stopQuickPromptSync()
  stopBackendConversationSync()
  if (settlementNoticeTimer) clearInterval(settlementNoticeTimer)
  settlementNoticeTimer = null
})
onUnload(() => {
  uni.$off('chat-tabs-updated', onChatTabsUpdated)
  resetVoiceState()
  stopQuickPromptSync()
  stopBackendConversationSync()
  if (settlementNoticeTimer) clearInterval(settlementNoticeTimer)
  settlementNoticeTimer = null
})

async function refreshSettlementNotices() {
  if (!isManagement.value) {
    settlementNotices.value = []
    autoSettlementNotice.value = null
    return
  }
  try {
    const rows = await getBackendRecentShiftSettlementNotifications(20)
    const dismissed = new Set(uni.getStorageSync('zjx_dismissed_settlement_notices') || [])
    const recentRows = (rows || [])
      .filter((item) => item && item.settlement_status === 'settled' && item.is_finalized)
      .filter((item) => !dismissed.has(`${item.shift_id}-${item.work_date}`))
      .sort((left, right) => settlementNoticeTimestamp(right) - settlementNoticeTimestamp(left))
      .slice(0, 7)
    settlementNotices.value = recentRows
    const latestAutoSettlement = settlementNotices.value.find((item) => item.auto_settled)
    if (latestAutoSettlement && (!autoSettlementNotice.value
      || settlementNoticeTimestamp(latestAutoSettlement) > settlementNoticeTimestamp(autoSettlementNotice.value))) {
      autoSettlementNotice.value = latestAutoSettlement
    }
  } catch (error) {
    console.warn('[settlement] notification refresh failed', error)
  }
}

function dismissedTopNoticeIds() {
  return new Set(uni.getStorageSync('zjx_dismissed_top_notices') || [])
}

async function refreshAttendanceNotices() {
  try {
    const dismissed = dismissedTopNoticeIds()
    const rows = await getBackendAttendanceNotices()
    attendanceNotices.value = (rows || [])
      .filter((item) => item && item.id && !dismissed.has(item.id))
  } catch (error) {
    console.warn('[attendance] notification refresh failed', error)
  }
}

async function refreshRegistrationNotices() {
  if (!isManagement.value) {
    registrationNotices.value = []
    return
  }
  try {
    const dismissed = dismissedTopNoticeIds()
    const rows = await getBackendPeople({ status: 'pending_review' })
    registrationNotices.value = (rows || [])
      .filter((item) => item && item.role === 'employee')
      .map((item) => ({
        id: `registration-${item.id}`,
        kind: 'registration',
        title: `新员工注册申请：${item.name || item.phone || '未命名员工'}`,
        message: `${item.phone || '--'} · ${formatNoticeTime(item.registered_at || item.created_at)}`,
        created_at: item.registered_at || item.created_at
      }))
      .filter((item) => !dismissed.has(item.id))
  } catch (error) {
    console.warn('[registration] notification refresh failed', error)
  }
}

async function refreshTopNotices() {
  await Promise.all([
    refreshAttendanceNotices(),
    refreshRegistrationNotices(),
    refreshSettlementNotices()
  ])
}

function noticeTimestamp(item) {
  if (!item || !item.created_at) return 0
  const timestamp = new Date(item.created_at).getTime()
  return Number.isNaN(timestamp) ? 0 : timestamp
}

function openTopNotice(notice) {
  if (notice && notice.kind === 'settlement' && notice.settlement) {
    void openSettlementDetails(notice.settlement)
  }
}

function dismissTopNotice(notice) {
  if (!notice) return
  if (notice.kind === 'settlement' && notice.settlement) {
    dismissSettlementNotice(notice.settlement)
    return
  }
  const dismissed = dismissedTopNoticeIds()
  dismissed.add(notice.id)
  uni.setStorageSync('zjx_dismissed_top_notices', [...dismissed].slice(-200))
  attendanceNotices.value = attendanceNotices.value.filter((item) => item.id !== notice.id)
  registrationNotices.value = registrationNotices.value.filter((item) => item.id !== notice.id)
}

function settlementNoticeTimestamp(item) {
  if (!item) return 0
  const candidates = [item.settled_at, item.finalizes_at, item.closed_at, item.work_date]
  for (const value of candidates) {
    if (!value) continue
    const timestamp = new Date(value).getTime()
    if (!Number.isNaN(timestamp)) return timestamp
  }
  return 0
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
  settlementExceptionReports.value = []
  try {
    const [report, exceptions] = await Promise.all([getBackendPayrollReport({ scope: 'day', workDate: notice.work_date, shiftId: notice.shift_id }), getBackendExceptionReports(notice.work_date, 'reported').catch(() => [])])
    settlementDetailRows.value = report && Array.isArray(report.rows) ? report.rows : []
    settlementExceptionReports.value = Array.isArray(exceptions) ? exceptions : []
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

function settlementLineLabel(row) {
  const value = String(row && (row.line_code || row.line_name) || '').trim()
  const match = value.toUpperCase().match(/^(?:LINE-)?([ABC])$/)
    || value.toUpperCase().match(/^产线([ABC])$/)
    || value.toUpperCase().match(/^([ABC])产线$/)
  return match ? `${match[1]}产线` : (value || '--')
}

function settlementPersonLabel(row) {
  const account = String(row && row.account || '').trim()
  const name = String(row && row.person_name || '').trim()
  return account || name || '--'
}

function settlementRoleLabel(role) {
  return { employee: '员工', manager: '管理员', planner: '计划调度员', system_admin: '系统管理员' }[role] || role || '--'
}

function settlementMethodLabel(row) {
  const notice = selectedSettlement.value || {}
  return (row && row.auto_settled) || notice.auto_settled ? '自动结算' : '手动结算'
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

function isDirectCheckinRequest(text) {
  const normalized = String(text || '').trim().replace(/[\s，。！？、,.!?]/g, '')
  if (!normalized || /(查询|记录|状态|历史|谁|几人|多少)/.test(normalized)) return false
  return /^(?:我)?(?:要|想|来)?(?:上班)?(?:签到|打卡)$/.test(normalized)
}

function isDirectCheckoutRequest(text) {
  const normalized = String(text || '').trim().replace(/[\s，。！？、,.!?]/g, '')
  if (!normalized || /(查询|记录|状态|历史|为什么|原因|规则|如何|怎么|怎样|能否|是否可以)/.test(normalized)) {
    return false
  }
  return /^(?:我)?(?:要|想|现在|立即|帮我|请帮我|进行|办理)?(?:下班)?(?:签退|退勤|打下班卡)$/.test(normalized)
}

function parseDirectLineSwitchRequest(text) {
  const normalized = String(text || '').trim().toUpperCase().replace(/[\s，。！？、,.!?]/g, '')
  if (!normalized || /(查询|记录|历史|为什么|原因|规则|如何|怎么|怎样|能否|是否可以)/.test(normalized)) return null
  if (!/(?:切换|更换)(?:到|至|为)?(?:产线|[AB])|换线|(?:换到|转到|调到|去)[AB]/.test(normalized)) return null
  if (/A[\/或和]B|B[\/或和]A/.test(normalized)) return { lineCode: '' }
  const target = normalized.match(/(?:切换|更换|换到|转到|调到|去)(?:到|至|为)?([AB])(?:产线|线)?/)
    || normalized.match(/([AB])(?:产线|线)/)
  return { lineCode: target ? target[1] : '' }
}

function openLineCheckinPicker(mode = 'checkin') {
  if (lineCheckinLoading.value) return
  const optionalLineRole = currentUser.value && ['admin', 'manager', 'planner', 'system_admin'].includes(currentUser.value.role)
  if (mode !== 'switch' && optionalLineRole && !currentUser.value.line) {
    lineSelectionMode.value = 'checkin'
    void confirmLineCheckin('')
    return
  }
  if (mode !== 'switch' && currentUser.value && currentUser.value.line === '\u5168\u90e8\u4ea7\u7ebf') {
    lineSelectionMode.value = 'checkin'
    void confirmLineCheckin('')
    return
  }
  lineSelectionMode.value = mode === 'switch' ? 'switch' : 'checkin'
  lineCheckinSelected.value = ''
  lineCheckinCompleted.value = false
  lineCheckinVisible.value = true
}

function closeLineCheckin() {
  if (lineCheckinLoading.value) return
  lineCheckinVisible.value = false
  lineCheckinSelected.value = ''
}

async function confirmLineCheckin(lineCode) {
  if (lineCheckinLoading.value) return
  const selected = String(lineCode || '').trim().toUpperCase()
  const optionalLineRole = currentUser.value && ['admin', 'manager', 'planner', 'system_admin'].includes(currentUser.value.role)
  const allLinesProfile = currentUser.value && currentUser.value.line === '\u5168\u90e8\u4ea7\u7ebf'
  if (!selected && !allLinesProfile && !(lineSelectionMode.value !== 'switch' && optionalLineRole && !currentUser.value?.line)) return
  lineCheckinSelected.value = selected
  lineCheckinLoading.value = true
  try {
    const location = await requestAgentLocation()
    const result = lineSelectionMode.value === 'switch'
      ? await switchBackendAttendanceLine(selected, location)
      : await checkInToBackend(location, allLinesProfile ? '' : selected)
    if (currentUser.value && currentUser.value.role === 'employee') {
      syncCurrentWorkLine(
        result && result.line_id != null
          ? { id: result.line_id, code: result.line_code || selected }
          : selected
      )
    }
    lineCheckinCompleted.value = true
    uni.showToast({ title: selected + '产线' + (lineSelectionMode.value === 'switch' ? '切换成功' : '签到成功'), icon: 'success' })
    void refreshAttendanceNotices()
  } catch (error) {
    uni.showToast({
      title: error.message || (lineSelectionMode.value === 'switch' ? '切换产线失败' : '上班签到失败'),
      icon: 'none'
    })
  } finally {
    lineCheckinLoading.value = false
  }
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

function shortDateFromText(message) {
  const compact = String(message || '').replace(/\s+/g, '')
  if (/\d+个月/.test(compact)) return null
  const numberTokens = compact.match(/\d+/g) || []
  if (numberTokens.length !== 1 || numberTokens[0].length > 2) return null
  const match = compact.match(/(?:^|[^0-9])([12][0-9]|3[01]|[1-9])(?:\u53f7|\u65e5)?(?=$|[^0-9])/)
  if (!match) return null
  const today = new Date()
  return parseReportDate(today.getFullYear(), today.getMonth() + 1, Number(match[1]))
}

function isShortDateFollowUp(message) {
  const compact = String(message || '').replace(/\s+/g, '')
  if (/^(?:20\d{2}年)?(?:[1-9]|1[0-2])月(?:[1-9]|[12]\d|3[01])(?:日|号)(?:的)?(?:数据|产量|工资|出勤|签到|不良品|系数|报表|情况|记录)?$/.test(compact)) return true
  return /^(?:\d{1,2}(?:\u53f7|\u65e5)?(?:-|~|\u81f3|\u5230)\d{1,2}(?:\u53f7|\u65e5)?(?:\u7684)?(?:\u6570\u636e|\u4ea7\u91cf|\u5de5\u8d44|\u51fa\u52e4|\u7b7e\u5230|\u4e0d\u826f\u54c1|\u7cfb\u6570|\u62a5\u8868|\u60c5\u51b5|\u8bb0\u5f55)?|(?:(?:20\d{2})\u5e74)?(?:[1-9]|1[0-2])\u6708(?:\u4efd)?(?:\u7684)?(?:\u6570\u636e|\u4ea7\u91cf|\u5de5\u8d44|\u51fa\u52e4|\u7b7e\u5230|\u4e0d\u826f\u54c1|\u7cfb\u6570|\u62a5\u8868|\u60c5\u51b5|\u8bb0\u5f55)?|\d{1,2}(?:\u53f7|\u65e5)?(?:\u7684)?(?:\u6570\u636e|\u4ea7\u91cf|\u5de5\u8d44|\u51fa\u52e4|\u7b7e\u5230|\u4e0d\u826f\u54c1|\u7cfb\u6570|\u62a5\u8868|\u60c5\u51b5|\u8bb0\u5f55)?|\u4eca\u5929|\u6628\u5929|\u524d\u5929|\u672c\u6708|\u5f53\u6708|\u4e0a\u6708|\u4e0a\u4e2a\u6708|\u4eca\u5e74|\u672c\u5e74)$/.test(compact)
}

function shortDateHint(message) {
  const compact = String(message || '').replace(/\s+/g, '')
  const today = new Date()
  if (/^\u4eca\u5929$/.test(compact)) return formatReportDate(today)
  if (/^\u6628\u5929$/.test(compact)) return formatReportDate(addReportDays(today, -1))
  if (/^\u524d\u5929$/.test(compact)) return formatReportDate(addReportDays(today, -2))
  const shortDate = shortDateFromText(compact)
  return shortDate ? formatReportDate(shortDate) : ''
}

function buildContextualPrompt(message, convId, agentOptions = {}) {
  const text = String(message || '').trim()
  if (!text || agentOptions.resumeTaskId || agentOptions.confirmedAction || !isShortDateFollowUp(text)) {
    return text
  }
  const memory = getShortTermMemory(convId)
  const previousUser = [...memory]
    .reverse()
    .find((item) => item && item.role === 'user' && item.content)
  const dateHint = shortDateHint(text)
  const dateRangeHint = productionDateRangeFromText(text)
  const previous = previousUser ? previousUser.content : ''
  const contextParts = [
    '[short-term conversation context]',
    previous ? `Previous user request: ${previous}` : '',
    `Current follow-up: ${text}`,
    dateHint ? `Interpret the date as ${dateHint}.` : '',
    dateRangeHint.scope === 'range'
      ? `Interpret the date range as ${dateRangeHint.startDate} to ${dateRangeHint.endDate}.`
      : '',
    previous ? 'Continue the previous data request and apply the follow-up date.' : 'Treat this as a date shorthand for the current data request.'
  ].filter(Boolean)
  return contextParts.join(' ')
}

function productionDateRangeFromText(message) {
  const text = String(message || '')
  const compact = text.replace(/\s+/g, '')
  const today = new Date()
  const followUpDate = text.match(/Interpret the date as (20\d{2}-\d{2}-\d{2})/i)
  if (followUpDate) return { scope: 'day', workDate: followUpDate[1] }
  const followUpRange = text.match(/Interpret the date range as (20\d{2}-\d{2}-\d{2}) to (20\d{2}-\d{2}-\d{2})/i)
  if (followUpRange) {
    return { scope: 'range', startDate: followUpRange[1], endDate: followUpRange[2] }
  }
  const dateMatches = [...text.matchAll(/(20\d{2})[.\-/年](\d{1,2})[.\-/月](\d{1,2})日?/g)]
    .map((match) => parseReportDate(match[1], match[2], match[3]))
    .filter(Boolean)
  if (dateMatches.length >= 2) {
    const [first, second] = dateMatches
    const start = first <= second ? first : second
    const end = first <= second ? second : first
    return { scope: 'range', startDate: formatReportDate(start), endDate: formatReportDate(end) }
  }

  const shortRange = compact.match(/(?:(20\d{2})年)?(?:(\d{1,2})月)?(\d{1,2})(?:日|号)?(?:-|~|至|到)(?:(20\d{2})年)?(?:(\d{1,2})月)?(\d{1,2})(?:日|号)?/)
  if (shortRange) {
    const startYear = Number(shortRange[1] || today.getFullYear())
    const startMonth = Number(shortRange[2] || today.getMonth() + 1)
    let endYear = Number(shortRange[4] || startYear)
    const endMonth = Number(shortRange[5] || startMonth)
    let start = parseReportDate(startYear, startMonth, shortRange[3])
    let end = parseReportDate(endYear, endMonth, shortRange[6])
    if (!shortRange[4] && shortRange[5] && end && start && end < start && endMonth < startMonth) {
      endYear += 1
      end = parseReportDate(endYear, endMonth, shortRange[6])
    }
    if (start && end) {
      if (end < start) [start, end] = [end, start]
      return { scope: 'range', startDate: formatReportDate(start), endDate: formatReportDate(end) }
    }
  }
  const monthDayMatch = compact.match(/(?:(20\d{2})年)?(\d{1,2})月(\d{1,2})(?:日|号)/)
  if (monthDayMatch) {
    const workDate = parseReportDate(
      monthDayMatch[1] || today.getFullYear(),
      monthDayMatch[2],
      monthDayMatch[3]
    )
    if (workDate) return { scope: 'day', workDate: formatReportDate(workDate) }
  }
  const fullMonthMatch = compact.match(/(?:(20\d{2})年)?(\d{1,2})月(?:份)?/)
  if (fullMonthMatch) {
    const year = Number(fullMonthMatch[1] || today.getFullYear())
    const month = Number(fullMonthMatch[2])
    if (month >= 1 && month <= 12) {
      return {
        scope: 'range',
        startDate: formatReportDate(new Date(year, month - 1, 1)),
        endDate: formatReportDate(new Date(year, month, 0))
      }
    }
  }
  if (dateMatches.length === 1) return { scope: 'day', workDate: formatReportDate(dateMatches[0]) }
  const shortDate = shortDateFromText(compact)
  if (shortDate) return { scope: 'day', workDate: formatReportDate(shortDate) }
  if (/前天/.test(compact)) return { scope: 'day', workDate: formatReportDate(addReportDays(today, -2)) }
  if (/昨天/.test(compact)) return { scope: 'day', workDate: formatReportDate(addReportDays(today, -1)) }
  if (/(去年|上一年)/.test(compact)) {
    return { scope: 'range', startDate: `${today.getFullYear() - 1}-01-01`, endDate: `${today.getFullYear() - 1}-12-31` }
  }
  if (/(今年|本年)/.test(compact)) {
    return { scope: 'range', startDate: `${today.getFullYear()}-01-01`, endDate: formatReportDate(today) }
  }
  if (/(最近|过去)(一年|1年)/.test(compact)) {
    return { scope: 'range', startDate: formatReportDate(new Date(today.getFullYear() - 1, today.getMonth() + 1, 1)), endDate: formatReportDate(today) }
  }
  if (/上周/.test(compact)) {
    const monday = addReportDays(today, -((today.getDay() + 6) % 7))
    return { scope: 'range', startDate: formatReportDate(addReportDays(monday, -7)), endDate: formatReportDate(addReportDays(monday, -1)) }
  }
  if (/(本周|这周)/.test(compact)) {
    return { scope: 'range', startDate: formatReportDate(addReportDays(today, -((today.getDay() + 6) % 7))), endDate: formatReportDate(today) }
  }
  if (/(最近|过去)(一周|1周|7天)/.test(compact)) {
    return { scope: 'range', startDate: formatReportDate(addReportDays(today, -6)), endDate: formatReportDate(today) }
  }
  if (/(上月|上个月)/.test(compact)) {
    const start = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    const end = new Date(today.getFullYear(), today.getMonth(), 0)
    return { scope: 'range', startDate: formatReportDate(start), endDate: formatReportDate(end) }
  }
  if (/(本月|这个月)/.test(compact)) {
    return { scope: 'range', startDate: formatReportDate(new Date(today.getFullYear(), today.getMonth(), 1)), endDate: formatReportDate(today) }
  }
  const monthMatch = compact.match(/(?:最近|过去)?(\d+)个月/)
  if (monthMatch) {
    const months = Number(monthMatch[1]) || 1
    const start = new Date(today.getFullYear(), today.getMonth() - months + 1, 1)
    return { scope: 'range', startDate: formatReportDate(start), endDate: formatReportDate(today) }
  }
  return { scope: 'day', workDate: formatReportDate(today) }
}

function isDefectReportQuery(message) {
  if (!isManagement.value) return false
  const compact = String(message || '').replace(/\s+/g, '')
  return /(不良品|加工不良|来件不良)/.test(compact)
    && !/(销核|核销|新增|创建|录入|登记|上报)/.test(compact)
}

async function directDefectReportQuery(message) {
  if (!isDefectReportQuery(message)) return null
  const dateQuery = productionDateRangeFromText(message)
  const compact = String(message || '').replace(/\s+/g, '').toUpperCase()
  const query = dateQuery.scope === 'range'
    ? { startDate: dateQuery.startDate, endDate: dateQuery.endDate, status: 'open' }
    : { recordedDate: dateQuery.workDate, status: 'open' }
  const hasProcessing = /加工不良/.test(compact)
  const hasIncoming = /来件不良/.test(compact)
  if (hasProcessing && !hasIncoming) query.kind = 'processing'
  if (hasIncoming && !hasProcessing) query.kind = 'incoming'

  const lineMatch = compact.match(/(?:产线|生产线)\s*([ABC])|([ABC])(?:产线|生产线)/)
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

  const records = await getBackendDefects(query)
  const rows = Array.isArray(records) ? records : []
  const processing = rows.filter((row) => row && row.kind === 'processing')
  const incoming = rows.filter((row) => row && row.kind === 'incoming')
  const total = (items) => items.reduce((sum, row) => (
    sum + Number(row.remaining_quantity || row.quantity || 0)
  ), 0)
  return {
    scope: dateQuery.scope,
    work_date: dateQuery.workDate || null,
    start_date: dateQuery.startDate || dateQuery.workDate,
    end_date: dateQuery.endDate || dateQuery.workDate,
    records: rows,
    processing_records: processing,
    incoming_records: incoming,
    processing_total: total(processing),
    incoming_total: total(incoming),
    total_defect_quantity: total(rows),
    total_record_count: rows.length,
    can_write_off: true
  }
}

function isProductionReportQuery(message) {
  const text = String(message || '').replace(/\s+/g, '')
  return /(产量|产出|生产数量|完成件数)/.test(text)
    && !/(排产|计划|工资|单价|系数|不良)/.test(text)
}

async function directProductionReportQuery(message) {
  if (!isManagement.value || !isProductionReportQuery(message)) return null
  const compact = String(message || '').replace(/\s+/g, '').toUpperCase()
  const lineMatch = compact.match(/(?:产线|生产线)\s*([ABC])|([ABC])(?:产线|生产线)/)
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

async function getCompleteProductionReport(query) {
  const report = await getBackendProductionReport(query)
  if (query.scope !== 'range' || !query.startDate || !query.endDate) return report

  const dates = []
  const [startYear, startMonth, startDay] = query.startDate.split('-').map(Number)
  const [endYear, endMonth, endDay] = query.endDate.split('-').map(Number)
  let currentDate = new Date(startYear, startMonth - 1, startDay)
  const finalDate = new Date(endYear, endMonth - 1, endDay)
  while (currentDate <= finalDate && dates.length <= 366) {
    dates.push(formatReportDate(currentDate))
    currentDate = addReportDays(currentDate, 1)
  }
  if (dates.length > 366 || !dates.length) return report

  const dailyRows = Array.isArray(report.daily_rows) ? report.daily_rows : []
  const productRows = Array.isArray(report.product_rows) ? report.product_rows : []
  const dailyDates = new Set(dailyRows.map((row) => String(row.work_date || '').slice(0, 10)))
  const datedProductRows = productRows.map((row) => ({
    ...row,
    work_date: String(row.work_date || '').slice(0, 10)
  }))
  const productDatesByLine = new Set(datedProductRows
    .filter((row) => row.work_date)
    .map((row) => `${row.work_date}|${row.line_id}`))
  const hasUncoveredProduction = dailyRows.some((row) => (
    Number(row.quantity || 0) > 0
    && !productDatesByLine.has(`${String(row.work_date || '').slice(0, 10)}|${row.line_id}`)
  ))
  const dailyDataComplete = dates.every((workDate) => dailyDates.has(workDate))
    && !hasUncoveredProduction
  if (dailyDataComplete) return report

  const dailyReports = []
  for (let index = 0; index < dates.length; index += 10) {
    const batch = dates.slice(index, index + 10)
    dailyReports.push(...await Promise.all(batch.map((workDate) => (
      getBackendProductionReport({ scope: 'day', workDate, lineId: query.lineId })
    ))))
  }
  const mergedDailyRows = []
  const mergedProductRows = []
  const totalsByLine = new Map()
  dailyReports.forEach((dailyReport, index) => {
    const workDate = dates[index]
    ;(Array.isArray(dailyReport.rows) ? dailyReport.rows : []).forEach((row) => {
      const datedRow = { ...row, work_date: workDate }
      mergedDailyRows.push(datedRow)
      const aggregate = totalsByLine.get(row.line_id) || {
        ...row,
        quantity: 0,
        estimated_piece_amount: 0
      }
      aggregate.quantity += Number(row.quantity || 0)
      aggregate.estimated_piece_amount += Number(row.estimated_piece_amount || 0)
      totalsByLine.set(row.line_id, aggregate)
    })
    ;(Array.isArray(dailyReport.product_rows) ? dailyReport.product_rows : []).forEach((row) => {
      mergedProductRows.push({ ...row, work_date: workDate })
    })
  })

  return {
    ...report,
    scope: 'range',
    work_date: null,
    start_date: query.startDate,
    end_date: query.endDate,
    rows: [...totalsByLine.values()],
    daily_rows: mergedDailyRows,
    product_rows: mergedProductRows,
    total_quantity: mergedDailyRows.reduce((sum, row) => sum + Number(row.quantity || 0), 0),
    total_estimated_piece_amount: mergedDailyRows.reduce(
      (sum, row) => sum + Number(row.estimated_piece_amount || 0),
      0
    )
  }
}

async function normalizeRangeProductionReply(reply, requestText) {
  if (replyRequiresAnalysis(reply)) return reply
  if (!reply || !reply.productionReport || !isProductionReportQuery(requestText)) return reply
  const dateQuery = productionDateRangeFromText(requestText)
  if (dateQuery.scope !== 'range') return reply
  try {
    const query = await directProductionReportQuery(requestText) || dateQuery
    const report = await getCompleteProductionReport(query)
    report.requested_line_id = query.lineId || null
    report.requested_line_name = query.requestedLineName || ''
    reply.productionReport = report
  } catch (error) {
    // Keep the AI response available when the optional report refresh fails.
    console.warn('Failed to normalize range production report', error)
  }
  return reply
}

function replyRequiresAnalysis(reply) {
  return (Array.isArray(reply && reply.taskEvents) ? reply.taskEvents : []).some((event) => {
    const goal = event && event.detail && event.detail.task_goal
    return !!(goal && (goal.analysis_required || goal.answer_mode === 'analysis'))
  })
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

function isOpenProductReceiptRequest(message) {
  const text = String(message || '').replace(/\s+/g, '')
  return /^(?:我要|我想|打开|进入|去|进行)?(?:产品)?入库(?:页面|界面|管理)?$/.test(text)
}

function profitLossDateParams(message) {
  return parseShiftProfitLossDateParams(message)
}

function isOpenShiftProfitLossRequest(message) {
  const text = String(message || '').replace(/\s+/g, '')
  return /(班次)?盈亏|利润|亏损/.test(text) && !/(设置|修改|删除|计算规则)/.test(text)
}

async function directProductionPlanReportQuery(message) {
  if (!isManagement.value || !isProductionPlanReportQuery(message)) return null
  const compact = String(message || '').replace(/\s+/g, '').toUpperCase()
  const lineMatch = compact.match(/(?:产线|生产线)\s*([ABC])|([ABC])(?:产线|生产线)/)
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
    && !/(继续(签到|签退)|帮忙(签到|签退)|办理.+考勤)/.test(compact)
}

async function directAttendanceReportQuery(message) {
  if (!isAttendanceReportQuery(message)) return null
  const compact = String(message || '').replace(/\s+/g, '').toUpperCase()
  const query = productionDateRangeFromText(message)
  const lineMatch = compact.match(/(?:产线|生产线)\s*([ABC])|([ABC])(?:产线|生产线)/)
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
  const accountMatch = compact.match(/(?:账号|账户|员工账号)[:：\s]*([A-Z0-9_-]{2,})/)
  if (accountMatch) query.personAccount = accountMatch[1]
  if (/(已签到|签到完成)/.test(String(message || ''))) query.attendanceStatus = 'checked_in'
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
  const lineMatch = compact.match(/(?:产线|生产线)\s*([ABC])|([ABC])(?:产线|生产线)/)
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
  const lineMatch = compact.match(/(?:产线|生产线)\s*([ABC])|([ABC])(?:产线|生产线)/)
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
    .filter((person) => person && person.name)
    .sort((left, right) => String(right.name).length - String(left.name).length)
    .find((person) => compact.includes(String(person.name).toUpperCase()))
  if (matchedPerson) query.personName = matchedPerson.name
  const accountMatch = compact.match(/(?:账号|账户|员工账号)[:：\s]*([A-Z0-9_-]{3,})/)
  if (accountMatch) query.personAccount = accountMatch[1]
  return { ...query, peopleSnapshot: candidates }
}

function hasInlineReport(reply) {
  return !!(
    reply.productionReport
    || reply.productionPlanReport
    || reply.attendanceReport
    || reply.defectReport
    || reply.payrollReport
    || reply.workerWageReport
    || reply.shiftProfitLossReport
    || reply.personalWageReport
    || reply.coefficientReport
    || reply.auditReport
    || reply.shiftSettlementReport
    || reply.materialIssueReport
    || reply.warehouseReceiptReport
    || (Array.isArray(reply.cards) && reply.cards.length)
  )
}

async function hydrateInlineReportAction(reply, requestText) {
  const action = reply && reply.uiAction
  if (!action || action.name !== 'open_report_dialogs') return reply

  const reports = new Set(Array.isArray(action.arguments && action.arguments.reports)
    ? action.arguments.reports.map((item) => String(item))
    : [])
  if (isProductionReportQuery(requestText)) reports.add('production_summary')
  if (isWorkerWageReportQuery(requestText)) reports.add('payroll_report')
  const productionDateQuery = productionDateRangeFromText(requestText)

  const requests = []
  if (reports.has('production_summary') && !reply.productionReport) {
    requests.push((async () => {
      const query = await directProductionReportQuery(requestText) || productionDateQuery
      const report = await getCompleteProductionReport(query)
      report.requested_line_id = query.lineId || null
      report.requested_line_name = query.requestedLineName || ''
      reply.productionReport = report
    })())
  }
  if (reports.has('payroll_report') && !reply.workerWageReport && !reply.payrollReport) {
    requests.push((async () => {
      const query = await directWorkerWageReportQuery(requestText) || productionDateRangeFromText(requestText)
      reply.workerWageReport = await getBackendWorkerWageReport(query)
    })())
  }

  await Promise.all(requests)
  reply.uiAction = null
  if (hasInlineReport(reply)) reply.text = '报表已在当前对话中生成。'
  return reply
}

async function send(preset, agentOptions = {}) {
  const text = promptText(preset) || promptText(inputText.value)
  if (!text) return
  const fixedReportRequest = agentOptions.fixedReport === true
  const directCheckoutRequest = !agentOptions.resumeTaskId
    && !agentOptions.confirmedAction
    && isDirectCheckoutRequest(text)
  if (directCheckoutRequest) {
    closeLineCheckin()
  }
  const lineSwitchRequest = isEmployee.value
    && !agentOptions.resumeTaskId
    && !agentOptions.confirmedAction
    ? parseDirectLineSwitchRequest(text)
    : null
  if (lineSwitchRequest) {
    inputText.value = ''
    openLineCheckinPicker('switch')
    if (lineSwitchRequest.lineCode) {
      await confirmLineCheckin(lineSwitchRequest.lineCode)
    }
    return
  }
  if (!agentOptions.resumeTaskId && !agentOptions.confirmedAction && isDirectCheckinRequest(text)) {
    inputText.value = ''
    openLineCheckinPicker()
    return
  }
  const sendId = ++latestSendId
  detachPreviousTasks()
  inputText.value = ''
  sending.value = true

  if (!chatState.conversations.find((x) => x.id === chatState.currentId)) {
    createConversation()
  }
  const convId = chatState.currentId
  const requestText = buildContextualPrompt(text, convId, agentOptions)

  appendMessage(convId, {
    id: 'm' + Date.now(),
    role: 'user',
    content: text,
    backendContent: requestText !== text ? requestText : '',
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
    if (directCheckoutRequest) {
      const attendance = await checkOutFromBackend(await requestAgentLocation())
      const checkedOutAt = attendance && attendance.check_out_at
        ? formatNoticeTime(attendance.check_out_at)
        : ''
      updateMessage(convId, aiId, {
        status: 'done',
        content: checkedOutAt ? `签退成功，签退时间：${checkedOutAt}` : '签退成功。',
        backend: true
      })
      persist()
      uni.showToast({ title: '签退成功', icon: 'success' })
      void refreshAttendanceNotices()
      return
    }
    const shouldOpenProductReceipt = fixedReportRequest
      && !agentOptions.resumeTaskId
      && !agentOptions.confirmedAction
      && isManagement.value
      && isOpenProductReceiptRequest(text)
    if (shouldOpenProductReceipt) {
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已打开产品入库。',
        backend: true
      })
      persist()
      if (sendId === latestSendId) {
        setTimeout(() => uni.navigateTo({ url: '/agent/pages/product-receipts/product-receipts' }), 120)
      }
      return
    }
    const shouldOpenProductionPlan = fixedReportRequest
      && !agentOptions.resumeTaskId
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
      if (sendId === latestSendId) {
        setTimeout(() => uni.navigateTo({ url: '/agent/pages/production-plan-release/production-plan-release' }), 120)
      }
      return
    }
    const shouldContinueShiftProfitLoss = isShiftProfitLossDateFollowUp(text)
      && hasShiftProfitLossContext(getShortTermMemory(convId))
    const shouldOpenShiftProfitLoss = fixedReportRequest
      && !agentOptions.resumeTaskId
      && !agentOptions.confirmedAction
      && isManagement.value
      && (isOpenShiftProfitLossRequest(text) || shouldContinueShiftProfitLoss)
    if (shouldOpenShiftProfitLoss) {
      const dates = profitLossDateParams(text)
      const report = await getBackendShiftProfitLoss(dates)
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已生成班次盈亏表。',
        backend: true,
        shiftProfitLossReport: report
      })
      persist()
      return
    }
    const planQuery = (fixedReportRequest && !agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directProductionPlanReportQuery(requestText)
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
    const attendanceQuery = (fixedReportRequest && !agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directAttendanceReportQuery(requestText)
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
    const defectReport = (fixedReportRequest && !agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directDefectReportQuery(requestText)
      : null
    if (defectReport) {
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已生成不良品明细和汇总表。',
        backend: true,
        defectReport
      })
      persist()
      return
    }
    const coefficientQuery = (fixedReportRequest && !agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directCoefficientReportQuery(requestText)
      : null
    if (coefficientQuery) {
      const { peopleSnapshot, ...reportQuery } = coefficientQuery
      const report = await getBackendPeopleCoefficients(reportQuery)
      if (Array.isArray(peopleSnapshot) && Array.isArray(report?.records)) {
        const peopleById = new Map(peopleSnapshot.map((person) => [String(person?.id), person]))
        report.records = report.records.map((row) => {
          const person = peopleById.get(String(row.person_id))
          return {
            ...row,
            workstation_name: row.workstation_name
              || row.workstation
              || person?.workstation_name
              || person?.workstation
              || person?.default_workstation_name
              || person?.default_workstation
              || '--'
          }
        })
      }
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已生成工资系数表。',
        backend: true,
        coefficientReport: report
      })
      persist()
      return
    }
    const workerWageQuery = (fixedReportRequest && !agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directWorkerWageReportQuery(requestText)
      : null
    if (workerWageQuery) {
      const report = await getBackendWorkerWageReport(workerWageQuery)
      updateMessage(convId, aiId, {
        status: 'done',
        content: '已生成计件工资明细表。',
        backend: true,
        workerWageReport: report
      })
      persist()
      return
    }
    const productionQuery = (fixedReportRequest && !agentOptions.resumeTaskId && !agentOptions.confirmedAction)
      ? await directProductionReportQuery(requestText)
      : null
    if (productionQuery) {
      const report = await getCompleteProductionReport(productionQuery)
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
      const currentAssistantMessage = chatState.conversations
        .find((item) => item.id === convId)
        ?.messages.find((message) => message.id === aiId)
      // Keep the task id even when a backend snapshot uses task_id or omits it.
      const taskId = snapshot.public_id
        || snapshot.task_id
        || currentAssistantMessage?.taskId
        || agentOptions.resumeTaskId
        || null
      updateMessage(convId, aiId, {
        status: ['waiting_input', 'waiting_confirmation', 'paused', 'completed', 'failed', 'cancelled'].includes(status)
          ? 'streaming'
          : 'thinking',
        taskId,
        taskStatus: status,
        taskEvents: Array.isArray(snapshot.events) && snapshot.events.length
          ? snapshot.events
          : (currentAssistantMessage?.taskEvents || [])
      })
      persist()
      if (sendId === latestSendId) scrollToBottom()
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
    const reply = await sendAgentMessage(requestText, taskOptions)
    await normalizeRangeProductionReply(reply, requestText)
    await hydrateInlineReportAction(reply, requestText)
    if (reply.shiftSettlementReport) {
      const settlementDate = reply.shiftSettlementReport.work_date || reply.shiftSettlementReport.start_date
      if (settlementDate) {
        const currentReport = await getBackendPayrollReport({ scope: 'day', workDate: settlementDate }).catch(() => null)
        if (currentReport) {
          reply.payrollReport = currentReport
          reply.shiftSettlementReport = null
        }
      }
    }
    for (const report of [reply.payrollReport, reply.shiftSettlementReport]) {
      if (!report) continue
      const reportDate = report.work_date || report.shifts?.[0]?.work_date || report.rows?.[0]?.work_date
      if (!reportDate) continue
      report.exception_report_entries = await getBackendExceptionReports(reportDate, 'reported').catch(() => [])
    }
    if (currentConversation && reply.conversationId) currentConversation.backendConversationId = reply.conversationId
    // The realtime callback can receive the task id before the final response.
    // Keep that id when the response omits it so confirmation can resume the
    // existing task instead of starting a new one.
    const currentAssistantMessage = chatState.conversations
      .find((item) => item.id === convId)
      ?.messages.find((message) => message.id === aiId)
    const replyTaskId = reply.taskId || currentAssistantMessage?.taskId || null
    const replyTaskStatus = reply.taskStatus || currentAssistantMessage?.taskStatus || null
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
      shiftProfitLossReport: reply.shiftProfitLossReport || null,
      personalWageReport: reply.personalWageReport || null,
      coefficientReport: reply.coefficientReport || null,
      auditReport: reply.auditReport || null,
      shiftSettlementReport: reply.shiftSettlementReport || null,
      materialIssueReport: reply.materialIssueReport || null,
      warehouseReceiptReport: reply.warehouseReceiptReport || null,
      retrievedContext: reply.retrievedContext || [],
      sources: reply.sources || [],
      pendingConfirmation: reply.pendingConfirmation || null,
      taskId: replyTaskId,
      taskStatus: replyTaskStatus,
      uiAction: reply.uiAction || null,
      taskEvents: reply.taskEvents || []
    })
    persist()
    if (reply.uiAction && reply.uiAction.name !== 'open_report_dialogs' && sendId === latestSendId) {
      handleUiAction(reply.uiAction)
    }
  } catch (e) {
    updateMessage(convId, aiId, {
      status: 'done',
      content: (reply0(convId, aiId) || '') + '请求失败：' + (e.message || '未知错误')
    })
    persist()
  } finally {
    if (sendId === latestSendId) {
      sending.value = false
      scrollToBottom()
    }
  }
}

function handleUiAction(action) {
  if (!action || !action.name) return
  if (action.name === 'open_report_dialogs') return
  const tab = action.arguments && (action.arguments.tab || action.arguments.page)
  // 报表页签统一打开独立页面，避免在聊天消息中嵌入表格。
  if (tab === 'shift_profit_loss' || tab === 'shift-profit-loss') {
    uni.navigateTo({ url: '/agent/pages/shift-profit-loss/shift-profit-loss' })
    return
  }
  const managementPages = {
    'line-shift-settings': '/agent/pages/line-settings/line-settings',
    'people-management': '/agent/pages/users/users',
    'person-registration': '/agent/pages/person-entry/person-entry',
    'production-plans': '/agent/pages/production-plan-release/production-plan-release',
    'adjustment-order': '/agent/pages/adjustment-order/adjustment-order',
    'adjustment_order': '/agent/pages/adjustment-order/adjustment-order',
    'product-import': '/agent/pages/product-management/product-management',
    'product-management': '/agent/pages/product-management/product-management',
    'product_receipt': '/agent/pages/product-receipts/product-receipts',
    'product-receipt': '/agent/pages/product-receipts/product-receipts',
    'payroll-rules': '/agent/pages/wage-settings/wage-settings',
    'defects': '/agent/pages/defects/defects',
    'exception-reports': '/agent/pages/exception-reports/exception-reports',
    'exception_reports': '/agent/pages/exception-reports/exception-reports',
    'warehouse-receipts': '/agent/pages/warehouse-receipts/warehouse-receipts',
    'shift-settlement': '/agent/pages/shift-settlement/shift-settlement',
    'feedback': '/agent/pages/feedback/feedback',
    'checkin-settings': '/agent/pages/checkin-settings/checkin-settings'
  }
  let url = ''
  if (action.name === 'open_interface_settings') url = '/agent/pages/api-settings/api-settings'
  if (action.name === 'open_emergency_production_plan_dialog') url = '/agent/pages/production-plan/production-plan'
  if (action.name === 'open_management_dialog') url = managementPages[tab] || ''
  if (!url) return
  uni.navigateTo({ url })
}

function sendFixedPrompt(prompt, requestSource = 'chat_tab', promptId = '') {
  return send(prompt, {
    fixedReport: true,
    requestSource,
    promptId: String(promptId || '')
  })
}

function reply0(convId, msgId) {
  const c = chatState.conversations.find((x) => x.id === convId)
  if (!c) return ''
  const m = c.messages.find((x) => x.id === msgId)
  return m ? m.content : ''
}

function copyMessageToInput(message) {
  const content = promptText(message && message.content)
  if (!content) return
  inputText.value = content
  uni.showToast({ title: '已复制到对话框', icon: 'none' })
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
    title: '鍒犻櫎瀵硅瘽',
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
  if (id !== 'attendance_check_in' && id !== 'attendance_switch_line') {
    closeLineCheckin()
  }
  if (id === 'attendance_check_in') {
    openLineCheckinPicker()
    return
  }
  if (id === 'attendance_check_out') {
    send(prompt || '签退')
    return
  }
  if (id === 'attendance_switch_line') {
    openLineCheckinPicker('switch')
    return
  }
  if (id === 'more') {
    uni.navigateTo({ url: '/agent/pages/report-more/report-more' })
    return
  }
  if (id === 'adjustment_order') {
    uni.navigateTo({ url: '/agent/pages/adjustment-order/adjustment-order' })
    return
  }
  if (id === 'shift_profit_loss' || id === 'shift-profit-loss') {
    uni.navigateTo({ url: '/agent/pages/shift-profit-loss/shift-profit-loss' })
    return
  }
  if (id === 'exception_reports' || id === 'exception-reports') {
    uni.navigateTo({ url: '/agent/pages/exception-reports/exception-reports' })
    return
  }
  if (id === 'defects' || id === 'defect-report') {
    uni.navigateTo({ url: '/agent/pages/defects/defects' })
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
  if (prompt) sendFixedPrompt(prompt, 'chat_tab', id)
}

function confirmModification(message) {
  const pending = message && message.pendingConfirmation
  if (!pending) return
  const taskId = message.taskId || null
  const confirmedAction = {
    tool_name: pending.tool_name || pending.toolName,
    arguments: pending.arguments || {}
  }
  message.pendingConfirmation = null
  persist()
  send(pending.action_label || pending.actionLabel || '纭淇敼', {
    resumeTaskId: taskId,
    allowDbWrite: true,
    confirmedAction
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
      ? '杩愯 AppID: ' + account.miniProgram.appId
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
      content: voiceSupportMessage || '请使用微信真机预览并允许麦克风权限。',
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
  background: #ffffff;
  border-bottom: 1rpx solid #f0f1f3;
  display: flex;
  align-items: center;
  box-sizing: content-box;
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
  min-width: 0;
  height: 96rpx;
  text-align: center;
  font-size: 28rpx;
  line-height: 96rpx;
  font-weight: 500;
  color: #1a1a1a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  word-break: keep-all;
}

.settlement-notice { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; margin: 10rpx 20rpx 0; padding: 14rpx 18rpx; border-radius: 10rpx; background: #eef8f6; color: #145f59; }
.notice-attendance_late, .notice-attendance_no_check_out { background: #fff7e6; color: #8a5400; }
.notice-registration { background: #eef4ff; color: #2456a6; }
.notice-copy { display: flex; flex-direction: column; min-width: 0; }
.notice-title { font-size: 23rpx; font-weight: 600; line-height: 1.4; white-space: normal; overflow-wrap: anywhere; }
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
.detail-period { margin-top: 14rpx; color: #56616f; font-size: 21rpx; line-height: 1.5; }
.detail-table-wrap { width: 100%; max-height: 62vh; margin-top: 18rpx; border: 1rpx solid #e7eaee; border-radius: 8rpx; }
.detail-table { min-width: 1660rpx; }
.detail-row { display: grid; grid-template-columns: 110rpx 220rpx 190rpx 190rpx 110rpx 110rpx 120rpx 140rpx 190rpx 140rpx; min-height: 68rpx; border-bottom: 1rpx solid #edf0f2; }
.detail-row text { display: flex; align-items: center; min-width: 0; padding: 10rpx; box-sizing: border-box; color: #4e5969; font-size: 19rpx; white-space: normal; overflow: visible; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35; }
.detail-row-head text { background: #f6f7f9; color: #1f2937; font-weight: 600; }
.detail-exceptions{margin-top:16rpx;padding:16rpx;border-radius:8rpx;background:#fff7e6;color:#7a4d13}.detail-exception-title{margin-bottom:8rpx;font-size:23rpx;font-weight:700}.detail-exception-item{padding:5rpx 0;font-size:20rpx;line-height:1.5;overflow-wrap:anywhere;word-break:break-word}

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
  flex-shrink: 0;
}

.mode-row {
  display: block;
  width: 100%;
  height: 68rpx;
  flex: 0 0 auto;
  overflow: hidden;
  margin-bottom: 24rpx;
  box-sizing: border-box;
}

.mode-content {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 9rpx;
  height: 68rpx;
  width: max-content;
  min-width: max-content;
  padding-right: 4rpx;
  box-sizing: border-box;
  white-space: nowrap;
}

.tab-item {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  flex: 0 0 auto;
  height: 68rpx;
  background: #f4f5f6;
  border-radius: 999rpx;
  min-height: 68rpx;
  box-sizing: border-box;
  padding: 10rpx 14rpx;
  color: #656b74;
  font-size: 23rpx;
  line-height: 32rpx;
  white-space: nowrap;
  word-break: keep-all;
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

