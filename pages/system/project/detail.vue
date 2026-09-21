<template>
  <view class="page">
    <scroll-view scroll-y class="page-scroll">
      <view class="page-head">
        <view class="title-line">
          <view>
            <text class="project-no">{{ displayText(project.projectNo, '项目详情') }}</text>
            <text class="project-name">{{ displayText(project.projectName) }}</text>
          </view>
          <view :class="projectStatusClass(project.status)">{{ projectStatusText(project.status) }}</view>
        </view>
      </view>

      <view class="section-card">
        <view class="section-head"><text>基本信息</text></view>
        <view class="info-grid">
          <view class="info-item"><text>合同编号</text><text>{{ displayText(project.contractNo) }}</text></view>
          <view class="info-item"><text>项目类型</text><text>{{ projectTypeText(project.projectType) }}</text></view>
          <view class="info-item"><text>是否委外</text><text>{{ Number(project.isOutsourcing) === 1 ? '是' : '否' }}</text></view>
          <view class="info-item"><text>计划开始</text><text>{{ dateText(project.startDate) || '-' }}</text></view>
          <view class="info-item"><text>计划完成</text><text>{{ dateText(project.endDate) || '-' }}</text></view>
          <view class="info-item"><text>实际完成</text><text>{{ dateText(project.actualEndDate) || '-' }}</text></view>
        </view>
      </view>

      <view class="progress-card">
        <view class="section-head"><text>项目进度</text><button class="icon-btn app-refresh-button" @click="reloadAll"><uni-icons type="refresh" size="19" color="#2563eb" /><text>刷新</text></button></view>
        <view class="progress-main">
          <view class="progress-ring" :style="{ background: `conic-gradient(#2563eb ${progressValue * 3.6}deg, #e8eef7 0deg)` }">
            <view class="progress-ring-inner"><text>{{ progressValue }}%</text><text>总进度</text></view>
          </view>
          <view class="progress-summary">
            <text class="current-node-label">当前节点</text>
            <text class="current-node-value">{{ currentNodeText }}</text>
            <text class="progress-meta">已完成 {{ completedNodes }} / {{ totalNodes }} 个节点</text>
          </view>
        </view>
      </view>

      <scroll-view scroll-x class="tabs" :show-scrollbar="false">
        <view class="tabs-inner">
          <button v-for="tab in tabs" :key="tab.value" :class="activeTab === tab.value ? 'tab active' : 'tab'" @click="activeTab = tab.value">{{ tab.text }}</button>
        </view>
      </scroll-view>

      <view class="content-head">
        <text>{{ activeTabText }}</text>
        <view class="content-actions">
          <button v-if="activeTab === 'nodes' && canNodeAdd" class="text-btn" @click="openNodeForm()">新增节点</button>
          <button v-if="activeTab === 'amounts' && canMoldEdit" class="text-btn" @click="openAmountForm()">新增金额</button>
          <button class="icon-btn app-refresh-button" @click="reloadActive"><uni-icons type="refresh" size="18" color="#2563eb" /><text>刷新</text></button>
        </view>
      </view>

      <view v-if="activeTab === 'nodes'" class="list-wrap">
        <view v-if="nodesLoading" class="state-text">正在加载节点...</view>
        <view v-else-if="!nodes.length" class="state-text">暂无项目节点</view>
        <view v-for="node in nodes" :key="node.id" class="node-card">
          <view class="row-head"><view><text class="row-title">{{ displayText(node.nodeName) }}</text><text class="node-type">{{ displayText(node.nodeType) }}</text></view><text :class="nodeStatusClass(node.status)">{{ nodeStatusText(node.status) }}</text></view>
          <view class="node-progress"><view><view class="node-progress-fill" :style="{ width: `${nodeProgress(node)}%` }"></view></view><text>{{ nodeProgress(node) }}%</text></view>
          <view class="row-meta"><text>{{ dateText(node.planStartDate) || '-' }} 至 {{ dateText(node.planEndDate) || '-' }}</text><text>{{ nodeDeptText(node) }} / {{ nodeOwnerText(node) }}</text></view>
          <view v-if="canNodeEdit || canNodeRemove" class="row-actions"><button v-if="canNodeEdit" class="plain-btn" @click="openNodeForm(node)">编辑</button><button v-if="canNodeRemove" class="danger-btn" @click="confirmRemoveNode(node)">删除</button></view>
        </view>
      </view>

      <view v-else-if="activeTab === 'molds'" class="list-wrap">
        <view v-if="moldsLoading" class="state-text">正在加载关联模具...</view>
        <view v-else-if="!molds.length" class="state-text">暂无关联模具</view>
        <view v-for="mold in molds" :key="mold.id" class="mold-card">
          <view class="row-head"><view><text class="row-title">{{ displayText(mold.moldNo) }}</text><text class="row-subtitle">{{ displayText(mold.moldName) }}</text></view><text :class="moldStatusClass(mold.status)">{{ moldStatusText(mold.status) }}</text></view>
          <view class="mold-meta"><text>类型：{{ displayText(mold.moldType) }}</text><text>计划：{{ dateText(mold.plannedStartTime) || '-' }} 至 {{ dateText(mold.plannedEndTime) || '-' }}</text></view>
          <view class="row-actions"><button class="plain-btn" @click="openMoldDetail(mold)">详情</button><button v-if="canMoldEdit" class="plain-btn" @click="openMoldForm(mold)">编辑</button><button v-if="canMoldRemove" class="danger-btn" @click="confirmRemoveMold(mold)">删除</button></view>
        </view>
      </view>

      <view v-else class="list-wrap">
        <view class="amount-summary"><view><text>金额合计</text><text class="strong">{{ moneyText(amountTotal) }}</text></view><view><text>记录数</text><text class="strong">{{ amounts.length }}</text></view></view>
        <view v-if="amountsLoading" class="state-text">正在加载金额汇总...</view>
        <view v-else-if="!amounts.length" class="state-text">暂无金额记录</view>
        <view v-for="amount in amounts" :key="amount.id" class="amount-card">
          <view class="row-head"><view><text class="row-title">{{ displayText(amount.moldNo) }}</text><text class="row-subtitle">{{ amountTypeText(amount.amountType) }}</text></view><text class="amount-total">{{ moneyText(amount.totalAmount) }}</text></view>
          <view class="amount-meta"><text>单价 {{ moneyText(amount.unitPrice) }}</text><text>数量 {{ numberText(amount.quantity) }}</text><text>税率 {{ numberText(amount.taxRate) }}%</text></view>
          <view v-if="canMoldEdit" class="row-actions"><button class="plain-btn" @click="openAmountForm(amount)">编辑</button></view>
        </view>
      </view>
      <view class="bottom-space"></view>
    </scroll-view>

    <uni-popup ref="nodePopup" type="bottom" background-color="#ffffff" :is-mask-click="!nodeSaving"><view class="popup-panel form-panel"><view class="popup-head"><text>{{ nodeForm.id ? '编辑项目节点' : '新增项目节点' }}</text><button class="icon-btn" @click="nodePopup?.close()"><uni-icons type="closeempty" size="23" color="#64748b" /></button></view><scroll-view scroll-y class="form-scroll"><view class="field"><text>节点名称</text><uni-easyinput v-model="nodeForm.nodeName" placeholder="请输入节点名称" :input-border="false" :styles="inputStyles" /></view><view class="field"><text>节点类型</text><uni-data-checkbox v-model="nodeForm.nodeType" mode="button" :localdata="nodeTypeOptions" selected-color="#2563eb" /></view><view class="field"><text>节点状态</text><uni-data-checkbox v-model="nodeForm.status" mode="button" :localdata="nodeStatusOptions" selected-color="#2563eb" /></view><view class="field"><text>进度(%)</text><uni-easyinput v-model="nodeForm.progress" type="number" placeholder="0-100" :input-border="false" :styles="inputStyles" /></view><view class="field"><text>计划开始</text><uni-datetime-picker v-model="nodeForm.planStartDate" type="date" /></view><view class="field"><text>计划完成</text><uni-datetime-picker v-model="nodeForm.planEndDate" type="date" /></view><view class="field"><text>实际开始</text><uni-datetime-picker v-model="nodeForm.actualStartDate" type="date" /></view><view class="field"><text>实际完成</text><uni-datetime-picker v-model="nodeForm.actualEndDate" type="date" /></view><view class="field"><text>责任部门ID</text><uni-easyinput v-model="nodeForm.departmentId" type="number" placeholder="可选" :input-border="false" :styles="inputStyles" /></view><view class="field"><text>负责人ID</text><uni-easyinput v-model="nodeForm.assigneeId" type="number" placeholder="可选" :input-border="false" :styles="inputStyles" /></view><view class="field"><text>备注</text><uni-easyinput v-model="nodeForm.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view></scroll-view><view class="form-actions"><button class="cancel-btn" @click="nodePopup?.close()">取消</button><button class="save-btn" :disabled="nodeSaving" @click="saveNode">{{ nodeSaving ? '保存中...' : '保存' }}</button></view></view></uni-popup>

    <uni-popup ref="amountPopup" type="bottom" background-color="#ffffff" :is-mask-click="!amountSaving"><view class="popup-panel form-panel"><view class="popup-head"><text>{{ amountForm.id ? '编辑金额' : '新增金额' }}</text><button class="icon-btn" @click="amountPopup?.close()"><uni-icons type="closeempty" size="23" color="#64748b" /></button></view><scroll-view scroll-y class="form-scroll"><view class="field"><text>关联模具</text><uni-data-select v-model="amountForm.moldId" :localdata="moldOptions" placeholder="请选择模具" @change="syncAmountMold" /></view><view class="field"><text>单价</text><uni-easyinput v-model="amountForm.unitPrice" type="digit" placeholder="请输入单价" :input-border="false" :styles="inputStyles" /></view><view class="field"><text>数量</text><uni-easyinput v-model="amountForm.quantity" type="number" placeholder="请输入数量" :input-border="false" :styles="inputStyles" /></view><view class="field"><text>税率(%)</text><uni-easyinput v-model="amountForm.taxRate" type="digit" placeholder="请输入税率" :input-border="false" :styles="inputStyles" /></view><view class="field"><text>金额类型</text><uni-data-checkbox v-model="amountForm.amountType" mode="button" :localdata="amountTypeOptions" selected-color="#2563eb" /></view><view class="field"><text>备注</text><uni-easyinput v-model="amountForm.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view></scroll-view><view class="form-actions"><button class="cancel-btn" @click="amountPopup?.close()">取消</button><button class="save-btn" :disabled="amountSaving" @click="saveAmount">{{ amountSaving ? '保存中...' : '保存' }}</button></view></view></uni-popup>

    <uni-popup ref="moldPopup" type="bottom" background-color="#ffffff"><view class="popup-panel mold-panel"><view class="popup-head"><text>{{ displayText(selectedMold.moldNo, '模具详情') }}</text><button class="icon-btn" @click="moldPopup?.close()"><uni-icons type="closeempty" size="23" color="#64748b" /></button></view><view class="info-grid"><view class="info-item"><text>模具名称</text><text>{{ displayText(selectedMold.moldName) }}</text></view><view class="info-item"><text>模具类型</text><text>{{ displayText(selectedMold.moldType) }}</text></view><view class="info-item"><text>状态</text><text>{{ moldStatusText(selectedMold.status) }}</text></view><view class="info-item"><text>数量</text><text>{{ numberText(selectedMold.quantity) }}</text></view><view class="info-item"><text>计划开始</text><text>{{ dateText(selectedMold.plannedStartTime) || '-' }}</text></view><view class="info-item"><text>计划完成</text><text>{{ dateText(selectedMold.plannedEndTime) || '-' }}</text></view></view></view></uni-popup>

    <uni-popup ref="moldFormPopup" type="bottom" background-color="#ffffff" :is-mask-click="!moldSaving"><view class="popup-panel form-panel"><view class="popup-head"><text>编辑关联模具</text><button class="icon-btn" @click="moldFormPopup?.close()"><uni-icons type="closeempty" size="23" color="#64748b" /></button></view><scroll-view scroll-y class="form-scroll"><view class="field"><text>模具编号</text><uni-easyinput v-model="moldForm.moldNo" :input-border="false" :styles="inputStyles" /></view><view class="field"><text>模具名称</text><uni-easyinput v-model="moldForm.moldName" :input-border="false" :styles="inputStyles" /></view><view class="field"><text>模具类型</text><uni-easyinput v-model="moldForm.moldType" :input-border="false" :styles="inputStyles" /></view><view class="field"><text>状态</text><uni-data-checkbox v-model="moldForm.status" mode="button" :localdata="moldStatusOptions" selected-color="#2563eb" /></view><view class="field"><text>计划开始</text><uni-datetime-picker v-model="moldForm.plannedStartTime" type="date" /></view><view class="field"><text>计划完成</text><uni-datetime-picker v-model="moldForm.plannedEndTime" type="date" /></view><view class="field"><text>备注</text><uni-easyinput v-model="moldForm.remark" type="textarea" :input-border="false" :styles="inputStyles" /></view></scroll-view><view class="form-actions"><button class="cancel-btn" @click="moldFormPopup?.close()">取消</button><button class="save-btn" :disabled="moldSaving" @click="saveMold">{{ moldSaving ? '保存中...' : '保存' }}</button></view></view></uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { projectApi } from '../api/system/project'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const projectId = ref('')
