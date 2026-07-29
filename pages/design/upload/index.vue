<template>
  <view class="page">
    <workbench-reminder />
    <scroll-view class="page-scroll" scroll-y :show-scrollbar="false">
      <view class="page-shell">
        <view class="hero-panel">
          <view class="hero-copy">
            <text class="page-title">设计上传</text>
            <text class="page-subtitle">同步电脑端设计管理，上传钢料、五金清单或修模改模图纸</text>
          </view>
          <view class="hero-count">
            <text>{{ summaryCount }}</text>
            <text>{{ sheetType === 'mold_repair' ? '异常' : '条目' }}</text>
          </view>
        </view>

        <view class="top-panel">
          <view class="type-panel">
            <scroll-view class="type-scroll" scroll-x :show-scrollbar="false">
              <view class="type-track">
                <button
                  v-for="(item, index) in sheetTypeOptions"
                  :key="item.value"
                  :class="sheetType === item.value ? 'type-chip active' : 'type-chip'"
                  @click="handleSheetTypeTap(index)"
                >
                  <view class="chip-icon">
                    <text>{{ item.short }}</text>
                  </view>
                  <view class="chip-main">
                    <text>{{ item.tabText }}</text>
                    <text>{{ item.accept }}</text>
                  </view>
                </button>
              </view>
            </scroll-view>

            <view class="upload-row">
              <view class="upload-current">
                <text>{{ currentSheetType.desc }}</text>
                <text>{{ sheetTypeLabel }}</text>
              </view>
              <button class="upload-button" :disabled="uploading" @click="chooseUploadFile">
                <uni-icons :type="uploading ? 'spinner-cycle' : 'cloud-upload'" size="20" color="#ffffff" />
                <text>{{ uploading ? '处理中' : '选择文件' }}</text>
              </button>
            </view>
          </view>

          <view v-if="hasUploadResult" class="result-card">
            <view class="result-head">
              <view class="result-main">
                <text class="result-title">{{ resultTitle }}</text>
                <text class="result-subtitle">{{ resultSubtitle }}</text>
              </view>
              <view :class="resultStatusClass">
                <text>{{ resultStatusText }}</text>
              </view>
            </view>

            <view v-if="sheetType !== 'mold_repair'" class="metric-grid">
              <view class="metric-item">
                <text class="metric-value">{{ displayText(currentCard.moldCode) }}</text>
                <text class="metric-label">模具号</text>
              </view>
              <view class="metric-item primary">
                <text class="metric-value">{{ currentCard.previewRows.length }}</text>
                <text class="metric-label">明细</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ currentCard.totalQuantity || 0 }}</text>
                <text class="metric-label">数量</text>
              </view>
            </view>

            <view v-else class="metric-grid">
              <view class="metric-item">
                <text class="metric-value">{{ displayText(repairCard.factoryModel) }}</text>
                <text class="metric-label">厂内型号</text>
              </view>
              <view class="metric-item primary">
                <text class="metric-value">{{ repairCard.totalExceptions || 0 }}</text>
                <text class="metric-label">异常</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ repairCard.summaryModify || 0 }}</text>
                <text class="metric-label">修改</text>
              </view>
            </view>

            <view v-if="currentCard.duplicateUpload" class="notice-box warning">
              <text>检测到重复上传：{{ displayText(currentCard.duplicateRequestNo, '已有设计上传单') }}</text>
            </view>
            <view v-if="noticeList.length" class="notice-list">
              <view v-for="(item, index) in noticeList" :key="`${item.type}-${index}`" :class="item.type === 'error' ? 'notice-box danger' : 'notice-box warning'">
                <text>{{ item.text }}</text>
              </view>
            </view>

            <view v-if="sheetType !== 'mold_repair'" class="config-panel">
              <view class="config-head">
                <text>导入设置</text>
                <text>提交前可调整关键信息</text>
              </view>
              <view class="form-grid">
                <view class="field-block">
                  <text class="label">模具号</text>
                  <input
                    v-model="currentCard.moldCode"
                    class="form-input"
                    placeholder="请输入模具号"
                    placeholder-class="input-placeholder"
                  />
                </view>
                <view class="field-block">
                  <text class="label">默认交期</text>
                  <picker mode="date" :value="currentCard.expectedDate" @change="handleExpectedDateChange">
                    <view class="form-input date-input">
                      <text :class="currentCard.expectedDate ? 'input-value' : 'input-placeholder-text'">
                        {{ currentCard.expectedDate || '请选择默认交期' }}
                      </text>
                      <uni-icons type="calendar" size="17" color="#64748b" />
                    </view>
                  </picker>
                </view>
                <view class="field-block">
                  <text class="label">总数量</text>
                  <input
                    v-model="currentCard.totalQuantity"
                    class="form-input"
                    type="digit"
                    placeholder="请输入总数量"
                    placeholder-class="input-placeholder"
                  />
                </view>
              </view>
              <view class="choice-grid">
                <view class="field-block">
                  <text class="label">业务类型</text>
                  <picker :range="orderTypeOptions" range-key="text" :value="orderTypeIndex" @change="handleOrderTypeChange">
                    <view class="form-input select-input">
                      <text>{{ orderTypeLabel }}</text>
                      <uni-icons type="down" size="16" color="#64748b" />
                    </view>
                  </picker>
                </view>
                <view class="field-block">
                  <text class="label">加急状态</text>
                  <picker :range="urgencyOptions" range-key="text" :value="urgencyIndex" @change="handleUrgencyChange">
                    <view class="form-input select-input">
                      <text>{{ urgencyLabel }}</text>
                      <uni-icons type="down" size="16" color="#64748b" />
                    </view>
                  </picker>
                </view>
              </view>
            </view>

            <view v-if="currentCard.requestNo || currentCard.statusText" class="notice-box success">
              <text>{{ currentCard.statusText || '已提交' }} {{ currentCard.requestNo }}</text>
            </view>
          </view>
        </view>

        <view class="list-section">
          <view class="list-head">
            <view>
              <text class="section-title">{{ sheetType === 'mold_repair' ? '异常明细' : '解析明细' }}</text>
              <text class="section-tip">{{ previewTipText }}</text>
            </view>
            <view v-if="hasUploadResult" class="sheet-badge">
              <text>{{ sheetTypeLabel }}</text>
            </view>
          </view>

          <view v-if="sheetType === 'mold_repair' && visibleRepairRows.length" class="repair-list">
            <view v-for="(item, index) in visibleRepairRows" :key="repairKey(item, index)" class="material-card">
              <view class="row-topline">
                <text class="row-index">#{{ index + 1 }}</text>
                <view class="item-status status-warning">
                  <text>{{ displayText(item.action || item.changeType || item.change_type, '异常') }}</text>
                </view>
              </view>
              <view class="material-head">
                <view class="material-main">
                  <text class="material-title">{{ displayText(item.partNo || item.part_no || item.partKey || item.part_key, `异常 ${index + 1}`) }}</text>
                  <text class="material-subtitle">{{ displayText(item.summary || item.message || item.reason || item.exceptionReason || item.exception_reason) }}</text>
                </view>
              </view>
              <view class="material-meta">
                <text v-if="displayText(item.material, '')">材质 {{ displayText(item.material) }}</text>
                <text v-if="displayText(item.exceptionId || item.exception_id, '')">异常ID {{ displayText(item.exceptionId || item.exception_id) }}</text>
              </view>
            </view>
          </view>

          <view v-else-if="isCurrentListEmpty" class="state-card empty-card">
            <uni-icons type="cloud-upload" size="34" color="#94a3b8" />
            <text class="empty-title">{{ emptyTitle }}</text>
            <text class="empty-desc">{{ emptyDesc }}</text>
            <button class="ghost-btn reload-btn" @click="chooseUploadFile">选择文件</button>
          </view>

          <view v-else class="preview-list">
            <view v-for="(item, index) in visiblePreviewRows" :key="rowKey(item, index)" class="material-card">
              <view class="row-topline">
                <text class="row-index">#{{ index + 1 }}</text>
                <view :class="rowStatusClass(item)">
                  <text>{{ rowStatusText(item) }}</text>
                </view>
              </view>

              <view class="material-head">
                <view class="material-main">
                  <text class="material-title">{{ rowTitle(item, index) }}</text>
                  <text class="material-subtitle">{{ rowSubtitle(item) }}</text>
                </view>
              </view>

              <view class="main-fields">
                <view class="field-cell primary">
                  <text>数量</text>
                  <text>{{ numberText(rowValue(item, 'qty', 'quantity')) }}{{ displayText(rowValue(item, 'unit'), '') }}</text>
                </view>
                <view class="field-cell">
                  <text>类型</text>
                  <text>{{ displayText(rowValue(item, 'material_type')) }}</text>
                </view>
                <view class="field-cell">
                  <text>{{ sheetType === 'steel' ? '重量' : '品牌' }}</text>
                  <text>{{ sheetType === 'steel' ? weightText(item) : displayText(rowValue(item, 'brand')) }}</text>
                </view>
              </view>

              <view class="material-meta">
                <text v-if="displayText(rowValue(item, 'material_mark'), '')">材质 {{ displayText(rowValue(item, 'material_mark')) }}</text>
                <text v-if="displayText(rowValue(item, 'brand'), '') && sheetType === 'steel'">品牌 {{ displayText(rowValue(item, 'brand')) }}</text>
                <text v-if="displayText(rowValue(item, 'drawing_flag'), '')">图纸 {{ displayText(rowValue(item, 'drawing_flag')) }}</text>
                <text v-if="displayText(rowValue(item, 'post_treatment'), '')">时效 {{ displayText(rowValue(item, 'post_treatment')) }}</text>
                <text v-if="displayText(rowValue(item, 'milling_surface'), '')">铣面 {{ displayText(rowValue(item, 'milling_surface')) }}</text>
                <text v-if="displayText(rowValue(item, 'grinding'), '')">研磨 {{ displayText(rowValue(item, 'grinding')) }}</text>
                <text v-if="displayText(rowValue(item, 'chamfer_c'), '')">倒角 {{ displayText(rowValue(item, 'chamfer_c')) }}</text>
                <text v-if="displayText(rowValue(item, 'angle_degree'), '')">度数 {{ displayText(rowValue(item, 'angle_degree')) }}</text>
                <text v-if="displayText(rowValue(item, 'deep_cooling'), '')">深冷 {{ displayText(rowValue(item, 'deep_cooling')) }}</text>
              </view>
              <view v-if="rowRemark(item)" class="idle-box">
                <text>{{ rowRemark(item) }}</text>
              </view>
            </view>
          </view>

          <button v-if="hasHiddenRows" class="list-toggle" @click="toggleListExpanded">
            {{ listToggleText }}
          </button>
        </view>

        <view class="page-bottom-space"></view>
      </view>
    </scroll-view>

    <view v-if="showFloatingActions" class="floating-actions">
      <button class="ghost-btn action-btn" @click.stop="clearResult">取消</button>
      <button class="primary-btn action-btn" :disabled="!canConfirmImport || submitting" @click.stop="confirmImport">
        {{ submitting ? '导入中...' : '确认导入' }}
      </button>
    </view>

    <uni-popup ref="approvalPopup" type="bottom" background-color="#ffffff" @change="handleApprovalPopupChange">
      <view class="approval-sheet">
        <view class="approval-sheet-head">
          <view>
            <text class="approval-sheet-title">提交设计审批</text>
            <text class="approval-sheet-subtitle">确认审批流，并为需要指定的节点添加人员</text>
          </view>
          <button class="sheet-close" @click="closeApprovalPicker">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <scroll-view class="approval-scroll" scroll-y :show-scrollbar="false">
          <view class="approval-hero-card">
            <view>
              <text class="approval-eyebrow">设计订单</text>
              <text class="approval-main-title">{{ displayText(currentCard.moldCode) }} {{ designApprovalProcessLabel }}</text>
              <text class="approval-desc">按业务类型确认审批流，再为角色审批节点添加人员。</text>
            </view>
            <view class="approval-type-badge">
              <text>{{ orderTypeLabel }}</text>
            </view>
          </view>

          <view class="approval-summary-grid">
            <view class="approval-summary-item">
              <text>流程名称</text>
              <text>{{ launchProcessName }}</text>
            </view>
            <view class="approval-summary-item">
              <text>当前状态</text>
              <text>{{ approvalPickerLoading ? '读取审批节点' : '提交前配置' }}</text>
            </view>
            <view class="approval-summary-item">
              <text>业务类型</text>
              <text>{{ orderTypeLabel }}</text>
            </view>
            <view class="approval-summary-item">
              <text>审批路径</text>
              <text>{{ designApprovalProcessPath }}</text>
            </view>
          </view>

          <view class="approval-flow-panel">
            <view class="approval-section-head">
              <text>审批流程</text>
              <text>{{ approvalNodes.length }} 个节点</text>
            </view>

            <view v-if="approvalPickerLoading" class="approval-loading">
              <uni-icons type="spinner-cycle" size="28" color="#2563eb" />
              <text>正在读取审批流程...</text>
            </view>

            <view v-else-if="approvalRenderNodes.length" class="approval-flow-list">
              <view
                v-for="item in approvalRenderNodes"
                :key="item.terminal ? 'END' : launchNodeCode(item.node)"
                :class="['approval-flow-item', item.terminal ? 'is-end' : nodeLaunchClassName(item.node)]"
              >
                <view class="approval-rail">
                  <view class="approval-dot"></view>
                </view>
                <view class="approval-node-card">
                  <view class="approval-node-head">
                    <view>
                      <text class="approval-node-name">{{ item.terminal ? '结束' : launchNodeName(item.node) }}</text>
                      <text class="approval-node-rule">{{ item.terminal ? '待流转' : launchNodeRuleText(item.node) }}</text>
                    </view>
                    <text class="approval-node-state">{{ item.terminal ? '-' : nodeLaunchStateLabel(item.node) }}</text>
                  </view>

                  <view v-if="!item.terminal && nodeCanSelectUser(item.node)" class="approval-picker">
                    <view v-if="selectedApprovalUser(item.node)" class="selected-person">
                      <view class="person-avatar">
                        <text>{{ personInitial(selectedApprovalUser(item.node).label) }}</text>
                      </view>
                      <view class="person-main">
                        <text>{{ selectedApprovalUser(item.node).label }}</text>
                        <text>{{ userMetaText(selectedApprovalUser(item.node)) || launchNodeName(item.node) }}</text>
                      </view>
                      <button class="person-change" @click="toggleNodePicker(item.node)">更换</button>
                    </view>
                    <button v-else class="add-person-btn" @click="toggleNodePicker(item.node)">+ 添加人员</button>

                    <view v-if="openPickerNodeCode === launchNodeCode(item.node)" class="people-menu">
                      <view class="people-filter-row">
                        <picker :range="launchNodeDeptOptions(item.node)" :value="launchNodeDeptIndex(item.node)" @change="handleNodeDeptFilterChange(item.node, $event)">
                          <view class="people-filter">
                            <text>{{ currentNodeDeptFilter(item.node) || '全部部门' }}</text>
                            <uni-icons type="down" size="14" color="#94a3b8" />
                          </view>
                        </picker>
                        <picker :range="launchNodePostOptions(item.node)" :value="launchNodePostIndex(item.node)" @change="handleNodePostFilterChange(item.node, $event)">
                          <view class="people-filter">
                            <text>{{ currentNodePostFilter(item.node) || '全部岗位' }}</text>
                            <uni-icons type="down" size="14" color="#94a3b8" />
                          </view>
                        </picker>
                      </view>
                      <view class="people-menu-head">
                        <text>可选人员</text>
                        <text>{{ filteredLaunchNodeUsers(item.node).length }}/{{ launchNodeCandidateUsers(item.node).length }}</text>
                      </view>
                      <scroll-view class="people-list" scroll-y :show-scrollbar="false">
                        <button
                          v-for="user in filteredLaunchNodeUsers(item.node)"
                          :key="`${launchNodeCode(item.node)}-${user.value}`"
                          :class="approvalOverrideForm[launchNodeCode(item.node)] === user.value ? 'person-option active' : 'person-option'"
                          @click="selectLaunchNodeUser(item.node, user)"
                        >
                          <view class="candidate-avatar">
                            <text>{{ personInitial(user.label) }}</text>
                          </view>
                          <view class="candidate-main">
                            <view class="candidate-title-row">
                              <text class="candidate-name">{{ user.label }}</text>
                              <text v-if="user.roleName" class="candidate-tag">{{ user.roleName }}</text>
                            </view>
                            <text class="candidate-meta">{{ userCandidateMetaText(user) || launchNodeName(item.node) }}</text>
                          </view>
                          <view class="candidate-check">
                            <uni-icons v-if="approvalOverrideForm[launchNodeCode(item.node)] === user.value" type="checkmarkempty" size="22" color="#2563eb" />
                          </view>
                        </button>
                        <view v-if="!filteredLaunchNodeUsers(item.node).length" class="people-empty">
                          <uni-icons type="info" size="26" color="#94a3b8" />
                          <text>未找到匹配人员</text>
                        </view>
                      </scroll-view>
                    </view>
                  </view>

                  <view v-else class="selected-person auto-person">
                    <view class="person-avatar system">
                      <text>系统</text>
                    </view>
                    <view class="person-main">
                      <text>{{ item.terminal ? '系统' : '自动匹配' }}</text>
                      <text>{{ item.terminal ? '待流转' : '按流程模板处理' }}</text>
                    </view>
                  </view>
                </view>
              </view>
            </view>

            <view v-else class="approval-empty">
              <uni-icons type="info" size="30" color="#94a3b8" />
              <text>暂未读取到审批节点，请检查流程定义。</text>
            </view>
          </view>
        </scroll-view>

        <view class="approval-footer">
          <button class="ghost-btn footer-btn" @click="closeApprovalPicker">取消</button>
          <button class="primary-btn footer-btn" :disabled="approvalPickerLoading || approvalSubmitting || !approvalNodes.length" @click="submitApprovalPicker">
            {{ approvalSubmitting ? '提交中...' : '提交设计审批' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { useToast } from '../../../hooks/useToast'
import { authGuard } from '../../../router/guard'
import { designUploadApi } from '../../../api/design/upload'

const ACCESS_PERMISSIONS = [
  'design:upload:list',
  'design:upload:parse',
  'design:upload:import',
  'design:upload:change',
  'ai:procurementConversation:designUser',
  'ai:procurementConversation:designManager',
]

const toast = useToast()
const loaded = ref(false)
const uploading = ref(false)
const submitting = ref(false)
const sheetType = ref('hardware')
const previewRows = ref([])
const listExpanded = ref(false)
const approvalPopup = ref(null)
const approvalPickerOpen = ref(false)
const approvalPickerLoading = ref(false)
const approvalSubmitting = ref(false)
const approvalLaunchConfig = ref(null)
const approvalOverrideForm = reactive({})
const approvalPickerFilters = reactive({})
const openPickerNodeCode = ref('')
const COLLAPSED_ROW_COUNT = 8

const currentCard = reactive(createEmptyCard())
const repairCard = reactive(createEmptyRepairCard())

const sheetTypeOptions = [
  { text: '五金清单', tabText: '五金', value: 'hardware', short: '五', desc: '标准件、外购件清单', accept: 'Excel/CSV' },
  { text: '钢料清单', tabText: '钢料', value: 'steel', short: '钢', desc: '钢料明细与重量预览', accept: 'Excel/CSV' },
  { text: '修模改模', tabText: '修模改模', value: 'mold_repair', short: '修', desc: '图纸识别并创建异常', accept: 'DXF/PDF' },
]
const orderTypeOptions = [
  { text: '新模', value: 'new_model' },
  { text: '改模', value: 'modify_model' },
]
const urgencyOptions = [
  { text: '普通', value: 'normal' },
  { text: '加急', value: 'urgent' },
]

const hasUploadResult = computed(() => {
  if (sheetType.value === 'mold_repair') return Boolean(repairCard.fileName || repairCard.totalExceptions)
  return Boolean(currentCard.sessionId || currentCard.fileName)
})
const summaryCount = computed(() => sheetType.value === 'mold_repair' ? repairCard.totalExceptions || repairExceptions.value.length || 0 : previewRows.value.length || 0)
const canConfirmImport = computed(() => Boolean(currentCard.sessionId && currentCard.canImport && !currentCard.errors.length && !currentCard.requestNo))
const showFloatingActions = computed(() => hasUploadResult.value && sheetType.value !== 'mold_repair')
const currentSheetType = computed(() => sheetTypeOptions.find((item) => item.value === sheetType.value) || sheetTypeOptions[0])
const sheetTypeLabel = computed(() => currentSheetType.value?.text || '设计')
const orderTypeIndex = computed(() => Math.max(orderTypeOptions.findIndex((item) => item.value === currentCard.designOrderType), 0))
const urgencyIndex = computed(() => Math.max(urgencyOptions.findIndex((item) => item.value === currentCard.urgencyLevel), 0))
const orderTypeLabel = computed(() => orderTypeOptions[orderTypeIndex.value]?.text || '新模')
const urgencyLabel = computed(() => urgencyOptions[urgencyIndex.value]?.text || '普通')
const previewTipText = computed(() => {
  if (sheetType.value === 'mold_repair') {
    return repairExceptions.value.length ? `共 ${repairExceptions.value.length} 条修模改模异常` : '上传图纸后显示异常明细'
  }
  return previewRows.value.length ? `共 ${previewRows.value.length} 条，字段同步电脑端预览表` : `上传${sheetTypeLabel.value}后显示明细`
})
const resultTitle = computed(() => sheetType.value === 'mold_repair' ? displayText(repairCard.fileName, '修模改模结果') : displayText(currentCard.fileName, '设计上传结果'))
const resultSubtitle = computed(() => {
  if (sheetType.value === 'mold_repair') return `${displayText(repairCard.factoryModel)} · ${displayText(repairCard.statusText, '已处理')}`
  return `${displayText(currentCard.moldCode)} · ${sheetTypeLabel.value} · ${currentCard.previewRows.length} 条`
})
const resultStatusText = computed(() => {
  if (sheetType.value === 'mold_repair') return repairCard.totalExceptions ? '已上报' : '已处理'
  if (currentCard.requestNo) return '已提交'
  if (!currentCard.canImport) return '待修正'
  return '可提交'
})
const resultStatusClass = computed(() => {
  if (currentCard.requestNo || sheetType.value === 'mold_repair') return 'status-pill status-success'
  if (!currentCard.canImport) return 'status-pill status-warning'
  return 'status-pill status-primary'
})
const noticeList = computed(() => {
  const source = sheetType.value === 'mold_repair' ? repairCard : currentCard
  return [
    ...source.errors.map((text) => ({ type: 'error', text })),
    ...source.warnings.map((text) => ({ type: 'warning', text })),
  ].filter((item) => trimText(item.text))
})
const repairExceptions = computed(() => repairCard.exceptions.length ? repairCard.exceptions : [])
const visiblePreviewRows = computed(() => listExpanded.value ? previewRows.value : previewRows.value.slice(0, COLLAPSED_ROW_COUNT))
const visibleRepairRows = computed(() => listExpanded.value ? repairExceptions.value : repairExceptions.value.slice(0, COLLAPSED_ROW_COUNT))
const activeRowCount = computed(() => sheetType.value === 'mold_repair' ? repairExceptions.value.length : previewRows.value.length)
const isCurrentListEmpty = computed(() => activeRowCount.value === 0)
const hasHiddenRows = computed(() => activeRowCount.value > COLLAPSED_ROW_COUNT)
const hiddenCount = computed(() => Math.max(activeRowCount.value - COLLAPSED_ROW_COUNT, 0))
const listToggleText = computed(() => listExpanded.value ? '收起明细' : `展开全部 ${hiddenCount.value} 条`)
const emptyTitle = computed(() => sheetType.value === 'mold_repair' ? '请先上传修模改模图纸' : `请先上传${sheetTypeLabel.value}`)
const emptyDesc = computed(() => sheetType.value === 'mold_repair' ? '识别后的修模改模异常会在这里预览' : `${sheetTypeLabel.value}解析后，明细会在这里预览`)
const approvalNodes = computed(() => {
  const nodes = approvalLaunchConfig.value?.nodes || []
  return nodes.filter((node) => nodeTypeValue(node) === 'approval')
})
const selectableApprovalNodes = computed(() => approvalNodes.value.filter((node) => nodeCanSelectUser(node)))
const approvalRenderNodes = computed(() => {
  if (!approvalNodes.value.length) return []
  return [
    ...approvalNodes.value.map((node) => ({ node, terminal: false })),
    { terminal: true, node: { nodeCode: 'END', nodeName: '结束', nodeType: 'end' } },
  ]
})
const designApprovalProcessLabel = computed(() => String(currentCard.designOrderType || 'new_model') === 'new_model' ? '设计新模审批' : '修改模审批')
const launchProcessName = computed(() => {
  const process = approvalLaunchConfig.value?.process || {}
  return process.processName || process.process_name || designApprovalProcessLabel.value
})
const designApprovalProcessPath = computed(() => approvalNodes.value.map((node) => launchNodeName(node).replace(/审批$/, '')).join(' -> ') || '-')

function createEmptyCard() {
  return {
    sessionId: 0,
    fileName: '',
    sheetType: '',
    moldCode: '',
    moldCodeMatched: false,
    warnings: [],
    errors: [],
    validationWarnings: [],
    validationErrors: [],
    previewRows: [],
    canImport: false,
    parseCanImport: false,
    duplicateUpload: false,
    duplicateRequestNo: '',
    totalQuantity: 0,
    expectedDate: '',
    designOrderType: 'new_model',
    designOrderSubType: '',
    urgencyLevel: 'normal',
    requestNo: '',
    statusText: '',
  }
}

function createEmptyRepairCard() {
  return {
    fileName: '',
    factoryModel: '',
    oldDxf: '',
    summaryModify: 0,
    summaryAdd: 0,
    summaryDelete: 0,
    totalExceptions: 0,
    exceptions: [],
    warnings: [],
    errors: [],
    statusText: '',
  }
}

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}

function numberValue(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function numberText(value) {
  return numberValue(value).toFixed(3).replace(/\.?0+$/, '') || '0'
}

function normalizeList(value) {
  return Array.isArray(value) ? value.filter((item) => trimText(item)) : []
}

function uniqueMessages(values = []) {
  return Array.from(new Set(values.map((item) => trimText(item)).filter(Boolean)))
}

function isEffectivelyEmptyPreviewRow(row = {}) {
  const identity = trimText(rowValue(row, 'item_name', 'itemName', 'material_name', 'materialName', 'spec_raw', 'specRaw', 'specification', 'item_code_full', 'itemCodeFull', 'material_no', 'materialNo'))
  const quantity = numberValue(rowValue(row, 'qty', 'quantity'))
  return !identity && quantity <= 0
}

function filterImportablePreviewRows(rows = []) {
  return Array.isArray(rows) ? rows.filter((row) => !isEffectivelyEmptyPreviewRow(row)) : []
}

function firstArrayValue(...values) {
  return values.find((value) => Array.isArray(value)) || []
}

function designPayloadObjects(source = {}) {
  const queue = [source]
  const result = []
  const seen = new Set()
  while (queue.length && result.length < 12) {
    const item = queue.shift()
    if (!item || typeof item !== 'object' || seen.has(item)) continue
    seen.add(item)
    result.push(item)
    ;['data', 'result', 'payload', 'state', 'card', 'parseResult', 'parse_result', 'designUpload', 'design_upload'].forEach((key) => {
      if (item[key] && typeof item[key] === 'object') queue.push(item[key])
    })
  }
  return result
}

function resolveDesignPayload(source = {}) {
  return designPayloadObjects(source).find((item) => {
    return [
      item.previewRows,
      item.preview_rows,
      item.rows,
      item.items,
      item.details,
      item.materials,
      item.errors,
      item.warnings,
      item.sessionId,
      item.session_id,
      item.fileName,
      item.file_name,
      item.moldCode,
      item.mold_code,
    ].some((value) => value !== undefined && value !== null)
  }) || source
}

function payloadValue(source = {}, ...keys) {
  for (const item of designPayloadObjects(source)) {
    for (const key of keys) {
      const value = item[key]
      if (value !== undefined && value !== null && value !== '') return value
    }
  }
  return undefined
}

function resolvePreviewRows(source = {}) {
  for (const item of designPayloadObjects(source)) {
    const rows = firstArrayValue(item.previewRows, item.preview_rows, item.rows, item.items, item.details, item.materials)
    if (rows.length) return rows
  }
  return []
}

function normalizeCard(source = {}) {
  const payload = resolveDesignPayload(source)
  const sourceRows = resolvePreviewRows(source)
  const importableRows = filterImportablePreviewRows(sourceRows)
  return {
    ...createEmptyCard(),
    sessionId: Number(payload.sessionId ?? payload.session_id ?? 0),
    fileName: payload.fileName ?? payload.file_name ?? '',
    sheetType: payload.sheetType ?? payload.sheet_type ?? sheetType.value,
    moldCode: payload.moldCode ?? payload.mold_code ?? '',
    moldCodeMatched: Boolean(payload.moldCodeMatched ?? payload.mold_code_matched),
    warnings: normalizeList(payload.warnings),
    errors: normalizeList(payload.errors),
    validationWarnings: normalizeList(payload.validationWarnings || payload.validation_warnings),
    validationErrors: normalizeList(payload.validationErrors || payload.validation_errors),
    previewRows: importableRows,
    canImport: Boolean(payload.canImport ?? payload.can_import),
    parseCanImport: Boolean(payload.parseCanImport ?? payload.parse_can_import ?? payload.canImport ?? payload.can_import),
    duplicateUpload: Boolean(payload.duplicateUpload ?? payload.duplicate_upload),
    duplicateRequestNo: payload.duplicateRequestNo ?? payload.duplicate_request_no ?? '',
    totalQuantity: importableRows.reduce((sum, row) => sum + numberValue(rowValue(row, 'qty', 'quantity')), 0),
    expectedDate: payload.expectedDate ?? payload.expected_date ?? '',
    designOrderType: payload.designOrderType ?? payload.design_order_type ?? 'new_model',
    designOrderSubType: payload.designOrderSubType ?? payload.design_order_sub_type ?? '',
    urgencyLevel: payload.urgencyLevel ?? payload.urgency_level ?? 'normal',
    requestNo: payload.requestNo ?? payload.request_no ?? '',
    statusText: payload.statusText ?? payload.status_text ?? '',
  }
}

function normalizeRepairCard(source = {}, fileName = '') {
  return {
    ...createEmptyRepairCard(),
    fileName: source.fileName ?? source.file_name ?? fileName,
    factoryModel: source.factoryModel ?? source.factory_model ?? '',
    oldDxf: source.oldDxf ?? source.old_dxf ?? '',
    summaryModify: Number(source.summaryModify ?? source.summary_modify ?? 0),
    summaryAdd: Number(source.summaryAdd ?? source.summary_add ?? 0),
    summaryDelete: Number(source.summaryDelete ?? source.summary_delete ?? 0),
    totalExceptions: Number(source.totalExceptions ?? source.total_exceptions ?? 0),
    exceptions: Array.isArray(source.exceptions) ? source.exceptions : [],
    warnings: normalizeList(source.warnings),
    errors: normalizeList(source.errors),
    statusText: source.message ?? source.statusText ?? source.status_text ?? '已处理',
  }
}

function applyCard(source) {
  Object.assign(currentCard, normalizeCard(source))
  Object.assign(repairCard, createEmptyRepairCard())
  previewRows.value = [...currentCard.previewRows]
  listExpanded.value = false
  loaded.value = true
}

function mergeValidationResult(card = currentCard, validation = {}) {
  const validationErrors = uniqueMessages(validation.errors || [])
  const validationWarnings = uniqueMessages(validation.warnings || []).filter((item) => !validationErrors.includes(item))
  const baseErrors = uniqueMessages(card.errors || []).filter((item) => !normalizeList(card.validationErrors).includes(item))
  const baseWarnings = uniqueMessages(card.warnings || []).filter((item) => !normalizeList(card.validationWarnings).includes(item))
  const errors = uniqueMessages([...baseErrors, ...validationErrors])
  const warnings = uniqueMessages([...baseWarnings, ...validationWarnings])
    .filter((item) => !errors.includes(item))
  const validationCanImport = validation.canImport ?? validation.can_import
  const parseCanImport = card.parseCanImport ?? card.parse_can_import ?? card.canImport
  return {
    ...card,
    errors,
    warnings,
    validationErrors,
    validationWarnings,
    parseCanImport: Boolean(parseCanImport),
    canImport: Boolean(parseCanImport && validationCanImport !== false && !errors.length),
  }
}

function validatePayloadFromCard(card = currentCard) {
  return {
    sessionId: card.sessionId,
    sheetType: card.sheetType || sheetType.value,
    moldCode: card.moldCode,
    previewRows: card.previewRows,
  }
}

async function validateCurrentCard(card = currentCard) {
  const response = await designUploadApi.validate(validatePayloadFromCard(card))
  if (response.code !== API_CODE_SUCCESS) {
    const message = designUploadFailureMessage(response, '设计上传校验失败')
    return mergeValidationResult(card, { errors: [message], warnings: [message], canImport: false })
  }
  return mergeValidationResult(card, response.data || response || {})
}

function isGenericInterfaceError(message) {
  const text = trimText(message)
  return text.includes('接口异常') || /interface\s+error/i.test(text)
}

function designUploadFailureMessage(source = {}, fallback = '设计上传处理失败') {
  const errors = normalizeList(payloadValue(source, 'errors'))
  const warnings = normalizeList(payloadValue(source, 'warnings'))
  const message = trimText(errors[0] || warnings[0] || payloadValue(source, 'message', 'msg', 'error', 'detail'))
  if (message && !isGenericInterfaceError(message)) return message
  if (sheetType.value === 'mold_repair') {
    return '解析失败：请确认上传的是修模改模图纸文件，或稍后重试'
  }
  return `解析失败：请确认上传的是${sheetTypeLabel.value} Excel/CSV，文件内容与当前类型一致`
}

function responseHasUsableDesignPayload(response = {}) {
  if (sheetType.value === 'mold_repair') {
    const payload = response.data || response
    return Boolean(payload?.factoryModel || payload?.factory_model || Number(payload?.totalExceptions || payload?.total_exceptions || 0) > 0 || Array.isArray(payload?.exceptions))
  }
  const parsedCard = normalizeCard(response.data || response)
  return Boolean(parsedCard.previewRows.length)
}

function applyRepairCard(source, fileName) {
  Object.assign(repairCard, normalizeRepairCard(source, fileName))
  Object.assign(currentCard, createEmptyCard())
  loaded.value = true
  previewRows.value = []
  listExpanded.value = false
}

function clearResult() {
  Object.assign(currentCard, createEmptyCard())
  Object.assign(repairCard, createEmptyRepairCard())
  previewRows.value = []
  listExpanded.value = false
  loaded.value = false
}

function handleSheetTypeTap(index) {
  const next = sheetTypeOptions[index]?.value || 'hardware'
  if (next === sheetType.value) return
  sheetType.value = next
  clearResult()
}

function handleExpectedDateChange(event) {
  currentCard.expectedDate = event?.detail?.value || ''
}

function handleOrderTypeChange(event) {
  const index = Number(event?.detail?.value ?? 0)
  currentCard.designOrderType = orderTypeOptions[index]?.value || 'new_model'
}

function handleUrgencyChange(event) {
  const index = Number(event?.detail?.value ?? 0)
  currentCard.urgencyLevel = urgencyOptions[index]?.value || 'normal'
}

function toggleListExpanded() {
  listExpanded.value = !listExpanded.value
}

function isAndroidApp() {
  const info = uni.getSystemInfoSync?.() || {}
  return info.platform === 'android' && typeof plus !== 'undefined'
}

function chooseErrorMessage(error) {
  const message = trimText(error?.errMsg || error?.message || error)
  if (!message || /cancel/i.test(message) || message.includes('取消')) return ''
  return message
}

function chooseFileCompat() {
  return new Promise((resolve, reject) => {
    if (isAndroidApp()) {
      chooseAndroidFile().then(resolve).catch(reject)
      return
    }
    const extensions = sheetType.value === 'mold_repair' ? ['dxf', 'dwg', 'pdf', 'zip'] : ['xls', 'xlsx', 'csv']
    const options = {
      count: 1,
      type: 'all',
      extension: extensions,
      success: resolve,
      fail: (error) => {
        if (isAndroidApp()) {
          chooseAndroidFile().then(resolve).catch(reject)
          return
        }
        reject(error)
      },
    }
    if (typeof uni.chooseFile === 'function') {
      uni.chooseFile(options)
      return
    }
    if (typeof uni.chooseMessageFile === 'function') {
      uni.chooseMessageFile({ ...options, type: 'file' })
      return
    }
    reject(new Error(isAndroidApp() ? '当前 Android 运行环境不支持文件选择' : '当前平台不支持选择文件'))
  })
}

function chooseAndroidFile() {
  return new Promise((resolve, reject) => {
    try {
      const main = plus.android.runtimeMainActivity()
      const Intent = plus.android.importClass('android.content.Intent')
      const intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
      intent.addCategory(Intent.CATEGORY_OPENABLE)
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      intent.setType('*/*')
      main.onActivityResult = (requestCode, resultCode, data) => {
        if (requestCode !== 8138) return
        try {
          if (resultCode !== -1 || !data) {
            reject(new Error('已取消选择文件'))
            return
          }
          plus.android.importClass(data)
          const uri = data.getData()
          if (!uri) {
            reject(new Error('未获取到文件路径'))
            return
          }
          resolveAndroidUri(uri).then(resolve).catch(reject)
        } catch (error) {
          reject(error)
        }
      }
      main.startActivityForResult(intent, 8138)
    } catch (error) {
      reject(error)
    }
  })
}

function androidUriDisplayName(uri) {
  try {
    const main = plus.android.runtimeMainActivity()
    const resolver = main.getContentResolver()
    plus.android.importClass(resolver)
    const OpenableColumns = plus.android.importClass('android.provider.OpenableColumns')
    const cursor = resolver.query(uri, null, null, null, null)
    if (!cursor) return ''
    plus.android.importClass(cursor)
    try {
      const index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
      if (index >= 0 && cursor.moveToFirst()) return trimText(cursor.getString(index))
    } finally {
      cursor.close()
    }
  } catch (error) {
    return ''
  }
  return ''
}

function normalizeAndroidFileName(uri) {
  const displayName = androidUriDisplayName(uri)
  if (displayName) return displayName
  const raw = trimText(uri?.getLastPathSegment?.() || uri)
  const decoded = decodeURIComponent(raw.split('/').pop() || raw)
  return decoded || '设计上传文件'
}

function sanitizeCacheFileName(fileName) {
  return trimText(fileName || `design-upload-${Date.now()}`).replace(/[\\/:*?"<>|]+/g, '_')
}

function copyAndroidUriToCache(uri, fileName) {
  return new Promise((resolve, reject) => {
    let inputStream
    let outputStream
    let inputChannel
    let outputChannel
    try {
      const main = plus.android.runtimeMainActivity()
      const resolver = main.getContentResolver()
      plus.android.importClass(resolver)
      inputStream = resolver.openInputStream(uri)
      if (!inputStream) {
        reject(new Error('无法读取所选文件'))
        return
      }
      const File = plus.android.importClass('java.io.File')
      const FileOutputStream = plus.android.importClass('java.io.FileOutputStream')
      const outFile = new File(main.getCacheDir(), `${Date.now()}_${sanitizeCacheFileName(fileName)}`)
      outputStream = new FileOutputStream(outFile)
      try {
        const Channels = plus.android.importClass('java.nio.channels.Channels')
        inputChannel = Channels.newChannel(inputStream)
        outputChannel = outputStream.getChannel()
        let position = 0
        let copied = outputChannel.transferFrom(inputChannel, position, 1024 * 1024)
        while (copied > 0) {
          position += copied
          copied = outputChannel.transferFrom(inputChannel, position, 1024 * 1024)
        }
      } catch (channelError) {
        let value = inputStream.read()
        while (value !== -1) {
          outputStream.write(value)
          value = inputStream.read()
        }
      }
      outputStream.flush()
      resolve(outFile.getAbsolutePath())
    } catch (error) {
      reject(error)
    } finally {
      try { inputChannel?.close?.() } catch (error) {}
      try { outputChannel?.close?.() } catch (error) {}
      try { inputStream?.close?.() } catch (error) {}
      try { outputStream?.close?.() } catch (error) {}
    }
  })
}

async function resolveAndroidUri(uri) {
  const fileName = normalizeAndroidFileName(uri)
  const scheme = trimText(uri?.getScheme?.()).toLowerCase()
  if (scheme === 'file') {
    return { tempFiles: [{ path: uri.getPath(), name: fileName }] }
  }
  const cachedPath = await copyAndroidUriToCache(uri, fileName)
  return { tempFiles: [{ path: cachedPath, name: fileName }] }
}

function normalizeChosenFile(result = {}) {
  const file = result.tempFiles?.[0] || result.tempFilePaths?.[0]
  if (typeof file === 'string') return { path: file, name: file.split(/[\\/]/).pop() || '设计上传文件' }
  return {
    path: file?.path || file?.tempFilePath || '',
    name: file?.name || file?.file?.name || file?.path?.split(/[\\/]/).pop() || file?.tempFilePath?.split(/[\\/]/).pop() || '设计上传文件',
  }
}

async function chooseUploadFile() {
  if (uploading.value) return
  let chosen
  try {
    chosen = normalizeChosenFile(await chooseFileCompat())
  } catch (error) {
    const message = chooseErrorMessage(error)
    if (message) toast.showErrorToast(`选择文件失败：${message}`)
    return
  }
  if (!chosen.path) {
    toast.showErrorToast('未选择文件')
    return
  }
  await uploadSelectedFile(chosen)
}

async function uploadSelectedFile(file) {
  uploading.value = true
  try {
    const response = sheetType.value === 'mold_repair'
      ? await designUploadApi.uploadMoldRepair(file.path, file.name)
      : await designUploadApi.parse(file.path, sheetType.value, file.name)
    if (response.code !== API_CODE_SUCCESS && !responseHasUsableDesignPayload(response)) {
      toast.showErrorToast(designUploadFailureMessage(response, '设计上传处理失败'))
      return
    }
    if (sheetType.value === 'mold_repair') {
      applyRepairCard(response.data || response, file.name)
      toast.showSuccessToast(response.message || '修模改模已处理')
    } else {
      const parsedCard = normalizeCard(response.data || response)
      if (!parsedCard.previewRows.length) {
        applyCard(parsedCard)
        toast.showErrorToast(designUploadFailureMessage(response, '设计上传解析失败'))
        return
      }
      const checkedCard = await validateCurrentCard(parsedCard)
      applyCard(checkedCard)
      if (checkedCard.errors.length) {
        toast.showErrorToast(checkedCard.errors[0] || '设计上传校验未通过')
      } else {
        toast.showSuccessToast(`已解析文件：${file.name}`)
      }
    }
  } catch (error) {
    toast.showErrorToast(designUploadFailureMessage(error, '设计上传处理失败'))
  } finally {
    uploading.value = false
  }
}

async function confirmImport() {
  if (!canConfirmImport.value || submitting.value) return
  const checkedCard = await validateCurrentCard(currentCard)
  applyCard(checkedCard)
  if (checkedCard.errors.length || !checkedCard.canImport) {
    toast.showErrorToast(checkedCard.errors[0] || '设计上传校验未通过，请先修正明细')
    return
  }
  approvalPickerLoading.value = true
  approvalLaunchConfig.value = null
  openPickerNodeCode.value = ''
  resetApprovalOverrideForm()
  approvalPopup.value?.open?.('bottom')
  try {
    const response = await designUploadApi.getApprovalLaunchConfig(resolveDesignApprovalProcessCode(currentCard.designOrderType))
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '审批流程读取失败')
      closeApprovalPicker()
      return
    }
    approvalLaunchConfig.value = response.data || response || null
    resetApprovalOverrideForm()
  } finally {
    approvalPickerLoading.value = false
  }
}

function handleApprovalPopupChange(event = {}) {
  approvalPickerOpen.value = Boolean(event.show)
  if (!approvalPickerOpen.value && !approvalSubmitting.value) {
    openPickerNodeCode.value = ''
  }
}

function closeApprovalPicker() {
  approvalPopup.value?.close?.()
}

async function submitApprovalPicker() {
  if (approvalPickerLoading.value || approvalSubmitting.value || !approvalNodes.value.length) return
  const missingNode = selectableApprovalNodes.value.find((node) => {
    return isLaunchNodeRequired(node) && !approvalOverrideForm[launchNodeCode(node)]
  })
  if (missingNode) {
    toast.showErrorToast(`请选择“${launchNodeName(missingNode)}”的审批人员`)
    return
  }
  const approverOverrides = selectableApprovalNodes.value
    .map((node) => ({
      nodeCode: launchNodeCode(node),
      userIds: [Number(approvalOverrideForm[launchNodeCode(node)])].filter(Boolean),
    }))
    .filter((item) => item.userIds.length)
  approvalSubmitting.value = true
  try {
    await submitImport(approverOverrides)
    closeApprovalPicker()
  } finally {
    approvalSubmitting.value = false
  }
}

async function submitImport(approverOverrides = []) {
  submitting.value = true
  try {
    const response = await designUploadApi.confirmImport({
      sessionId: currentCard.sessionId,
      sheetType: currentCard.sheetType || sheetType.value,
      moldCode: currentCard.moldCode,
      designOrderType: currentCard.designOrderType || 'new_model',
      designOrderSubType: currentCard.designOrderSubType || '',
      urgencyLevel: currentCard.urgencyLevel || 'normal',
      expectedDate: currentCard.expectedDate || '',
      totalQuantity: currentCard.totalQuantity,
      approverOverrides,
      previewRows: currentCard.previewRows,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '确认导入失败')
      return
    }
    const data = response.data || response
    currentCard.requestNo = data.draftNo ?? data.draft_no ?? data.requestNo ?? data.request_no ?? ''
    currentCard.statusText = data.message || '已确认导入'
    toast.showSuccessToast(currentCard.statusText)
  } finally {
    submitting.value = false
  }
}

function resolveDesignApprovalProcessCode(designOrderType) {
  return String(designOrderType || 'new_model') === 'new_model'
    ? 'design_new_model_approval'
    : 'design_modify_model_approval'
}

function resetApprovalOverrideForm() {
  Object.keys(approvalOverrideForm).forEach((key) => delete approvalOverrideForm[key])
  Object.keys(approvalPickerFilters).forEach((key) => delete approvalPickerFilters[key])
  selectableApprovalNodes.value.forEach((node) => {
    const code = launchNodeCode(node)
    const defaultUserIds = Array.isArray(node.approverUserIds || node.approver_user_ids)
      ? (node.approverUserIds || node.approver_user_ids).map(Number).filter(Boolean)
      : []
    approvalOverrideForm[code] = defaultUserIds[0] ? String(defaultUserIds[0]) : ''
    approvalPickerFilters[code] = { deptName: '', postName: '' }
  })
}

function launchNodeCode(node = {}) {
  return node.nodeCode || node.node_code || ''
}

function launchNodeName(node = {}) {
  return node.nodeName || node.node_name || '审批节点'
}

function launchNodeRoleIds(node = {}) {
  const value = node.roleIds || node.role_ids || []
  return Array.isArray(value) ? value.map(Number).filter(Boolean) : []
}

function nodeTypeValue(node = {}) {
  return node.nodeType || node.node_type || ''
}

function isLaunchNodeRequired(node = {}) {
  return (node.selectionMode || node.selection_mode) === 'role_user_select'
}

function launchNodeCandidateUsers(node = {}) {
  const users = []
  const seen = new Set()
  const addUser = (source = {}, roleName = '') => {
    const id = Number(source.userId ?? source.user_id)
    if (!id || seen.has(id)) return
    seen.add(id)
    users.push({
      ...source,
      value: String(id),
      label: String(source.nickName || source.nick_name || source.userName || source.user_name || id),
      roleName: roleName || source.roleName || source.role_name || '',
      deptName: source.deptName || source.dept_name || '',
      postNames: normalizeTextList(source.postNames || source.post_names),
    })
  }
  const directUsers = Array.isArray(node.candidateUsers || node.candidate_users) ? (node.candidateUsers || node.candidate_users) : []
  directUsers.forEach((user) => addUser(user))
  const roles = Array.isArray(node.roles) ? node.roles : []
  roles.forEach((role) => {
    const roleName = role.roleName || role.role_name || ''
    const roleUsers = Array.isArray(role.candidateUsers || role.candidate_users) ? (role.candidateUsers || role.candidate_users) : []
    roleUsers.forEach((user) => addUser(user, roleName))
  })
  return users
}

function nodeCanSelectUser(node = {}) {
  const selectionMode = node.selectionMode || node.selection_mode || 'role_auto'
  const approverType = node.approverType || node.approver_type || ''
  const allowOverride = node.allowSubmitterOverride === true || node.allow_submitter_override === true
  return launchNodeCandidateUsers(node).length > 0 && (selectionMode === 'role_user_select' || allowOverride || approverType === 'dept_head')
}

function selectedApprovalUser(node = {}) {
  const selectedId = approvalOverrideForm[launchNodeCode(node)]
  if (!selectedId) return null
  return launchNodeCandidateUsers(node).find((user) => user.value === String(selectedId)) || null
}

function toggleNodePicker(node = {}) {
  const code = launchNodeCode(node)
  ensureNodePickerFilter(node)
  openPickerNodeCode.value = openPickerNodeCode.value === code ? '' : code
}

function selectLaunchNodeUser(node = {}, user = {}) {
  approvalOverrideForm[launchNodeCode(node)] = user.value
  openPickerNodeCode.value = ''
}

function filteredLaunchNodeUsers(node = {}) {
  const filters = ensureNodePickerFilter(node)
  const users = launchNodeCandidateUsers(node)
  return users.filter((user) => {
    const deptMatched = !filters.deptName || user.deptName === filters.deptName
    const postMatched = !filters.postName || user.postNames.includes(filters.postName)
    return deptMatched && postMatched
  })
}

function ensureNodePickerFilter(node = {}) {
  const code = launchNodeCode(node)
  if (!approvalPickerFilters[code]) approvalPickerFilters[code] = { deptName: '', postName: '' }
  return approvalPickerFilters[code]
}

function launchNodeDeptOptions(node = {}) {
  return ['全部部门', ...uniqueTexts(launchNodeCandidateUsers(node).map((user) => user.deptName))]
}

function launchNodePostOptions(node = {}) {
  return ['全部岗位', ...uniqueTexts(launchNodeCandidateUsers(node).flatMap((user) => user.postNames))]
}

function currentNodeDeptFilter(node = {}) {
  return ensureNodePickerFilter(node).deptName
}

function currentNodePostFilter(node = {}) {
  return ensureNodePickerFilter(node).postName
}

function launchNodeDeptIndex(node = {}) {
  const current = currentNodeDeptFilter(node)
  return Math.max(launchNodeDeptOptions(node).findIndex((item) => item === (current || '全部部门')), 0)
}

function launchNodePostIndex(node = {}) {
  const current = currentNodePostFilter(node)
  return Math.max(launchNodePostOptions(node).findIndex((item) => item === (current || '全部岗位')), 0)
}

function handleNodeDeptFilterChange(node = {}, event = {}) {
  const value = launchNodeDeptOptions(node)[Number(event.detail?.value || 0)] || '全部部门'
  ensureNodePickerFilter(node).deptName = value === '全部部门' ? '' : value
}

function handleNodePostFilterChange(node = {}, event = {}) {
  const value = launchNodePostOptions(node)[Number(event.detail?.value || 0)] || '全部岗位'
  ensureNodePickerFilter(node).postName = value === '全部岗位' ? '' : value
}

function normalizeTextList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item || '').trim()).filter(Boolean)
  const text = String(value || '').trim()
  return text ? [text] : []
}

