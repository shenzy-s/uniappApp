<template>
  <view v-if="supported" :class="['outsource-interaction', riskClass]">
    <view class="interaction-head">
      <view>
        <text class="interaction-title">{{ interactionTitle }}</text>
        <text v-if="interactionMessage" class="interaction-message">{{ interactionMessage }}</text>
      </view>
      <text class="interaction-risk">{{ riskLabel }}</text>
    </view>

    <view v-if="summaryItems.length" class="interaction-summary">
      <view v-for="(item, index) in summaryItems" :key="`${item.label}-${index}`">
        <text>{{ item.label }}</text>
        <text>{{ displayValue(item.value) }}</text>
      </view>
    </view>

    <view v-if="!enabled" class="interaction-state error">当前账号没有委外采购操作权限。</view>
    <view v-else-if="!sessionId" class="interaction-state">当前会话尚未加载，暂不能提交。</view>

    <view v-if="isAward" class="interaction-actions">
      <button class="primary" :disabled="!canSubmit" @click="openAwardApproval">
        {{ source.submitLabel || source.submit_label || '提交委外下单审批' }}
      </button>
    </view>
    <view v-else-if="isScheduling && options.length" class="interaction-options">
      <button
        v-for="(option, index) in options"
        :key="`${option.value}-${index}`"
        :disabled="!canSubmit"
        @click="submitScheduling(option.value)"
      >
        <text>{{ option.label || option.value }}</text>
        <text v-if="option.description">{{ option.description }}</text>
      </button>
    </view>
    <view v-else-if="isScheduling" class="interaction-actions">
      <button class="primary" :disabled="!canSubmit" @click="submitScheduling(true)">
        {{ source.submitLabel || source.submit_label || '确认提交' }}
      </button>
    </view>

    <text class="interaction-foot">提交后由 Agent 后端和 ERP/排产服务再次校验权限。</text>
    <text v-if="submitError" class="interaction-error">{{ submitError }}</text>

    <uni-popup ref="awardPopup" type="bottom" :is-mask-click="!submitting">
      <view class="award-popup">
        <view class="award-head">
          <view>
            <text>提交委外下单审批</text>
            <text>采购主管审批后继续按 ERP 正式流程流转。</text>
          </view>
          <button :disabled="submitting" @click="closeAwardApproval">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="award-scroll">
          <view class="award-summary">
            <view><text>项目</text><text>{{ awardValue('projectNo') || '-' }}</text></view>
            <view><text>加工商</text><text>{{ awardValue('supplierName') || '-' }}</text></view>
            <view><text>单价</text><text>{{ awardUnitPrice }}</text></view>
            <view><text>承诺交期</text><text>{{ awardDeliveryDate || '-' }}</text></view>
          </view>

          <view v-if="configLoading" class="award-state">正在读取审批流程...</view>
          <view v-else-if="configError && !approvalNodes.length" class="award-state error">{{ configError }}</view>
          <view v-else class="award-flow">
            <view v-if="configError" class="award-state error">{{ configError }}</view>
            <view v-for="node in approvalNodes" :key="nodeCode(node)" class="award-node">
              <view class="award-marker"></view>
              <view class="award-node-main">
                <text class="award-node-title">{{ nodeName(node) }}</text>
                <text class="award-node-help">{{ nodeSelectable(node) ? '请选择本节点审批人' : '按流程角色自动匹配' }}</text>
                <picker
                  v-if="nodeSelectable(node)"
                  :range="candidateNames(node)"
                  :value="candidateIndex(node)"
                  :disabled="submitting || !candidateUsers(node).length"
                  @change="selectCandidate(node, $event)"
                >
                  <view :class="['person-picker', !candidateUsers(node).length ? 'disabled' : '']">
                    <view>
                      <text>{{ selectedCandidateLabel(node) }}</text>
                      <text>{{ candidateMeta(selectedCandidate(node)) || nodeName(node) }}</text>
                    </view>
                    <text>{{ candidateUsers(node).length ? '更换' : '暂无可选人员' }}</text>
                  </view>
                </picker>
                <view v-else class="auto-match">由系统根据流程角色自动分配</view>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="award-actions">
          <button :disabled="submitting" @click="closeAwardApproval">取消</button>
          <button class="submit" :disabled="submitting || configLoading || !approvalNodes.length" @click="submitAwardApproval">
            {{ submitting ? '提交中...' : '提交委外下单审批' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { API_CODE_SUCCESS } from '../../constants/app'
import { entrustInquiryApi } from '../../api/entrust/inquiry'
import { outsourceScopeApi } from '../../api/purchase/outsourceScope'
import { useToast } from '../../hooks/useToast'

const props = defineProps({
  interaction: {
    type: Object,
    default: () => ({})
  },
  sessionId: {
    type: String,
    default: ''
  },
  enabled: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['session-updated', 'submitted'])
const toast = useToast()
const awardPopup = ref(null)
const submitting = ref(false)
const submitError = ref('')
const configLoading = ref(false)
const configError = ref('')
const launchConfig = ref({})
const selectedApprovers = ref({})

const source = computed(() => record(props.interaction))
const actionType = computed(() => text(source.value.actionType || source.value.action_type || source.value.type))
const isAward = computed(() => actionType.value === 'outsource.award.confirm')
const isScheduling = computed(() => ['scheduling.outsource.select', 'scheduling.outsource.confirm'].includes(actionType.value))
const supported = computed(() => isAward.value || isScheduling.value)
const canSubmit = computed(() => props.enabled && Boolean(props.sessionId) && !submitting.value)
const interactionTitle = computed(() => text(source.value.title, isAward.value ? '委外定标确认' : '委外交互确认'))
const interactionMessage = computed(() => text(source.value.message || source.value.description))
const options = computed(() => list(source.value.options))
const values = computed(() => record(source.value.values || source.value.draftData || source.value.draft_data))
const awardUnitPrice = computed(() => formatUnitPrice(awardValue('unitPrice')))
const awardDeliveryDate = computed(() => text(
  awardValue('promisedDeliveryDate') ||
  awardValue('quoteDeliveryDate') ||
  awardValue('deliveryDate')
).slice(0, 10))
const summaryItems = computed(() => {
  if (isAward.value) {
    return [
      { label: '项目号', value: awardValue('projectNo') },
      { label: '单价', value: awardUnitPrice.value },
      { label: '承诺交期', value: awardDeliveryDate.value },
      { label: '加工商', value: awardValue('supplierName') }
    ].filter((item) => text(item.value))
  }
  const explicit = list(source.value.summaryItems || source.value.summary_items)
  if (explicit.length) return explicit
  return Object.keys(values.value).slice(0, 6).map((key) => ({ label: fieldLabel(key), value: values.value[key] }))
})
const riskLevel = computed(() => text(source.value.riskLevel || source.value.risk_level, 'medium'))
const riskClass = computed(() => `risk-${riskLevel.value}`)
const riskLabel = computed(() => {
  if (riskLevel.value === 'high') return '高风险'
  if (riskLevel.value === 'low') return '低风险'
  return '需确认'
})
const approvalNodes = computed(() => list(launchConfig.value.nodes)
  .filter((node) => text(node.nodeType || node.node_type) === 'approval')
  .sort((left, right) => Number(left.nodeOrder || left.node_order || 0) - Number(right.nodeOrder || right.node_order || 0)))

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function list(value) {
  return Array.isArray(value) ? value : []
}

function text(value, fallback = '') {
  const result = value === undefined || value === null ? '' : String(value).trim()
  return result || fallback
}

function displayValue(value) {
  if (Array.isArray(value)) return value.join('、') || '-'
  if (value && typeof value === 'object') return value.label || value.name || JSON.stringify(value)
  return text(value, '-')
}

function formatUnitPrice(value) {
  if (value === undefined || value === null || text(value) === '') return '-'
  const amount = Number(value)
  return Number.isFinite(amount) ? `CNY ${amount.toFixed(2)}` : text(value, '-')
}

function fieldLabel(key) {
  const labels = {
    projectNo: '项目号',
    project_no: '项目号',
    moldNo: '模号',
    mold_no: '模号',
    supplierName: '加工商',
    supplier_name: '加工商',
    inquiryId: '询价单',
    inquiry_id: '询价单',
    quotationId: '报价单',
    quotation_id: '报价单',
    unitPrice: '单价',
    unit_price: '单价',
    promisedDeliveryDate: '承诺交期',
    promised_delivery_date: '承诺交期',
    quoteDeliveryDate: '承诺交期',
    quote_delivery_date: '承诺交期',
    deliveryDate: '承诺交期',
    delivery_date: '承诺交期'
  }
  return labels[key] || key
}

function awardValue(key) {
  const snakeKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  return values.value[key] ?? values.value[snakeKey] ?? ''
}

function unwrapLaunchConfig(response = {}) {
  let current = record(response)
  for (let index = 0; index < 4; index += 1) {
    if (Array.isArray(current.nodes)) return current
    current = record(current.data)
  }
  return {}
}

function nodeCode(node = {}) {
  return text(node.nodeCode || node.node_code)
}

function nodeName(node = {}) {
  return text(node.nodeName || node.node_name, '审批节点')
}

function candidateUsers(node = {}) {
  const users = []
  const seen = new Set()
  const addUser = (candidate = {}, roleName = '') => {
    const value = text(candidate.userId || candidate.user_id)
    if (!/^\d+$/.test(value) || seen.has(value)) return
    seen.add(value)
    users.push({
      value,
      label: text(candidate.nickName || candidate.nick_name || candidate.userName || candidate.user_name, value),
      roleName: text(roleName || candidate.roleName || candidate.role_name),
      deptName: text(candidate.deptName || candidate.dept_name),
      postNames: list(candidate.postNames || candidate.post_names).map((item) => text(item)).filter(Boolean)
    })
  }
  list(node.candidateUsers || node.candidate_users).forEach((candidate) => addUser(candidate))
  list(node.roles).forEach((role) => {
    const roleName = text(role.roleName || role.role_name)
    list(role.candidateUsers || role.candidate_users).forEach((candidate) => addUser(candidate, roleName))
  })
  return users
}

function nodeSelectable(node = {}) {
  const selectionMode = text(node.selectionMode || node.selection_mode, 'role_auto')
  const allowOverride = node.allowSubmitterOverride === true || node.allow_submitter_override === true
  const approverType = text(node.approverType || node.approver_type)
  return selectionMode === 'role_user_select' ||
    ((allowOverride || approverType === 'role') && candidateUsers(node).length > 0)
}

function nodeRequiresUser(node = {}) {
  const selectionMode = text(node.selectionMode || node.selection_mode, 'role_auto')
  return selectionMode === 'role_user_select' ||
    node.allowSubmitterOverride === true ||
    node.allow_submitter_override === true
}

function candidateNames(node = {}) {
  return candidateUsers(node).map((candidate) => candidate.label)
}

function selectedCandidate(node = {}) {
  const selectedId = text(selectedApprovers.value[nodeCode(node)])
  return candidateUsers(node).find((candidate) => candidate.value === selectedId) || null
}

function selectedCandidateLabel(node = {}) {
  return selectedCandidate(node)?.label || '请选择审批人'
}

function candidateIndex(node = {}) {
  const candidates = candidateUsers(node)
  const selectedId = text(selectedApprovers.value[nodeCode(node)])
  return Math.max(candidates.findIndex((candidate) => candidate.value === selectedId), 0)
}

function selectCandidate(node = {}, event = {}) {
  const candidate = candidateUsers(node)[Number(event.detail?.value || 0)]
  if (!candidate) return
  selectedApprovers.value = { ...selectedApprovers.value, [nodeCode(node)]: candidate.value }
  configError.value = ''
}

function candidateMeta(candidate) {
  if (!candidate) return ''
  return Array.from(new Set([candidate.deptName, ...candidate.postNames, candidate.roleName].filter(Boolean))).join(' / ')
}

async function openAwardApproval() {
  if (!canSubmit.value) return
  launchConfig.value = {}
  selectedApprovers.value = {}
  configError.value = ''
  awardPopup.value?.open('bottom')
  configLoading.value = true
  try {
    const response = await entrustInquiryApi.launchConfig('outsource_order_approval')
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '审批流程配置读取失败')
    const config = unwrapLaunchConfig(response)
    const nodes = list(config.nodes).filter((node) => text(node.nodeType || node.node_type) === 'approval')
    if (!nodes.length) throw new Error('未读取到委外下单审批节点，请检查流程配置')
    launchConfig.value = config
    selectedApprovers.value = nodes.reduce((result, node) => {
      const firstCandidate = candidateUsers(node)[0]
      if (firstCandidate) result[nodeCode(node)] = firstCandidate.value
      return result
    }, {})
  } catch (error) {
    configError.value = error?.message || '审批流程配置读取失败'
  } finally {
    configLoading.value = false
  }
}

function closeAwardApproval() {
  if (submitting.value) return
  awardPopup.value?.close()
}

async function submitAwardApproval() {
  if (!canSubmit.value) return
  const missingNode = approvalNodes.value.find((node) => nodeRequiresUser(node) && !selectedApprovers.value[nodeCode(node)])
  if (missingNode) {
    configError.value = `请先选择${nodeName(missingNode)}人员`
    return
  }
  const approverOverrides = approvalNodes.value
    .filter(nodeSelectable)
    .map((node) => ({
      nodeCode: nodeCode(node),
      userIds: [Number(selectedApprovers.value[nodeCode(node)])].filter(Number.isFinite),
      roleIds: []
    }))
    .filter((item) => item.nodeCode && item.userIds.length)
  submitting.value = true
  submitError.value = ''
  try {
    const response = await outsourceScopeApi.confirmAward(props.sessionId, {
      ...values.value,
      confirm: true,
      approverOverrides
    })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '委外下单审批提交失败')
    awardPopup.value?.close()
    emit('session-updated', response)
    emit('submitted', { actionType: actionType.value })
    toast.showSuccessToast('已提交委外下单审批')
  } catch (error) {
    configError.value = error?.message || '委外下单审批提交失败'
  } finally {
    submitting.value = false
  }
}

async function submitScheduling(selectedValue = true) {
  if (!canSubmit.value || !isScheduling.value) return
  submitting.value = true
  submitError.value = ''
  try {
    const response = await outsourceScopeApi.submitSchedulingAction(props.sessionId, {
      ...values.value,
      actionType: actionType.value,
      selectedValue,
      value: selectedValue,
      confirmed: selectedValue === true || selectedValue === 'confirm' || actionType.value.endsWith('.confirm')
    })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '委外交互提交失败')
    emit('session-updated', response)
    emit('submitted', { actionType: actionType.value })
    toast.showSuccessToast('已提交')
  } catch (error) {
    submitError.value = error?.message || '委外交互提交失败'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.outsource-interaction{margin-top:16rpx;padding:20rpx;border:1rpx solid #cbd5e1;border-radius:18rpx;background:#fff}
.outsource-interaction.risk-high{border-color:#fca5a5}.outsource-interaction.risk-medium{border-color:#fcd34d}
.interaction-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16rpx}.interaction-head>view{flex:1;min-width:0}
.interaction-title,.interaction-message,.interaction-foot,.interaction-error{display:block}.interaction-title{font-size:27rpx;font-weight:800;color:#0f172a}
.interaction-message{margin-top:6rpx;font-size:23rpx;line-height:1.5;color:#64748b}.interaction-risk{padding:5rpx 12rpx;border-radius:999rpx;background:#fff7ed;color:#c2410c;font-size:20rpx}
.interaction-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx;margin-top:16rpx}
.interaction-summary>view{padding:12rpx;border-radius:12rpx;background:#f8fafc}.interaction-summary text{display:block;font-size:21rpx;color:#64748b}
.interaction-summary text+text{margin-top:4rpx;color:#0f172a;font-weight:700;word-break:break-all}
.interaction-actions{display:flex;justify-content:flex-end;margin-top:16rpx}.interaction-actions button,.interaction-options button{margin:0;border:0;border-radius:12rpx;font-size:23rpx}
.interaction-actions .primary{padding:0 24rpx;height:66rpx;background:#2563eb;color:#fff}
.interaction-options{display:flex;flex-direction:column;gap:10rpx;margin-top:16rpx}.interaction-options button{padding:14rpx 18rpx;background:#eff6ff;text-align:left;color:#1d4ed8}
.interaction-options text{display:block}.interaction-options text+text{margin-top:4rpx;font-size:20rpx;color:#64748b}
.interaction-state,.interaction-error{margin-top:14rpx;padding:12rpx;border-radius:10rpx;background:#f8fafc;color:#64748b;font-size:22rpx}
.interaction-state.error,.interaction-error{background:#fff1f2;color:#b91c1c}.interaction-foot{margin-top:12rpx;color:#94a3b8;font-size:20rpx}
.award-popup{height:78vh;background:#fff;border-radius:28rpx 28rpx 0 0;display:flex;flex-direction:column;overflow:hidden}
.award-head{padding:24rpx;display:flex;align-items:flex-start;justify-content:space-between;border-bottom:1rpx solid #e2e8f0}
.award-head>view{flex:1}.award-head text{display:block}.award-head text:first-child{font-size:30rpx;font-weight:900}.award-head text+text{margin-top:5rpx;color:#64748b;font-size:22rpx}
.award-head button{margin:0;padding:0;width:54rpx;height:54rpx;border:0;background:transparent}.award-scroll{flex:1;min-height:0;padding:20rpx;box-sizing:border-box}
.award-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx}.award-summary>view{padding:14rpx;border-radius:12rpx;background:#f8fafc}
.award-summary text{display:block;font-size:21rpx;color:#64748b}.award-summary text+text{margin-top:5rpx;color:#0f172a;font-weight:800}
.award-state{margin-top:18rpx;padding:18rpx;border-radius:12rpx;background:#f8fafc;color:#64748b}.award-state.error{background:#fff1f2;color:#b91c1c}
.award-flow{margin-top:18rpx}.award-node{display:flex;gap:16rpx;padding-bottom:22rpx}.award-marker{width:18rpx;height:18rpx;margin-top:8rpx;border-radius:999rpx;background:#2563eb;flex:none}
.award-node-main{flex:1;min-width:0}.award-node-title,.award-node-help{display:block}.award-node-title{font-size:25rpx;font-weight:800}.award-node-help{margin-top:4rpx;color:#64748b;font-size:21rpx}
.person-picker,.auto-match{margin-top:12rpx;padding:14rpx;border-radius:12rpx;background:#eff6ff}.person-picker{display:flex;justify-content:space-between;align-items:center;gap:14rpx}
.person-picker.disabled{opacity:.6}.person-picker text{display:block;font-size:22rpx;color:#1d4ed8}.person-picker view text+text{margin-top:3rpx;font-size:19rpx;color:#64748b}.auto-match{color:#475569;font-size:22rpx}
.award-actions{padding:18rpx 22rpx calc(18rpx + env(safe-area-inset-bottom));display:flex;gap:14rpx;border-top:1rpx solid #e2e8f0}
.award-actions button{flex:1;margin:0;height:72rpx;border:0;border-radius:14rpx;background:#f1f5f9;color:#334155;font-size:24rpx}.award-actions .submit{background:#2563eb;color:#fff}
button[disabled]{opacity:.55}
</style>