const project = ref({})
const nodes = ref([])
const molds = ref([])
const amounts = ref([])
const progress = ref({})
const activeTab = ref('nodes')
const nodesLoading = ref(false)
const moldsLoading = ref(false)
const amountsLoading = ref(false)
const nodeSaving = ref(false)
const amountSaving = ref(false)
const moldSaving = ref(false)
const nodePopup = ref(null)
const amountPopup = ref(null)
const moldPopup = ref(null)
const moldFormPopup = ref(null)
const selectedMold = ref({})
const toast = useToast()
const nodeForm = reactive(newNodeForm())
const amountForm = reactive(newAmountForm())
const moldForm = reactive({})

const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', borderRadius: '18rpx', color: '#0f172a' }
const tabs = [{ text: '项目节点', value: 'nodes' }, { text: '关联模具', value: 'molds' }, { text: '金额汇总', value: 'amounts' }]
const nodeTypeOptions = ['设计', '采购', '加工', '组装', '试模', '交付'].map((text) => ({ text, value: text }))
const nodeStatusOptions = [{ text: '未开始', value: 0 }, { text: '进行中', value: 1 }, { text: '完成', value: 2 }, { text: '暂停', value: 3 }, { text: '取消', value: 4 }]
const moldStatusOptions = [{ text: '设计中', value: 'designing' }, { text: '加工中', value: 'processing' }, { text: '装配中', value: 'assembling' }, { text: '已完成', value: 'completed' }, { text: '已暂停', value: 'suspended' }]
const amountTypeOptions = [{ text: '新模', value: 'new_mold' }, { text: '改模', value: 'modify_mold' }, { text: '维修', value: 'repair' }, { text: '其他', value: 'other' }]
const canNodeAdd = computed(() => hasAnyPermission(['system:projectNode:add']))
const canNodeEdit = computed(() => hasAnyPermission(['system:projectNode:edit']))
const canNodeRemove = computed(() => hasAnyPermission(['system:projectNode:remove']))
const canMoldEdit = computed(() => hasAnyPermission(['system:mold:edit']))
const canMoldRemove = computed(() => hasAnyPermission(['system:mold:remove']))
const progressValue = computed(() => clamp(progress.value.progress))
const totalNodes = computed(() => Number(progress.value.totalNodes ?? nodes.value.length) || 0)
const completedNodes = computed(() => Number(progress.value.completedNodes ?? nodes.value.filter((item) => Number(item.status) === 2).length) || 0)
const currentNodeText = computed(() => { const node = nodes.value.find((item) => Number(item.status) === 1) || nodes.value.find((item) => Number(item.status) !== 2) || nodes.value[nodes.value.length - 1]; return node ? `${displayText(node.nodeName)}（${nodeStatusText(node.status)}）` : '暂无节点' })
const activeTabText = computed(() => tabs.find((item) => item.value === activeTab.value)?.text || '')
const amountTotal = computed(() => amounts.value.reduce((sum, item) => sum + Number(item.totalAmount ?? item.total_amount ?? 0), 0))
const moldOptions = computed(() => molds.value.map((item) => ({ text: `${displayText(item.moldNo)} ${displayText(item.moldName, '')}`.trim(), value: item.id })))