function uniqueTexts(values = []) {
  return Array.from(new Set(values.map((item) => String(item || '').trim()).filter(Boolean)))
}

function userMetaText(user = {}) {
  return uniqueTexts([user.deptName || '', ...(user.postNames || []), user.roleName || '']).join(' / ')
}

function userCandidateMetaText(user = {}) {
  return uniqueTexts([user.deptName || '', ...(user.postNames || [])]).join(' / ')
}

function launchNodeRuleText(node = {}) {
  const selectionMode = node.selectionMode || node.selection_mode
  const approverType = node.approverType || node.approver_type
  if (approverType === 'dept_head') return '不选则自动匹配部门主管，也可以指定本节点审批人'
  if (selectionMode === 'role_user_select') return '发起时必须从该角色人员中选择'
  return '按流程模板自动处理'
}

function nodeLaunchClassName(node = {}) {
  if (selectedApprovalUser(node)) return 'is-approved'
  return nodeCanSelectUser(node) ? 'is-current' : 'is-waiting'
}

function nodeLaunchStateLabel(node = {}) {
  if (selectedApprovalUser(node)) return '已选择'
  return nodeCanSelectUser(node) ? '待选择' : '自动'
}

function personInitial(name = '') {
  const text = String(name || '').trim()
  if (!text) return '-'
  if (/^[A-Za-z0-9_ -]+$/.test(text)) return text.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase()
  return text.slice(-2)
}

function rowKey(item, index) {
  return item.id || item.seq || rowValue(item, 'item_code_full', 'material_no', 'materialNo') || `${index}-${rowTitle(item, index)}`
}

function repairKey(item, index) {
  return item.exceptionId || item.exception_id || item.partNo || item.part_no || index
}

function rowTitle(item = {}, index = 0) {
  return displayText(rowValue(item, 'item_name', 'material_name', 'materialName', 'name', 'part_name', 'partName'), `明细 ${index + 1}`)
}

function rowSubtitle(item = {}) {
  const code = displayText(rowValue(item, 'item_code_full', 'material_no', 'materialNo', 'part_no', 'partNo'), '')
  const spec = displayText(rowValue(item, 'spec_raw', 'specRaw', 'specification'), '')
  const remark = displayText(rowValue(item, 'remark'), '')
  return [code, spec, remark].filter(Boolean).join(' · ') || '-'
}

function rowStatusText(item = {}) {
  if (item.error || item.errors?.length) return '异常'
  if (item.warning || item.warnings?.length) return '提醒'
  if (rowValue(item, 'drawing_flag') === '有图') return '有图'
  return '正常'
}

function rowStatusClass(item = {}) {
  if (item.error || item.errors?.length) return 'item-status status-danger'
  if (item.warning || item.warnings?.length) return 'item-status status-warning'
  if (rowValue(item, 'drawing_flag') === '有图') return 'item-status status-primary'
  return 'item-status status-success'
}