function dataOf(res) { return res?.data ?? res?.result ?? res ?? {} }
function rowsOf(res) { const value = res?.rows ?? res?.data?.rows ?? res?.data ?? []; return Array.isArray(value) ? value : [] }
function dateText(value) { return value ? String(value).replace('T', ' ').slice(0, 10) : '' }
function displayText(value, fallback = '-') { const text = value == null ? '' : String(value).trim(); return text || fallback }
function numberText(value) { const num = Number(value); return Number.isFinite(num) ? String(num) : '-' }
function moneyText(value) { const num = Number(value); return Number.isFinite(num) ? num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-' }
function clamp(value) { const num = Number(value); return Number.isFinite(num) ? Math.max(0, Math.min(100, Math.round(num))) : 0 }
function projectTypeText(value) { return ({ 1: '新模开发', 2: '备模制作', 3: '模具改模', 4: '其他' })[Number(value)] || '-' }
function projectStatusText(value) { return ({ 1: '未开始', 2: '进行中', 3: '已暂停', 4: '已取消', 5: '已完成' })[Number(value)] || '-' }
function projectStatusClass(value) { return `status-tag status-${Number(value)}` }
function nodeStatusText(value) { return ({ 0: '未开始', 1: '进行中', 2: '完成', 3: '暂停', 4: '取消' })[Number(value)] || '-' }
function nodeStatusClass(value) { return `node-status node-status-${Number(value)}` }
function nodeProgress(node) { return clamp(node.progress) }
function nodeDeptText(node) { return displayText(node.departmentName ?? node.department_name, node.departmentId || node.department_id ? `部门 ${node.departmentId ?? node.department_id}` : '未分配') }
function nodeOwnerText(node) { return displayText(node.assigneeName ?? node.assignee_name, node.assigneeId || node.assignee_id ? `人员 ${node.assigneeId ?? node.assignee_id}` : '未分配') }
function moldStatusText(value) { return ({ pending: '待处理', designing: '设计中', processing: '加工中', assembling: '装配中', completed: '已完成', suspended: '已暂停' })[String(value || '').toLowerCase()] || displayText(value) }
function moldStatusClass(value) { return `node-status mold-${String(value || '').toLowerCase()}` }
function amountTypeText(value) { return amountTypeOptions.find((item) => item.value === value)?.text || '其他' }
function normalizeProject(source = {}) { return { ...source, id: source.id ?? source.projectId ?? source.project_id, projectNo: source.projectNo ?? source.project_no, projectName: source.projectName ?? source.project_name, contractNo: source.contractNo ?? source.contract_no, projectType: source.projectType ?? source.project_type, isOutsourcing: source.isOutsourcing ?? source.is_outsourcing, startDate: source.startDate ?? source.start_date, endDate: source.endDate ?? source.end_date, actualEndDate: source.actualEndDate ?? source.actual_end_date, status: source.status } }
function normalizeNode(source = {}) { return { ...source, id: source.id, nodeName: source.nodeName ?? source.node_name, nodeType: source.nodeType ?? source.node_type, planStartDate: dateText(source.planStartDate ?? source.plan_start_date), planEndDate: dateText(source.planEndDate ?? source.plan_end_date), actualStartDate: dateText(source.actualStartDate ?? source.actual_start_date), actualEndDate: dateText(source.actualEndDate ?? source.actual_end_date), departmentId: source.departmentId ?? source.department_id, assigneeId: source.assigneeId ?? source.assignee_id, progress: clamp(source.progress), status: Number(source.status ?? 0) } }
function normalizeMold(source = {}) { return { ...source, id: source.id, moldNo: source.moldNo ?? source.mold_no, moldName: source.moldName ?? source.mold_name, moldType: source.moldType ?? source.mold_type, plannedStartTime: dateText(source.plannedStartTime ?? source.planned_start_time), plannedEndTime: dateText(source.plannedEndTime ?? source.planned_end_time), status: String(source.status || 'designing').toLowerCase() } }
function normalizeAmount(source = {}) { return { ...source, id: source.id, moldId: source.moldId ?? source.mold_id, moldNo: source.moldNo ?? source.mold_no, projectId: source.projectId ?? source.project_id ?? projectId.value, unitPrice: Number(source.unitPrice ?? source.unit_price ?? 0), quantity: Number(source.quantity ?? 1), totalAmount: Number(source.totalAmount ?? source.total_amount ?? 0), taxRate: Number(source.taxRate ?? source.tax_rate ?? 13), amountType: source.amountType ?? source.amount_type ?? 'new_mold', remark: source.remark || '' } }
function newNodeForm() { return { id: undefined, projectId: projectId.value, nodeName: '', nodeType: '设计', departmentId: '', assigneeId: '', planStartDate: '', planEndDate: '', actualStartDate: '', actualEndDate: '', status: 0, progress: 0, sortOrder: nodes.value.length, remark: '' } }
function newAmountForm() { return { id: undefined, moldId: '', moldNo: '', projectId: projectId.value, unitPrice: '', quantity: 1, totalAmount: 0, taxRate: 13, amountType: 'new_mold', remark: '' } }

async function reloadAll() { await Promise.all([loadProject(), loadNodes(), loadMolds(), loadAmounts(), loadProgress()]) }
async function loadProject() { const res = await projectApi.detail(projectId.value); project.value = normalizeProject(dataOf(res)) }
async function loadNodes() { nodesLoading.value = true; try { const res = await projectApi.nodes(projectId.value); nodes.value = rowsOf(res).map(normalizeNode) } finally { nodesLoading.value = false } }
async function loadMolds() { moldsLoading.value = true; try { const res = await projectApi.molds(projectId.value); molds.value = rowsOf(res).map(normalizeMold) } finally { moldsLoading.value = false } }
async function loadAmounts() { amountsLoading.value = true; try { const res = await projectApi.moldAmounts(projectId.value); amounts.value = rowsOf(res).map(normalizeAmount) } finally { amountsLoading.value = false } }
async function loadProgress() { const res = await projectApi.progress(projectId.value); progress.value = dataOf(res) || {} }
async function reloadActive() { try { if (activeTab.value === 'nodes') await Promise.all([loadNodes(), loadProgress()]); else if (activeTab.value === 'molds') await loadMolds(); else await loadAmounts() } catch (error) { toast.showErrorToast(error.message || '刷新失败') } }

function openNodeForm(row) { Object.assign(nodeForm, row ? normalizeNode(row) : newNodeForm()); nodeForm.projectId = projectId.value; nodePopup.value?.open() }
async function saveNode() { if (!nodeForm.nodeName) return toast.showToast('请输入节点名称'); const progressValue = clamp(nodeForm.progress); nodeSaving.value = true; try { const payload = { ...nodeForm, projectId: Number(projectId.value), progress: progressValue, status: Number(nodeForm.status), departmentId: nodeForm.departmentId ? Number(nodeForm.departmentId) : undefined, assigneeId: nodeForm.assigneeId ? Number(nodeForm.assigneeId) : undefined }; if (payload.id) await projectApi.updateNode(payload); else await projectApi.addNode(payload); nodePopup.value?.close(); toast.showSuccessToast('节点已保存'); await Promise.all([loadNodes(), loadProgress()]) } catch (error) { toast.showErrorToast(error.message || '保存节点失败') } finally { nodeSaving.value = false } }
function confirmRemoveNode(row) { uni.showModal({ title: '删除项目节点', content: `确认删除节点 ${row.nodeName || ''} 吗？`, confirmColor: '#ef4444', success: async (res) => { if (!res.confirm) return; try { await projectApi.removeNode(row.id); toast.showSuccessToast('节点已删除'); await Promise.all([loadNodes(), loadProgress()]) } catch (error) { toast.showErrorToast(error.message || '删除节点失败') } } }) }

async function openMoldDetail(row) { selectedMold.value = normalizeMold(row); moldPopup.value?.open(); try { const res = await projectApi.moldDetail(row.id); selectedMold.value = normalizeMold(dataOf(res)) } catch (error) { toast.showErrorToast(error.message || '加载模具详情失败') } }
async function openMoldForm(row) { try { const res = await projectApi.moldDetail(row.id); Object.assign(moldForm, normalizeMold(dataOf(res))); moldForm.projectId = Number(projectId.value); moldFormPopup.value?.open() } catch (error) { toast.showErrorToast(error.message || '加载模具详情失败') } }
async function saveMold() { if (!moldForm.moldNo || !moldForm.moldName) return toast.showToast('请完善模具编号和名称'); moldSaving.value = true; try { await projectApi.updateMold({ ...moldForm, projectId: Number(projectId.value) }); moldFormPopup.value?.close(); toast.showSuccessToast('模具已更新'); await Promise.all([loadMolds(), loadAmounts()]) } catch (error) { toast.showErrorToast(error.message || '修改模具失败') } finally { moldSaving.value = false } }
function confirmRemoveMold(row) { uni.showModal({ title: '删除关联模具', content: `确认删除模具 ${row.moldNo || ''} 吗？`, confirmColor: '#ef4444', success: async (res) => { if (!res.confirm) return; try { await projectApi.removeMold(row.id); toast.showSuccessToast('模具已删除'); await Promise.all([loadMolds(), loadAmounts()]) } catch (error) { toast.showErrorToast(error.message || '删除模具失败') } } }) }

function openAmountForm(row) { Object.assign(amountForm, row ? normalizeAmount(row) : newAmountForm()); amountForm.projectId = Number(projectId.value); amountPopup.value?.open() }
function syncAmountMold(value) { const mold = molds.value.find((item) => String(item.id) === String(value)); amountForm.moldNo = mold?.moldNo || '' }
async function saveAmount() { if (!amountForm.moldId) return toast.showToast('请选择关联模具'); if (amountForm.unitPrice === '' || amountForm.quantity === '') return toast.showToast('请输入单价和数量'); syncAmountMold(amountForm.moldId); amountSaving.value = true; try { const unitPrice = Number(amountForm.unitPrice); const quantity = Number(amountForm.quantity); const taxRate = Number(amountForm.taxRate || 0); const payload = { ...amountForm, projectId: Number(projectId.value), moldId: Number(amountForm.moldId), unitPrice, quantity, taxRate, totalAmount: Number((unitPrice * quantity).toFixed(2)), pretaxAmount: taxRate >= 0 ? Number((unitPrice * quantity / (1 + taxRate / 100)).toFixed(2)) : undefined, taxAmount: taxRate >= 0 ? Number((unitPrice * quantity - unitPrice * quantity / (1 + taxRate / 100)).toFixed(2)) : undefined }; if (payload.id) await projectApi.updateMoldAmount(payload); else await projectApi.addMoldAmount(payload); amountPopup.value?.close(); toast.showSuccessToast('金额已保存'); await loadAmounts() } catch (error) { toast.showErrorToast(error.message || '保存金额失败') } finally { amountSaving.value = false } }

onLoad(async (options) => { projectId.value = String(options?.id || ''); if (!projectId.value) { toast.showErrorToast('缺少项目编号'); return } const allowed = await authGuard(['system:project:query']); if (!allowed) return; try { await reloadAll() } catch (error) { toast.showErrorToast(error.message || '加载项目详情失败') } })
</script>

<style scoped>
.strong { font-weight: 700; }
.page { min-height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); background:#f4f7fb; }.page-scroll { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; padding-bottom:env(safe-area-inset-bottom); box-sizing:border-box; }.page-head,.section-card,.progress-card,.list-wrap,.content-head { margin:20rpx 24rpx 0; }.page-head { padding:26rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#fff; }.title-line,.row-head,.section-head,.content-head,.progress-main,.row-actions,.amount-meta,.mold-meta { display:flex; align-items:center; justify-content:space-between; }.project-no,.row-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; }.project-name,.row-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:24rpx; }.status-tag,.node-status { padding:8rpx 14rpx; border-radius:16rpx; background:#f1f5f9; color:#64748b; font-size:22rpx; font-weight:800; }.status-2,.node-status-1 { background:#eff6ff; color:#2563eb; }.status-5,.node-status-2,.mold-completed { background:#f0fdf4; color:#16a34a; }.status-3,.node-status-3,.mold-suspended { background:#fff7ed; color:#ea580c; }.status-4,.node-status-4 { background:#fef2f2; color:#dc2626; }.section-card,.progress-card { padding:22rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#fff; }.section-head { color:#0f172a; font-size:28rpx; font-weight:900; }.icon-btn { width:56rpx; height:56rpx; margin:0; padding:0; border:0; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; }.info-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2, 1fr); }.info-item { min-height:82rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border:2rpx solid #edf2f7; border-radius:12rpx; background:#f8fafc; box-sizing:border-box; }.info-item:nth-child(2n) { margin-right:0; }.info-item text { display:block; }.info-item text:first-child { color:#64748b; font-size:21rpx; }.info-item text:last-child { margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }.progress-main { justify-content:flex-start; margin-top:20rpx; }.progress-ring { width:164rpx; height:164rpx; padding:10rpx; border-radius:50%; box-sizing:border-box; }.progress-ring-inner { width:100%; height:100%; border-radius:50%; background:#fff; display:flex; flex-direction:column; align-items:center; justify-content:center; }.progress-ring-inner text:first-child { color:#0f172a; font-size:38rpx; font-weight:900; }.progress-ring-inner text:last-child { margin-top:4rpx; color:#64748b; font-size:21rpx; }.progress-summary { margin-left:28rpx; }.current-node-label,.progress-meta { display:block; color:#64748b; font-size:22rpx; }.current-node-value { display:block; margin:10rpx 0; color:#0f172a; font-size:27rpx; font-weight:900; }.tabs { margin-top:22rpx; white-space:nowrap; }.tabs-inner { display:inline-flex; min-width:100%; padding:0 24rpx; box-sizing:border-box; }.tab { min-width:148rpx; height:64rpx; margin:0 12rpx 0 0; padding:0 18rpx; border:2rpx solid #dbe5f1; border-radius:32rpx; background:#fff; color:#475569; font-size:24rpx; font-weight:900; line-height:60rpx; }.tab.active { border-color:#2563eb; background:#2563eb; color:#fff; }.content-head { min-height:58rpx; color:#0f172a; font-size:30rpx; font-weight:900; }.content-actions { display:flex; align-items:center; }.text-btn,.plain-btn,.danger-btn { height:54rpx; margin:0 0 0 12rpx; padding:0 16rpx; border-radius:14rpx; font-size:22rpx; font-weight:900; line-height:50rpx; }.text-btn,.plain-btn { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }.danger-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }.list-wrap { margin-top:12rpx; }.node-card,.mold-card,.amount-card { margin-bottom:14rpx; padding:20rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#fff; }.node-type { display:inline-block; margin-top:8rpx; padding:4rpx 10rpx; border-radius:10rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; }.node-progress { display:flex; align-items:center; margin-top:18rpx; }.node-progress > view { flex:1; height:12rpx; overflow:hidden; border-radius:8rpx; background:#e8eef7; }.node-progress-fill { height:100%; border-radius:inherit; background:#2563eb; }.node-progress > text { width:66rpx; margin-left:12rpx; color:#2563eb; font-size:22rpx; font-weight:900; text-align:right; }.row-meta,.mold-meta,.amount-meta { margin-top:14rpx; color:#64748b; font-size:21rpx; line-height:1.5; }.row-actions { justify-content:flex-end; margin-top:16rpx; }.amount-summary { display:grid; grid-template-columns:repeat(2, 1fr); gap:12rpx; margin-bottom:14rpx; }.amount-summary view { padding:18rpx; border-radius:14rpx; background:#eaf3ff; }.amount-summary text,.amount-summary .strong { display:block; }.amount-summary text { color:#64748b; font-size:21rpx; }.amount-summary .strong,.amount-total { margin-top:8rpx; color:#2563eb; font-size:28rpx; font-weight:900; }.state-text { padding:56rpx 20rpx; color:#94a3b8; font-size:25rpx; text-align:center; }.bottom-space { height:44rpx; }.popup-panel { padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }.popup-head { display:flex; align-items:center; justify-content:space-between; color:#0f172a; font-size:31rpx; font-weight:900; }.form-panel { height:84vh; display:flex; flex-direction:column; }.form-scroll { flex:1; min-height:0; margin-top:14rpx; }.field { margin-top:20rpx; }.field > text { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:800; }.form-actions { display:flex; margin-top:22rpx; }.cancel-btn,.save-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; }.cancel-btn { margin-left:0; border:2rpx solid #dbe5f1; background:#fff; color:#334155; }.save-btn { border:0; background:#2563eb; color:#fff; }.mold-panel { min-height:360rpx; }
</style>