function rowRemark(item = {}) {
  const errors = Array.isArray(item.errors) ? item.errors : []
  const warnings = Array.isArray(item.warnings) ? item.warnings : []
  const drawingMessage = rowValue(item, 'drawing_message')
  return displayText(item.error || item.warning || errors[0] || warnings[0] || drawingMessage, '')
}

function rowValue(item = {}, ...keys) {
  for (const key of keys) {
    const value = item[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') return value
  }
  return ''
}

function weightText(item = {}) {
  const value = rowValue(item, 'weight')
  if (value === '') return '-'
  return `${numberText(value)}kg`
}

async function initPage(options = {}) {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  const allowed = sheetTypeOptions.map((item) => item.value)
  if (allowed.includes(options.sheetType)) sheetType.value = options.sheetType
  loaded.value = true
}

onLoad(initPage)
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#eef3f8; overflow:hidden; }
.page-scroll { height:100%; }
.page-shell { min-height:100%; padding:22rpx 24rpx calc(176rpx + env(safe-area-inset-bottom)); box-sizing:border-box; }
.hero-panel { min-height:176rpx; padding:28rpx; border-radius:18rpx; background:#102033; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-shadow:0 12rpx 30rpx rgba(15,23,42,.12); }
.hero-copy { flex:1; min-width:0; }
.page-title { display:block; font-size:40rpx; line-height:1.25; font-weight:900; color:#fff; }
.page-subtitle { display:block; margin-top:10rpx; font-size:24rpx; line-height:1.45; color:#cbd5e1; }
.hero-count { width:112rpx; height:112rpx; border-radius:18rpx; background:#ffffff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#1d4ed8; flex-shrink:0; }
.hero-count text:first-child { font-size:34rpx; line-height:1; font-weight:900; }
.hero-count text:last-child { margin-top:6rpx; font-size:21rpx; font-weight:800; color:#64748b; }
.top-panel { margin-top:18rpx; }
.type-panel,.result-card,.state-card,.material-card,.list-section { background:#fff; border:2rpx solid #dbe5f1; border-radius:18rpx; box-shadow:0 8rpx 24rpx rgba(15,23,42,.04); }
.type-panel { padding:18rpx; }
.type-scroll { width:100%; white-space:nowrap; }
.type-track { display:flex; align-items:center; min-width:100%; }
.type-chip { width:210rpx; height:86rpx; margin:0 12rpx 0 0; padding:0 16rpx; border:0; border-radius:16rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#475569; display:flex; align-items:center; justify-content:flex-start; gap:12rpx; box-sizing:border-box; }
.type-chip.active { background:#eff6ff; border-color:#93c5fd; color:#2563eb; box-shadow:0 8rpx 20rpx rgba(37,99,235,.12); }
.chip-icon { width:46rpx; height:46rpx; border-radius:13rpx; background:#e2e8f0; color:#475569; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.type-chip.active .chip-icon { background:#2563eb; color:#fff; }
.chip-icon text { font-size:22rpx; font-weight:900; }
.chip-main { flex:1; min-width:0; text-align:left; }
.chip-main text:first-child { display:block; font-size:24rpx; font-weight:900; line-height:1.2; }
.chip-main text:last-child { display:block; margin-top:5rpx; font-size:19rpx; font-weight:800; color:#94a3b8; line-height:1.2; }
.type-chip.active .chip-main text:last-child { color:#3b82f6; }
.upload-row { margin-top:14rpx; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.upload-current { flex:1; min-width:0; }
.upload-current text:first-child { display:block; font-size:21rpx; color:#94a3b8; }
.upload-current text:last-child { display:block; margin-top:4rpx; font-size:27rpx; font-weight:900; color:#0f172a; }
.upload-button { width:196rpx; height:70rpx; margin:0; padding:0 18rpx; border:0; border-radius:14rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:900; flex-shrink:0; }
.upload-button[disabled] { opacity:.65; }
.result-card { margin-top:16rpx; padding:22rpx; }
.result-head,.result-actions,.list-head,.material-head,.row-topline { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.result-main,.material-main { flex:1; min-width:0; }
.result-title,.empty-title,.material-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.result-subtitle,.section-tip,.empty-desc,.material-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-warning { background:#fffbeb; border-color:#fde68a; color:#d97706; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.metric-grid { display:grid; grid-template-columns:1fr .72fr .72fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:28rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.config-panel { margin-top:18rpx; padding-top:18rpx; border-top:2rpx solid #eef2f7; }
.config-head { display:flex; align-items:flex-end; justify-content:space-between; gap:16rpx; margin-bottom:16rpx; }
.config-head text:first-child { font-size:27rpx; font-weight:900; color:#0f172a; }
.config-head text:last-child { font-size:21rpx; color:#94a3b8; }
.form-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.form-grid .field-block:first-child { grid-column:1 / 3; }
.choice-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; margin-top:16rpx; }
.field-grid { margin-top:18rpx; display:grid; grid-template-columns:1fr; gap:16rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.form-input { width:100%; height:70rpx; padding:0 18rpx; border-radius:12rpx; border:2rpx solid #dbe5f1; background:#f8fafc; color:#0f172a; font-size:25rpx; font-weight:800; box-sizing:border-box; }
.date-input,.select-input { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.select-input text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.input-placeholder,.input-placeholder-text { color:#94a3b8; font-weight:600; }
.input-value { color:#0f172a; font-weight:800; }
.notice-list { margin-top:14rpx; display:flex; flex-direction:column; gap:10rpx; }
.notice-box { margin-top:14rpx; padding:14rpx; border-radius:12rpx; font-size:23rpx; line-height:1.45; }
.notice-box.warning { background:#fffbeb; color:#92400e; }
.notice-box.danger { background:#fef2f2; color:#b91c1c; }
.notice-box.success { background:#ecfdf5; color:#15803d; }
button::after { border:0; }
.ghost-btn,.primary-btn { margin:0; padding:0; border:0; height:68rpx; border-radius:14rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-btn[disabled] { opacity:.48; }
.result-actions { align-items:center; margin-top:20rpx; }
.action-btn { flex:1; }
.list-section { margin-top:18rpx; padding:20rpx; }
.list-head { align-items:center; margin-bottom:16rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.sheet-badge { flex-shrink:0; min-width:86rpx; height:46rpx; padding:0 14rpx; border-radius:999rpx; background:#eef4ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:900; }
.preview-list,.repair-list { display:flex; flex-direction:column; gap:14rpx; }
.material-card { padding:18rpx; box-shadow:none; }
.row-topline { align-items:center; margin-bottom:10rpx; }
.row-index { color:#94a3b8; font-size:22rpx; font-weight:900; }
.item-status { flex-shrink:0; padding:7rpx 12rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; }
.item-status text { font-size:21rpx; font-weight:900; }
.main-fields { display:grid; grid-template-columns:.72fr 1fr 1fr; gap:10rpx; margin-top:14rpx; }
.field-cell { min-width:0; padding:14rpx 12rpx; border-radius:12rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.field-cell.primary { background:#eef4ff; border-color:#bfdbfe; }
.field-cell text:first-child { display:block; font-size:20rpx; color:#64748b; }
.field-cell text:last-child { display:block; margin-top:6rpx; font-size:24rpx; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.field-cell.primary text:last-child { color:#2563eb; }
.material-meta { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:12rpx; }
.material-meta text { padding:7rpx 12rpx; border-radius:999rpx; background:#f1f5f9; color:#475569; font-size:21rpx; }
.idle-box { margin-top:12rpx; padding:12rpx; border-radius:12rpx; background:#fff7ed; color:#9a3412; font-size:22rpx; line-height:1.45; }
.empty-card { min-height:360rpx; padding:42rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; box-shadow:none; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.list-toggle { width:100%; height:72rpx; margin:18rpx 0 0; padding:0; border:0; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#2563eb; font-size:24rpx; font-weight:900; }
.floating-actions { position:fixed; left:0; right:0; bottom:0; z-index:20; padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); background:rgba(255,255,255,.96); border-top:2rpx solid #e2e8f0; box-shadow:0 -10rpx 24rpx rgba(15,23,42,.08); display:flex; gap:14rpx; box-sizing:border-box; }
.floating-actions .ghost-btn,.floating-actions .primary-btn { height:76rpx; border-radius:16rpx; }
.page-bottom-space { height:12rpx; }
.approval-sheet { height:86vh; max-height:1180rpx; border-radius:28rpx 28rpx 0 0; background:#fff; display:flex; flex-direction:column; overflow:hidden; }
.approval-sheet-head { padding:24rpx 24rpx 18rpx; border-bottom:2rpx solid #eef2f7; display:flex; align-items:flex-start; justify-content:space-between; gap:18rpx; }
.approval-sheet-title { display:block; font-size:32rpx; line-height:1.25; font-weight:900; color:#0f172a; }
.approval-sheet-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.4; color:#64748b; }
.sheet-close { width:60rpx; height:60rpx; margin:0; padding:0; border:0; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.approval-scroll { flex:1; min-height:0; background:#f8fafc; }
.approval-hero-card { margin:20rpx 24rpx 0; padding:22rpx; border-radius:18rpx; background:#ffffff; border:2rpx solid #dbe5f1; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.approval-eyebrow { display:block; font-size:22rpx; font-weight:900; color:#16a34a; }
.approval-main-title { display:block; margin-top:8rpx; font-size:31rpx; line-height:1.3; font-weight:900; color:#0f172a; word-break:break-all; }
.approval-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.approval-type-badge { min-width:76rpx; height:48rpx; padding:0 16rpx; border-radius:10rpx; border:2rpx solid #bbf7d0; background:#f0fdf4; color:#16a34a; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.approval-type-badge text { font-size:22rpx; font-weight:900; }
.approval-summary-grid { margin:16rpx 24rpx 0; display:grid; grid-template-columns:1fr 1fr; border:2rpx solid #dbe5f1; border-radius:18rpx; overflow:hidden; background:#fff; }
.approval-summary-item { min-width:0; padding:16rpx; border-right:2rpx solid #eef2f7; border-bottom:2rpx solid #eef2f7; }
.approval-summary-item:nth-child(2n) { border-right:0; }
.approval-summary-item:nth-last-child(-n+2) { border-bottom:0; }
.approval-summary-item text:first-child { display:block; font-size:21rpx; color:#64748b; }
.approval-summary-item text:last-child { display:block; margin-top:6rpx; font-size:24rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.approval-flow-panel { margin:16rpx 24rpx 28rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; }
.approval-section-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:18rpx; }
.approval-section-head text:first-child { font-size:29rpx; font-weight:900; color:#0f172a; }
.approval-section-head text:last-child { font-size:22rpx; color:#64748b; }
.approval-loading,.approval-empty { min-height:220rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; color:#64748b; font-size:24rpx; gap:12rpx; }
.approval-flow-list { display:flex; flex-direction:column; }
.approval-flow-item { display:flex; align-items:stretch; position:relative; }
.approval-rail { width:42rpx; flex-shrink:0; display:flex; justify-content:center; position:relative; }
.approval-rail::after { content:''; position:absolute; top:28rpx; bottom:-28rpx; width:2rpx; background:#dbe5f1; }
.approval-flow-item:last-child .approval-rail::after { display:none; }
.approval-dot { width:22rpx; height:22rpx; margin-top:10rpx; border-radius:999rpx; background:#cbd5e1; border:6rpx solid #fff; box-shadow:0 0 0 2rpx #dbe5f1; z-index:1; box-sizing:border-box; }
.approval-flow-item.is-current .approval-dot { background:#f97316; box-shadow:0 0 0 2rpx #fed7aa; }
.approval-flow-item.is-approved .approval-dot { background:#2563eb; box-shadow:0 0 0 2rpx #bfdbfe; }
.approval-node-card { flex:1; min-width:0; padding:0 0 16rpx; }
.approval-node-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.approval-node-name { display:block; font-size:26rpx; font-weight:900; color:#0f172a; }
.approval-node-rule { display:block; margin-top:2rpx; font-size:22rpx; line-height:1.35; color:#64748b; }
.approval-node-state { flex-shrink:0; font-size:21rpx; color:#94a3b8; font-weight:800; }
.approval-picker { margin-top:8rpx; }
.selected-person,.person-option { min-height:64rpx; padding:8rpx 12rpx; border-radius:12rpx; background:#f8fafc; border:2rpx solid #e2e8f0; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.selected-person { min-height:82rpx; padding:14rpx 12rpx; }
.person-option { width:100%; min-height:78rpx; margin:0 0 10rpx; padding:12rpx 12rpx; text-align:left; background:#fff; border-color:#e2e8f0; box-shadow:0 4rpx 12rpx rgba(15,23,42,.03); }
.person-option.active { background:#eff6ff; border-color:#93c5fd; box-shadow:0 6rpx 16rpx rgba(37,99,235,.08); }
.person-avatar { width:40rpx; height:40rpx; border-radius:999rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.person-avatar.system { width:58rpx; background:#e0ecff; color:#2563eb; }
.person-avatar text { font-size:18rpx; font-weight:900; }
.person-main { flex:1; min-width:0; }
.person-main text:first-child { display:block; font-size:23rpx; line-height:1.15; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.person-main text:last-child { display:block; margin-top:0; font-size:19rpx; line-height:1.15; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selected-person .person-main text:first-child { line-height:1.25; }
.selected-person .person-main text:last-child { margin-top:6rpx; line-height:1.25; }
.candidate-avatar { width:42rpx; height:42rpx; border-radius:999rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.candidate-avatar text { font-size:17rpx; line-height:1; font-weight:900; }
.candidate-main { flex:1; min-width:0; display:flex; flex-direction:column; justify-content:center; }
.candidate-title-row { display:flex; align-items:center; min-width:0; min-height:28rpx; }
.candidate-name { min-width:0; max-width:170rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#0f172a; font-size:23rpx; line-height:1.2; font-weight:900; }
.candidate-tag { max-width:116rpx; height:30rpx; margin-left:8rpx; padding:0 8rpx; border-radius:999rpx; background:#fff7ed; color:#f97316; font-size:18rpx; line-height:30rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.candidate-meta { display:block; margin-top:6rpx; color:#64748b; font-size:19rpx; line-height:1.2; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.candidate-check { width:34rpx; height:34rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.person-change { width:84rpx; height:48rpx; margin:0; padding:0; border:0; border-radius:10rpx; background:#eff6ff; color:#2563eb; font-size:21rpx; font-weight:900; flex-shrink:0; }
.add-person-btn { width:216rpx; height:54rpx; margin:8rpx 0 0; padding:0; border:0; border-radius:12rpx; background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; font-size:23rpx; font-weight:900; }
.people-menu { margin-top:8rpx; padding:12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; }
.people-filter-row { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-bottom:8rpx; }
.people-filter { height:54rpx; padding:0 12rpx; border-radius:10rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.people-filter text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#334155; font-size:21rpx; font-weight:800; }
.people-menu-head { margin:8rpx 2rpx 6rpx; display:flex; align-items:center; justify-content:space-between; }
.people-menu-head text:first-child { font-size:22rpx; font-weight:900; color:#334155; }
.people-menu-head text:last-child { font-size:21rpx; color:#94a3b8; font-weight:800; }
.people-list { max-height:360rpx; }
.people-empty { min-height:150rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#94a3b8; font-size:23rpx; gap:10rpx; }
.auto-person { margin-top:12rpx; }
.approval-footer { padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:2rpx solid #eef2f7; background:#fff; display:flex; gap:14rpx; }
.footer-btn { flex:1; height:76rpx; }
/* #ifdef APP-PLUS */
.result-head,.result-actions,.list-head,.material-head,.material-meta,.notice-list,.main-fields,.preview-list,.repair-list,.row-topline,.form-grid,.choice-grid,.floating-actions,.config-head,.upload-row,.type-track,.type-chip,.approval-sheet-head,.approval-hero-card,.approval-section-head,.approval-node-head,.selected-person,.person-option,.approval-footer,.people-menu-head,.people-filter,.candidate-title-row { gap:0; }
.result-head > * + *,.result-actions > * + *,.list-head > * + *,.material-head > * + *,.material-meta > * + *,.main-fields > * + *,.row-topline > * + *,.choice-grid > * + *,.floating-actions > * + *,.config-head > * + *,.upload-row > * + *,.type-chip > * + *,.approval-sheet-head > * + *,.approval-hero-card > * + *,.approval-section-head > * + *,.approval-node-head > * + *,.selected-person > * + *,.person-option > * + *,.approval-footer > * + *,.people-menu-head > * + *,.people-filter > * + *,.candidate-title-row > * + * { margin-left:10rpx; }
.notice-list > * + * { margin-top:10rpx; }
.preview-list > * + *,.repair-list > * + *,.approval-flow-list > * + * { margin-top:14rpx; }
.form-grid > * + * { margin-left:0; }
/* #endif */
</style>
