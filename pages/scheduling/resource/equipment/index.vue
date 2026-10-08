<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="12"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多设备"
      loading-more-default-text="上拉加载更多设备"
      @query="queryRows"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 资源配置</text>
            <text class="page-title">设备管理</text>
            <text class="page-subtitle">维护设备状态、加工能力和保养窗口</text>
          </view>
          <view class="summary-actions"><button class="capacity-btn" @click="openCapacityAdjustment"><uni-icons type="gear" size="16" color="#2563eb" /><text>产能调节</text></button><button :class="['batch-btn', { active: selectedEquipmentKeys.length }]" :disabled="!selectedEquipmentKeys.length" @click="openBatchCapability"><text>批量优先级</text><text v-if="selectedEquipmentKeys.length" class="batch-count">{{ selectedEquipmentKeys.length }}</text></button><button class="new-btn" @click="openForm"><uni-icons type="plusempty" size="16" color="#ffffff" /><text>新增</text></button></view>
        </view>

        <view class="stats-grid">
          <view><text>设备</text><text>{{ rows.length }}</text></view>
          <view><text>在用</text><text>{{ activeCount }}</text></view>
          <view><text>停用</text><text>{{ inactiveCount }}</text></view>
          <view><text>预留</text><text>{{ reservedCount }}</text></view>
        </view>

        <view class="search-card">
          <uni-easyinput
            v-model="searchText"
            placeholder="搜索编号 / 名称 / 类别 / 工艺"
            :input-border="false"
            :styles="inputStyles"
            @confirm="reloadRows"
          />
        </view>

        <view class="filter-card">
          <uni-data-select v-model="statusFilter" :localdata="statusOptions" :clear="false" @change="reloadRows" />
          <uni-data-select v-model="categoryFilter" :localdata="categoryOptions" :clear="false" @change="reloadRows" />
          <uni-data-select v-model="subcategoryFilter" :localdata="subcategoryOptions" :clear="false" @change="reloadRows" />
          <uni-data-select v-model="capabilityFilter" :localdata="capabilityOptions" :clear="false" @change="reloadRows" />
        </view>
      </view>

      <view v-if="loading" class="state-card">
        <uni-icons type="spinner-cycle" size="34" color="#2563eb" />
        <text class="empty-title">正在加载设备档案</text>
        <text class="empty-desc">同步资源配置中的设备、工艺能力和维修信息</text>
      </view>

      <view v-else-if="loaded && !filteredRows.length" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无设备档案</text>
        <text class="empty-desc">请调整筛选条件或新增设备</text>
      </view>

      <view v-for="item in visibleRows" :key="item.name" class="equipment-card" @click="openDetail(item)">
        <view class="equipment-head">
          <checkbox class="equipment-check" :checked="selectedEquipmentKeys.includes(item.name)" @click.stop="toggleEquipmentSelection(item.name)" />
          <view class="equipment-main">
            <view class="title-line">
              <text class="equipment-title">{{ equipmentNumberText(item) }}</text>
              <text v-if="item.is_reserved" class="reserved-chip">预留</text><text class="capability-chip" :class="{ repair: item.mold_business_capability === 'repair_modify', history: item.mold_business_capability === 'both' }">{{ moldCapabilityLabel(item.mold_business_capability) }}</text>
            </view>
            <text class="equipment-subtitle">{{ displayText(item.description || item.name) }} / {{ displayText(item.subcategory || item.category, '未分类') }}</text>
          </view>
          <text :class="['status-chip', machineStatusClass(item.machine_status)]">{{ displayText(item.machine_status, '未知') }}</text>
        </view>

        <view class="metric-grid">
          <view><text>品牌</text><text>{{ displayText(item.brand) }}</text></view>
          <view><text>控制系统</text><text>{{ displayText(item.system_software) }}</text></view>
          <view><text>行程</text><text>{{ displayText(item.machine_stroke) }}</text></view>
          <view><text>型号</text><text>{{ displayText(item.equipment_model) }}</text></view>
          <view><text>产能</text><text>{{ formatCapacity(item) }}</text></view>
          <view><text>设备能力</text><text>{{ moldCapabilityLabel(item.mold_business_capability) }}</text></view>
          <view><text>车间</text><text>{{ displayText(item.workshop) }}</text></view>
          <view><text>投产时间</text><text>{{ displayText(item.commission_date) }}</text></view>
        </view>

        <view class="process-box">
          <view class="process-row"><text>支持工序</text><text>{{ processText(item) }}</text></view>
          <view class="process-row"><text>加工精度</text><text>{{ displayText(item.machining_precision) }}</text></view>
          <view class="process-row"><text>加工范围</text><text>{{ displayText(item.part_size_range) }}</text></view>
        </view>

        <view class="card-footer">
          <text>{{ maintenanceText(item) }}</text>
          <view class="card-actions" @click.stop>
            <button class="mini-btn" @click="editRow(item)">编辑</button>
            <button class="mini-btn danger" @click="removeRow(item)">删除</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel form-popup-panel">
        <view class="popup-head form-popup-head">
          <view>
            <text class="popup-title">{{ formMode === 'edit' ? '编辑设备' : '新增设备' }}</text>
            <text class="popup-subtitle">设备编号、状态、能力和支持工艺</text>
          </view>
          <button class="popup-close" @click="closeForm">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-popup-scroll">
          <view class="form-body">
            <view class="two-grid">
              <view class="field-block"><text>设备编号</text><input v-model="form.equipment_number" class="text-input" placeholder="待补编号可暂时留空" /><text class="field-hint">编号全局唯一，改号会同步迁移排程引用。</text></view>
              <view class="field-block"><text>设备类别</text><uni-data-select v-model="form.category" :localdata="categoryFormOptions" /></view>
            </view>
            <view class="two-grid">
              <view class="field-block"><text>设备名称</text><input v-model="form.description" class="text-input" placeholder="请输入设备名称" /></view>
              <view class="field-block"><text>设备子类</text><uni-data-select v-model="form.subcategory" :localdata="subcategoryFormOptions" /></view>
            </view>
            <view class="two-grid">
              <view class="field-block"><text>IP地址</text><input v-model="form.ip_address" class="text-input" placeholder="例如 192.168.3.100" /></view>
              <view class="field-block"><text>采集协议</text><input v-model="form.collection_protocol" class="text-input" placeholder="例如 Modbus TCP、OPC UA" /></view>
            </view>
            <view class="two-grid">
              <view class="field-block"><text>业务类型优先级</text><uni-data-select v-model="form.mold_business_capability" :localdata="capabilityOptions.slice(1)" /></view>
              <view class="field-block"><text>品牌</text><input v-model="form.brand" class="text-input" /></view>
            </view>
            <view class="two-grid">
              <view class="field-block"><text>控制系统</text><input v-model="form.system_software" class="text-input" /></view>
              <view class="field-block"><text>行程</text><input v-model="form.machine_stroke" class="text-input" /></view>
            </view>
            <view class="two-grid">
              <view class="field-block"><text>型号</text><input v-model="form.equipment_model" class="text-input" /></view>
              <view class="field-block"><text>车间</text><input v-model="form.workshop" class="text-input" placeholder="加工部" /></view>
            </view>
            <view class="two-grid">
              <view class="field-block"><text>状态</text><uni-data-select v-model="form.machine_status" :localdata="machineStatusOptions" /></view>
              <view class="field-block"><text>投产时间</text><input v-model="form.commission_date" class="text-input" placeholder="如 2016-03-01" /></view>
            </view>
            <view class="two-grid">
              <view class="field-block"><text>保养开始</text><view class="native-date-picker" @click="openMaintenancePicker('maintenance_start')"><text>{{ dateText(form.maintenance_start) || '选择日期' }}</text><uni-icons type="calendar" size="17" color="#94a3b8" /></view></view>
              <view class="field-block"><text>保养结束</text><view class="native-date-picker" @click="openMaintenancePicker('maintenance_end')"><text>{{ dateText(form.maintenance_end) || '选择日期' }}</text><uni-icons type="calendar" size="17" color="#94a3b8" /></view></view>
            </view>
            <view class="two-grid">
              <view class="field-block"><text>加工精度</text><input v-model.number="form.machining_precision" class="text-input" type="digit" /></view>
              <view class="field-block"><text>产能</text><input v-model="form.capacity_text" class="text-input" placeholder="例如 8小时/天" /></view>
            </view>
            <view class="field-block"><text>支持工序</text><view class="process-picker" @click="openProcessPicker"><text :class="form.supported_process_types.length ? 'has-value' : ''">{{ processSelectionText }}</text><uni-icons type="bottom" size="16" color="#94a3b8" /></view></view>
            <view class="field-block"><text>加工范围</text><input v-model="form.part_size_range" class="text-input" placeholder="如 L<=2500mm, W<=1600mm" /></view>
            <view class="field-block"><text>备注</text><textarea v-model="form.remark" class="textarea-input" placeholder="请输入备注" /></view>
            <button class="submit-btn" :disabled="saving" @click="submitForm">{{ saving ? '保存中...' : '保存设备' }}</button>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.description || detail.name, '设备详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.name) }}</text>
          </view>
          <button class="popup-close" @click="detailPopup?.close()">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="detail-grid">
          <view><text>设备编号</text><text>{{ equipmentNumberText(detail) }}</text></view>
          <view><text>类别</text><text>{{ displayText(detail.category) }}</text></view>
          <view><text>设备子类</text><text>{{ displayText(detail.subcategory) }}</text></view>
          <view><text>IP</text><text>{{ displayText(detail.ip_address) }}</text></view>
          <view><text>采集协议</text><text>{{ displayText(detail.collection_protocol) }}</text></view>
          <view><text>状态</text><text>{{ displayText(detail.machine_status) }}</text></view>
          <view><text>品牌</text><text>{{ displayText(detail.brand) }}</text></view>
          <view><text>控制系统</text><text>{{ displayText(detail.system_software) }}</text></view>
          <view><text>型号</text><text>{{ displayText(detail.equipment_model) }}</text></view>
          <view><text>产能</text><text>{{ formatCapacity(detail) }}</text></view>
          <view><text>车间</text><text>{{ displayText(detail.workshop) }}</text></view>
          <view><text>投产时间</text><text>{{ displayText(detail.commission_date) }}</text></view>
          <view><text>加工精度</text><text>{{ displayText(detail.machining_precision) }}</text></view>
          <view><text>行程</text><text>{{ displayText(detail.machine_stroke) }}</text></view>
          <view><text>设备能力</text><text>{{ moldCapabilityLabel(detail.mold_business_capability) }}</text></view>
          <view><text>保养开始</text><text>{{ dateText(detail.maintenance_start) || '-' }}</text></view>
          <view><text>保养结束</text><text>{{ dateText(detail.maintenance_end) || '-' }}</text></view>
        </view>
        <view class="detail-section">
          <text>支持工艺</text>
          <text>{{ processText(detail) }}</text>
        </view>
        <view class="detail-section">
          <text>加工范围</text>
          <text>{{ displayText(detail.part_size_range) }}</text>
        </view>
        <view class="detail-section">
          <text>备注</text>
          <text>{{ displayText(detail.remark) }}</text>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="capacityPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel capacity-panel">
        <view class="popup-head capacity-popup-head">
          <view><text class="popup-title">产能调节</text><text class="popup-subtitle">设置计划排产时保留的设备产能比例</text></view>
          <button class="popup-close" :disabled="capacitySaving" @click="closeCapacityAdjustment"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="capacity-content">
          <view v-if="capacityLoading" class="capacity-loading"><uni-icons type="spinner-cycle" size="28" color="#2563eb" /><text>正在加载产能策略...</text></view>
          <template v-else>
            <view class="capacity-control">
              <view class="capacity-control-head"><view><text>余量比例</text><text>{{ capacityReservePercent }}%</text></view><view class="capacity-number-input"><input v-model.number="capacityReservePercent" type="number" maxlength="3" @blur="commitCapacityPercent" @confirm="commitCapacityPercent" /><text>%</text></view></view>
              <slider :value="capacityReservePercent" :min="0" :max="100" :step="1" active-color="#1677ff" background-color="#dbe5f1" block-color="#ffffff" block-size="18" @changing="changeCapacityPercent" @change="changeCapacityPercent" />
            </view>
            <text v-if="capacityPreviewLoading" class="capacity-previewing">正在更新预览...</text>
            <view class="capacity-stats"><view v-for="item in capacityStats" :key="item.label" class="capacity-stat"><text>{{ item.value }}</text><text>{{ item.label }}</text></view></view>
            <view v-if="capacityFeedback" :class="['capacity-feedback', capacityFeedbackType]"><uni-icons type="info" size="17" :color="capacityFeedbackType === 'error' ? '#dc2626' : '#1677ff'" /><text>{{ capacityFeedback }}</text></view>
            <view v-for="group in capacityDeviceGroups" :key="group.key" class="capacity-device-group">
              <view class="capacity-device-head"><text>{{ group.title }}</text><text>{{ group.rows.length }} 台</text></view>
              <scroll-view v-if="group.rows.length" scroll-y class="capacity-device-list"><view v-for="row in group.rows" :key="row.equipmentId || row.equipmentCode || row.equipmentName" class="capacity-device-row"><text>{{ row.equipmentCode || row.equipmentName || '-' }}</text><text>{{ row.category || '-' }}</text><text>{{ row.capacityStatusText || row.statusText || '-' }}</text></view></scroll-view>
              <text v-else class="capacity-device-empty">暂无设备</text>
            </view>
          </template>
        </scroll-view>
        <view class="capacity-actions"><button class="capacity-cancel-btn" :disabled="capacitySaving" @click="closeCapacityAdjustment">取消</button><button class="capacity-confirm-btn" :disabled="capacitySaving || !capacityPolicyLoaded" @click="applyCapacityAdjustment">{{ capacitySaving ? '调整中...' : '确认调整' }}</button></view>
      </view>
    </uni-popup>

    <uni-popup ref="batchPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel batch-panel">
        <view class="popup-head">
          <view><text class="popup-title">批量修改业务类型优先级</text><text class="popup-subtitle">已选择 {{ selectedEquipmentKeys.length }} 台设备</text></view>
          <button class="popup-close" @click="batchPopup?.close()"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <view class="batch-notice">
          <uni-icons type="info" size="22" color="#1677ff" />
          <view><text>已选择 {{ selectedEquipmentKeys.length }} 台设备</text><text>本操作只调整设备在新模/修模改模排产中的优先顺序，不改变支持工序、设备状态和实际加工能力。</text></view>
        </view>
        <view class="field-block"><text><text class="required-mark">*</text> 统一设置优先项为</text><view class="batch-capability-picker" @click="openBatchCapabilityPicker"><text>{{ moldCapabilityLabel(batchCapability) }}</text><uni-icons type="bottom" size="16" color="#94a3b8" /></view></view>
        <view class="batch-selected-list"><text>已选设备</text><text>{{ selectedEquipmentKeys.join('、') }}</text></view>
        <button class="submit-btn" :disabled="batchSaving" @click="applyBatchCapability">{{ batchSaving ? '修改中...' : '确认修改' }}</button>
      </view>
    </uni-popup>

    <uni-popup ref="batchCapabilityPickerPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel capability-picker-panel">
        <view class="popup-head"><view><text class="popup-title">选择业务类型优先级</text><text class="popup-subtitle">请选择统一修改后的优先项</text></view><button class="popup-close" @click="batchCapabilityPickerPopup?.close()"><uni-icons type="closeempty" size="22" color="#64748b" /></button></view>
        <view class="capability-picker-list"><view v-for="item in capabilityOptions.slice(1)" :key="item.value" :class="['capability-picker-option', { active: batchCapability === item.value }]" @click="selectBatchCapability(item.value)"><text>{{ item.text }}</text><uni-icons v-if="batchCapability === item.value" type="checkbox-filled" size="21" color="#1677ff" /></view></view>
      </view>
    </uni-popup>

    <uni-popup ref="processPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel process-panel"><view class="popup-head"><view><text class="popup-title">选择支持工艺</text><text class="popup-subtitle">可多选，已选择 {{ form.supported_process_types.length }} 项</text></view><button class="popup-close" @click="processPopup?.close()"><uni-icons type="closeempty" size="22" color="#64748b" /></button></view><scroll-view scroll-y class="process-popup-list"><label v-for="item in processCatalog" :key="item.value" class="process-popup-option"><checkbox :checked="form.supported_process_types.includes(item.value)" @click="toggleProcess(item.value)" /><text>{{ item.label || item.value }}</text></label><text v-if="!processCatalog.length" class="process-empty">暂无可选工艺</text></scroll-view><button class="submit-btn" @click="processPopup?.close()">确认选择</button></view>
    </uni-popup>

    <uni-popup ref="maintenancePopup" type="bottom" background-color="#ffffff">
      <view class="date-wheel-panel"><view class="date-wheel-actions"><button class="cancel" @click="maintenancePopup?.close()">取消</button><button class="done" @click="confirmMaintenancePicker">完成</button></view><picker-view class="date-wheel" :value="maintenancePickerValue" indicator-style="height: 46px;" @change="handleMaintenancePickerChange"><picker-view-column><view v-for="year in maintenanceYears" :key="year" class="date-wheel-item">{{ year }}年</view></picker-view-column><picker-view-column><view v-for="month in maintenanceMonths" :key="month" class="date-wheel-item">{{ String(month).padStart(2, '0') }}月</view></picker-view-column><picker-view-column><view v-for="day in maintenanceDays" :key="day" class="date-wheel-item">{{ String(day).padStart(2, '0') }}日</view></picker-view-column><picker-view-column><view v-for="hour in maintenanceHours" :key="hour" class="date-wheel-item">{{ String(hour).padStart(2, '0') }}时</view></picker-view-column><picker-view-column><view v-for="minute in maintenanceMinutes" :key="minute" class="date-wheel-item">{{ String(minute).padStart(2, '0') }}分</view></picker-view-column><picker-view-column><view v-for="second in maintenanceSeconds" :key="second" class="date-wheel-item">{{ String(second).padStart(2, '0') }}秒</view></picker-view-column></picker-view></view>
    </uni-popup>

  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { capacityReserveApi } from '../../api/scheduling/capacityReserve'
import { schedulingEquipmentApi } from '../../api/scheduling/equipment'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const formPopup = ref(null)
const detailPopup = ref(null)
const capacityPopup = ref(null)
const batchPopup = ref(null)
const batchCapabilityPickerPopup = ref(null)
const processPopup = ref(null)
const maintenancePopup = ref(null)

const initialized = ref(false)
const loading = ref(false)
const loaded = ref(false)
const saving = ref(false)
const batchSaving = ref(false)
const capacityLoading = ref(false)
const capacityPreviewLoading = ref(false)
const capacitySaving = ref(false)
const capacityPolicyLoaded = ref(false)
const capacityReservePercent = ref(30)
const capacityPreview = ref({})
const capacityFeedback = ref('')
const capacityFeedbackType = ref('success')
const rows = ref([])
const visibleRows = ref([])
const processCatalog = ref([])
const searchText = ref('')
const statusFilter = ref('all')
const categoryFilter = ref('all')
const subcategoryFilter = ref('all')
const capabilityFilter = ref('all')
const selectedEquipmentKeys = ref([])
const batchCapability = ref('new_mold')
const formMode = ref('create')
const form = ref(createEmptyForm())
const detail = ref({})
let capacityPreviewTimer = null

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderRadius: '16rpx',
  color: '#0f172a',
}

const DEVICE_CATEGORY_OPTIONS = ['数控类', '电加工设备', '普加工设备']
const DEVICE_SUBCATEGORY_OPTIONS = ['铣床', '磨床', '钻床']
const MOLD_CAPABILITY_OPTIONS = [
  { text: '全部能力', value: 'all' },
  { text: '新模', value: 'new_mold' },
  { text: '修模改模', value: 'repair_modify' },
]
const DISPLAY_TEXT_MAP = new Map([
  ['璁惧绠＄悊', '设备管理'],
  ['璁惧绫诲埆', '设备类别'],
  ['鏁版帶鍔犲伐涓績', '数控加工中心'],
  ['纾ㄥ簥', '磨床'],
  ['鐢靛姞宸?', '电加工'],
  ['鍔犲伐閮?', '加工部'],
  ['鍦ㄧ敤', '在用'],
  ['寰呯淮淇?', '待维修'],
  ['缁翠慨涓?', '维修中'],
  ['鏁呴殰鍋滄満', '故障停机'],
  ['缁翠慨', '维修'],
  ['鍋滅敤', '停用'],
])

const machineStatusOptions = [
  { text: '可用', value: '可用' },
  { text: '在用', value: '在用' },
  { text: '待维修', value: '待维修' },
  { text: '维修中', value: '维修中' },
  { text: '故障停机', value: '故障停机' },
  { text: '停用', value: '停用' },
  { text: '维修', value: '维修' },
  { text: '产能保留/停用', value: '产能保留/停用' },
]

const statusOptions = [
  { text: '全部状态', value: 'all' },
  ...machineStatusOptions,
]

const activeCount = computed(() => rows.value.filter((item) => statusBucket(item.machine_status) === 'active').length)
const inactiveCount = computed(() => rows.value.filter((item) => statusBucket(item.machine_status) === 'inactive').length)
const reservedCount = computed(() => rows.value.filter((item) => item.is_reserved).length)
const categoryOptions = computed(() => [
  { text: '全部类别', value: 'all' },
  ...[
    ...DEVICE_CATEGORY_OPTIONS.filter((option) => rows.value.some((item) => item.category === option)),
    ...Array.from(new Set(rows.value.map((item) => displayText(item.category, '')).filter(Boolean)))
      .filter((value) => !DEVICE_CATEGORY_OPTIONS.includes(value)),
  ].map((value) => ({ text: value, value })),
])
const subcategoryOptions = computed(() => [
  { text: '全部子类', value: 'all' },
  ...Array.from(new Set(rows.value.map((item) => displayText(item.subcategory, '')).filter(Boolean)))
    .sort((left, right) => left.localeCompare(right, 'zh-Hans'))
    .map((value) => ({ text: value, value })),
])
const categoryFormOptions = computed(() => [
  ...new Set([
    ...DEVICE_CATEGORY_OPTIONS,
    ...rows.value.map((item) => displayText(item.category, '')).filter(Boolean),
  ]),
].map((value) => ({ text: value, value })))
const subcategoryFormOptions = computed(() => [
  ...new Set([
    ...DEVICE_SUBCATEGORY_OPTIONS,
    ...rows.value.map((item) => displayText(item.subcategory, '')).filter(Boolean),
  ]),
].map((value) => ({ text: value, value })))
const capabilityOptions = MOLD_CAPABILITY_OPTIONS
const capacityStats = computed(() => {
  const result = capacityPreview.value || {}
  return [
    { label: '余量比例', value: `${capacityReservePercent.value}%` },
    { label: '保留/停用', value: result.reservedCount ?? result.reservedEquipment?.length ?? '-' },
    { label: '可用设备', value: result.enabledCount ?? result.enabledEquipment?.length ?? '-' },
    { label: '不可用', value: result.unavailableCount ?? result.unavailableEquipment?.length ?? '-' },
    { label: '总设备', value: result.totalEquipment ?? result.allEquipment?.length ?? '-' },
    { label: '类别', value: result.category || '全部' },
  ]
})
const capacityDeviceGroups = computed(() => {
  const result = capacityPreview.value || {}
  return [
    { key: 'reserved', title: '保留/停用设备', rows: result.reservedEquipment || [] },
    { key: 'enabled', title: '可用设备', rows: result.enabledEquipment || [] },
    { key: 'unavailable', title: '原停用/不可用设备', rows: result.unavailableEquipment || [] },
  ]
})
const activeMaintenanceField = ref('maintenance_start')
const maintenanceDraft = ref({
  year: new Date().getFullYear(),
  month: new Date().getMonth() + 1,
  day: new Date().getDate(),
  hour: new Date().getHours(),
  minute: new Date().getMinutes(),
  second: new Date().getSeconds(),
})
const maintenanceYears = computed(() => Array.from({ length: 41 }, (_, index) => 2000 + index))
const maintenanceMonths = Array.from({ length: 12 }, (_, index) => index + 1)
const maintenanceHours = Array.from({ length: 24 }, (_, index) => index)
const maintenanceMinutes = Array.from({ length: 60 }, (_, index) => index)
const maintenanceSeconds = Array.from({ length: 60 }, (_, index) => index)
const maintenanceDays = computed(() => {
  const year = Number(maintenanceDraft.value.year) || new Date().getFullYear()
  const month = Number(maintenanceDraft.value.month) || 1
  return Array.from({ length: new Date(year, month, 0).getDate() }, (_, index) => index + 1)
})
const maintenancePickerValue = computed(() => {
  const yearIndex = Math.max(0, maintenanceYears.value.indexOf(Number(maintenanceDraft.value.year)))
  const monthIndex = Math.max(0, Math.min(11, Number(maintenanceDraft.value.month) - 1))
  const dayIndex = Math.max(0, Math.min(maintenanceDays.value.length - 1, Number(maintenanceDraft.value.day) - 1))
  const hourIndex = Math.max(0, Math.min(23, Number(maintenanceDraft.value.hour)))
  const minuteIndex = Math.max(0, Math.min(59, Number(maintenanceDraft.value.minute)))
  const secondIndex = Math.max(0, Math.min(59, Number(maintenanceDraft.value.second)))
  return [yearIndex, monthIndex, dayIndex, hourIndex, minuteIndex, secondIndex]
})
const processSelectionText = computed(() => {
  const selected = form.value.supported_process_types || []
  if (!selected.length) return '请选择支持工艺'
  const labels = selected.map((value) => processCatalog.value.find((item) => item.value === value)?.label || value)
  return labels.length > 3 ? `${labels.slice(0, 3).join('、')} 等${labels.length}项` : labels.join('、')
})

const filteredRows = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return rows.value.filter((item) => {
    if (statusFilter.value !== 'all' && item.machine_status !== statusFilter.value) return false
    if (categoryFilter.value !== 'all' && item.category !== categoryFilter.value) return false
    if (subcategoryFilter.value !== 'all' && item.subcategory !== subcategoryFilter.value) return false
    if (capabilityFilter.value !== 'all' && item.mold_business_capability !== capabilityFilter.value) return false
    if (!keyword) return true
    return [
      item.name,
      item.equipment_number,
      item.description,
      item.category,
      item.subcategory,
      item.machine_status,
      item.brand,
      item.ip_address,
      item.collection_protocol,
      item.equipment_model,
      item.supported_process_display,
      ...(Array.isArray(item.supported_process_labels) ? item.supported_process_labels : []),
    ].some((value) => String(value || '').toLowerCase().includes(keyword))
  }).sort(compareEquipmentName)
})

function createEmptyForm() {
  return {
    name: '',
    equipment_number: '',
    description: '',
    subcategory: '',
    ip_address: '',
    collection_protocol: '',
    category: '',
    workshop: '加工部',
    machine_status: '可用',
    rated_capacity_hours: 8,
    brand: '',
    machine_stroke: '',
    equipment_model: '',
    machining_precision: '',
    capacity_text: '',
    commission_date: '',
    system_software: '',
    part_size_range: '',
    maintenance_start: '',
    maintenance_end: '',
    supported_process_types: [],
    mold_business_capability: 'new_mold',
    remark: '',
  }
}

function normalizeDisplayText(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  let normalized = raw
  for (const [source, target] of DISPLAY_TEXT_MAP.entries()) {
    normalized = normalized.replaceAll(source, target)
  }
  return normalized
}

function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function equipmentNumberText(item = {}) {
  const number = String(item.equipment_number || '').trim()
  if (number) return number
  if (item.is_provisional) return '待补编号'
  return displayText(item.name, '未命名设备')
}

function compareEquipmentName(left, right) {
  const leftPending = Boolean(left?.is_provisional)
  const rightPending = Boolean(right?.is_provisional)
  if (leftPending !== rightPending) return leftPending ? 1 : -1
  const leftName = String(left?.equipment_number || left?.name || '').trim()
  const rightName = String(right?.equipment_number || right?.name || '').trim()
  const leftParts = leftName.split('-')
  const rightParts = rightName.split('-')
  const leftPrefix = leftParts.slice(0, -1).join('-') || leftName
  const rightPrefix = rightParts.slice(0, -1).join('-') || rightName
  const prefixCompare = leftPrefix.localeCompare(rightPrefix, 'en', { sensitivity: 'base' })
  if (prefixCompare !== 0) return prefixCompare
  const leftSuffix = leftParts.length > 1 ? leftParts.at(-1) : leftName
  const rightSuffix = rightParts.length > 1 ? rightParts.at(-1) : rightName
  const leftNumber = Number(leftSuffix)
  const rightNumber = Number(rightSuffix)
  if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber) && leftNumber !== rightNumber) return leftNumber - rightNumber
  return leftSuffix.localeCompare(rightSuffix, 'en', { numeric: true, sensitivity: 'base' })
}

function formatCapacity(record = {}) {
  const text = String(record.capacity_text || '').trim()
  if (text) return text
  const value = Number(record.rated_capacity_hours)
  if (Number.isFinite(value) && value > 0) {
    const display = Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '')
    return `${display}小时/天`
  }
  return '-'
}

function dateText(value) {
  const text = String(value || '').trim()
  return text ? text.replace('T', ' ').replace(/\.\d+/, '').slice(0, 16) : ''
}

function openMaintenancePicker(field) {
  activeMaintenanceField.value = field
  const current = String(form.value[field] || '').trim()
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(current)
  const now = new Date()
  maintenanceDraft.value = match
    ? { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]), hour: Number(match[4] || 0), minute: Number(match[5] || 0), second: Number(match[6] || 0) }
    : { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(), hour: now.getHours(), minute: now.getMinutes(), second: now.getSeconds() }
  maintenancePopup.value?.open()
}

function handleMaintenancePickerChange(event) {
  const values = event.detail?.value || []
  const year = maintenanceYears.value[Number(values[0])] || maintenanceDraft.value.year
  const month = Math.max(1, Math.min(12, Number(values[1]) + 1 || maintenanceDraft.value.month))
  const maxDay = new Date(year, month, 0).getDate()
  const day = Math.max(1, Math.min(maxDay, Number(values[2]) + 1 || maintenanceDraft.value.day))
  const hour = Math.max(0, Math.min(23, Number(values[3]) || 0))
  const minute = Math.max(0, Math.min(59, Number(values[4]) || 0))
  const second = Math.max(0, Math.min(59, Number(values[5]) || 0))
  maintenanceDraft.value = { year, month, day, hour, minute, second }
}

function confirmMaintenancePicker() {
  const { year, month, day, hour, minute, second } = maintenanceDraft.value
  const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`
  form.value[activeMaintenanceField.value] = `${date}T${time}`
  maintenancePopup.value?.close()
}

function statusBucket(value) {
  const text = String(value || '').trim()
  if (text === '可用' || text === '在用' || /active|enabled|running/i.test(text)) return 'active'
  if (text === '停用' || text === '产能保留/停用' || /inactive|disabled|stopped/i.test(text)) return 'inactive'
  if (text.includes('修') || /repair|maintenance/i.test(text)) return 'maintenance'
  return 'other'
}

function machineStatusClass(value) {
  return statusBucket(value)
}

function processText(item = {}) {
  const labels = Array.isArray(item.supported_process_labels) ? item.supported_process_labels : []
  if (labels.length) return labels.join('、')
  const types = Array.isArray(item.supported_process_types) ? item.supported_process_types : []
  if (types.length) return types.join('、')
  return displayText(item.supported_process_display, '未维护支持工艺')
}

function maintenanceText(item = {}) {
  const start = dateText(item.maintenance_start)
  const end = dateText(item.maintenance_end)
  return start || end ? `保养 ${start || '-'} ~ ${end || '-'}` : '无保养窗口'
}

function normalizeRow(row = {}) {
  return {
    ...row,
    equipment_number: normalizeDisplayText(row.equipment_number),
    category: normalizeDisplayText(row.category),
    subcategory: normalizeDisplayText(row.subcategory),
    ip_address: normalizeDisplayText(row.ip_address),
    collection_protocol: normalizeDisplayText(row.collection_protocol),
    description: normalizeDisplayText(row.description),
    brand: normalizeDisplayText(row.brand),
    system_software: normalizeDisplayText(row.system_software),
    machine_stroke: normalizeDisplayText(row.machine_stroke),
    equipment_model: normalizeDisplayText(row.equipment_model),
    workshop: normalizeDisplayText(row.workshop),
    machine_status: normalizeDisplayText(row.machine_status),
    raw_machine_status: normalizeDisplayText(row.raw_machine_status),
    supported_process_display: normalizeDisplayText(row.supported_process_display),
    supported_process_types: Array.isArray(row.supported_process_types) ? row.supported_process_types : [],
    supported_process_labels: Array.isArray(row.supported_process_labels) ? row.supported_process_labels : [],
    mold_business_capability: ['new_mold', 'repair_modify', 'both'].includes(row.mold_business_capability) ? row.mold_business_capability : 'new_mold',
  }
}

function moldCapabilityLabel(value) {
  if (value === 'repair_modify') return '修模改模'
  if (value === 'both') return '历史配置'
  return '新模'
}

function toggleEquipmentSelection(name) {
  const key = String(name || '').trim()
  if (!key) return
  selectedEquipmentKeys.value = selectedEquipmentKeys.value.includes(key)
    ? selectedEquipmentKeys.value.filter((item) => item !== key)
    : [...selectedEquipmentKeys.value, key]
}

function openBatchCapability() {
  if (!selectedEquipmentKeys.value.length) return
  batchCapability.value = 'new_mold'
  batchPopup.value?.open()
}

function openBatchCapabilityPicker() {
  batchCapabilityPickerPopup.value?.open()
}

function selectBatchCapability(value) {
  if (!capabilityOptions.slice(1).some((item) => item.value === value)) return
  batchCapability.value = value
  batchCapabilityPickerPopup.value?.close()
}

async function applyBatchCapability() {
  if (!selectedEquipmentKeys.value.length || batchSaving.value) return
  batchSaving.value = true
  try {
    const response = await schedulingEquipmentApi.batchUpdateCapability({
      names: [...selectedEquipmentKeys.value],
      mold_business_capability: batchCapability.value,
    })
    if (response.code === API_CODE_SUCCESS) {
      const updatedCount = Number(response.data?.updated_count ?? selectedEquipmentKeys.value.length)
      uni.showToast({ title: `已更新 ${updatedCount} 台设备`, icon: 'success' })
      selectedEquipmentKeys.value = []
      batchPopup.value?.close()
      await reloadData()
    } else {
      uni.showToast({ title: response.msg || '批量修改失败', icon: 'none' })
    }
  } finally {
    batchSaving.value = false
  }
}

function clampCapacityPercent(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return 0
  return Math.max(0, Math.min(100, Math.round(parsed)))
}

function normalizeCapacityRows(value) {
  if (!Array.isArray(value)) return []
  return value.map((row) => ({
    ...row,
    equipmentId: row?.equipmentId ?? row?.equipment_id,
    equipmentCode: row?.equipmentCode ?? row?.equipment_code ?? row?.name,
    equipmentName: row?.equipmentName ?? row?.equipment_name ?? row?.description,
    capacityStatusText: row?.capacityStatusText ?? row?.capacity_status_text,
    statusText: row?.statusText ?? row?.status_text,
  }))
}

function normalizeCapacityResult(value = {}) {
  const result = value && typeof value === 'object' ? value : {}
  const numberOrNull = (raw) => {
    const number = Number(raw)
    return Number.isFinite(number) ? number : null
  }
  return {
    ...result,
    message: result.message || result.msg || '',
    reservePercent: numberOrNull(result.reservePercent ?? result.reserve_percent),
    reservedCount: numberOrNull(result.reservedCount ?? result.reserved_count),
    enabledCount: numberOrNull(result.enabledCount ?? result.enabled_count),
    unavailableCount: numberOrNull(result.unavailableCount ?? result.unavailable_count),
    totalEquipment: numberOrNull(result.totalEquipment ?? result.total_equipment),
    reservedEquipment: normalizeCapacityRows(result.reservedEquipment ?? result.reserved_equipment),
    enabledEquipment: normalizeCapacityRows(result.enabledEquipment ?? result.enabled_equipment),
    unavailableEquipment: normalizeCapacityRows(result.unavailableEquipment ?? result.unavailable_equipment),
    allEquipment: normalizeCapacityRows(result.allEquipment ?? result.all_equipment),
  }
}

function unwrapCapacityResult(value) {
  let result = value && typeof value === 'object' ? value : {}
  const resultKeys = [
    'reservePercent', 'reserve_percent', 'defaultReservePercent', 'default_reserve_percent',
    'reservedEquipment', 'reserved_equipment', 'enabledEquipment', 'enabled_equipment',
    'unavailableEquipment', 'unavailable_equipment', 'totalEquipment', 'total_equipment',
  ]
  for (let depth = 0; depth < 3; depth += 1) {
    if (!result || typeof result !== 'object' || Array.isArray(result)) break
    if (resultKeys.some((key) => Object.prototype.hasOwnProperty.call(result, key))) break
    if (!result.data || typeof result.data !== 'object' || Array.isArray(result.data)) break
    result = result.data
  }
  return result
}

function readCapacityResponse(response, fallbackMessage) {
  if (response?.code !== API_CODE_SUCCESS && response?.code !== 0 && response?.code !== 200) {
    throw new Error(response?.msg || fallbackMessage)
  }
  return normalizeCapacityResult(unwrapCapacityResult(response?.data))
}

function updateCapacityPreview(result) {
  const normalized = normalizeCapacityResult(result)
  capacityPreview.value = normalized
  if (Number.isFinite(normalized.reservePercent)) {
    capacityReservePercent.value = clampCapacityPercent(normalized.reservePercent)
  }
}

function closeCapacityAdjustment(force = false) {
  if (capacitySaving.value && !force) return
  clearTimeout(capacityPreviewTimer)
  capacityPreviewTimer = null
  capacityPopup.value?.close()
  capacityPolicyLoaded.value = false
  capacityPreviewLoading.value = false
  capacityFeedback.value = ''
}

async function openCapacityAdjustment() {
  capacityPopup.value?.open()
  clearTimeout(capacityPreviewTimer)
  capacityPreviewTimer = null
  capacityLoading.value = true
  capacityPolicyLoaded.value = false
  capacityFeedback.value = ''
  try {
    const response = await capacityReserveApi.policy()
    updateCapacityPreview(readCapacityResponse(response, '加载产能策略失败'))
    capacityPolicyLoaded.value = true
  } catch (error) {
    capacityFeedbackType.value = 'error'
    capacityFeedback.value = error.message || '加载产能策略失败'
  } finally {
    capacityLoading.value = false
  }
}

function scheduleCapacityPreview(value, immediate = false) {
  const percent = clampCapacityPercent(value)
  capacityReservePercent.value = percent
  clearTimeout(capacityPreviewTimer)
  capacityPreviewTimer = setTimeout(() => {
    void loadCapacityPreview(percent)
  }, immediate ? 0 : 220)
}

function changeCapacityPercent(event) {
  const value = event?.detail?.value ?? event
  scheduleCapacityPreview(value)
}

function commitCapacityPercent() {
  scheduleCapacityPreview(capacityReservePercent.value, true)
}

async function loadCapacityPreview(percent) {
  if (!capacityPolicyLoaded.value || capacitySaving.value) return
  capacityPreviewLoading.value = true
  capacityFeedback.value = ''
  try {
    const response = await capacityReserveApi.preview({
      reservePercent: clampCapacityPercent(percent),
      reason: '排产设备管理产能余量预览',
    })
    updateCapacityPreview(readCapacityResponse(response, '预览产能调节失败'))
  } catch (error) {
    capacityFeedbackType.value = 'error'
    capacityFeedback.value = error.message || '预览产能调节失败'
  } finally {
    capacityPreviewLoading.value = false
  }
}

async function applyCapacityAdjustment() {
  if (!capacityPolicyLoaded.value || capacitySaving.value) return
  clearTimeout(capacityPreviewTimer)
  capacityPreviewTimer = null
  capacitySaving.value = true
  capacityFeedback.value = ''
  try {
    const response = await capacityReserveApi.apply({
      reservePercent: clampCapacityPercent(capacityReservePercent.value),
      reason: '排产设备管理产能余量调节',
    })
    const result = readCapacityResponse(response, '应用产能调节失败')
    updateCapacityPreview(result)
    uni.showToast({ title: result.message || '产能调节完成', icon: 'success' })
    await reloadData()
    closeCapacityAdjustment(true)
  } catch (error) {
    capacityFeedbackType.value = 'error'
    capacityFeedback.value = error.message || '应用产能调节失败'
  } finally {
    capacitySaving.value = false
  }
}

function completePaging(pageNo, pageSize) {
  const list = filteredRows.value
  const start = (pageNo - 1) * pageSize
  paging.value?.completeByTotal(list.slice(start, start + pageSize), list.length)
}

async function queryRows(pageNo = 1, pageSize = 12) {
  if (!loaded.value) await loadData()
  completePaging(pageNo, pageSize)
}

async function loadData() {
  loading.value = true
  try {
    const allRows = []
    let processCatalogRows = []
    let page = 1
    const pageSize = 100
    while (true) {
      const response = await schedulingEquipmentApi.list({ page, page_size: pageSize })
      if (response.code !== API_CODE_SUCCESS) {
        uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
        break
      }
      const data = response.data || {}
      const pageRows = Array.isArray(data.rows) ? data.rows : []
      allRows.push(...pageRows)
      if (page === 1) processCatalogRows = Array.isArray(data.process_catalog) ? data.process_catalog : []
      const total = Number(data.total)
      if ((Number.isFinite(total) && allRows.length >= total) || pageRows.length < pageSize) break
      page += 1
    }
    rows.value = allRows.map(normalizeRow)
    processCatalog.value = processCatalogRows
    loaded.value = true
  } finally {
    loading.value = false
  }
}

function reloadRows() {
  paging.value?.reload()
}

async function reloadData() {
  loaded.value = false
  await loadData()
  reloadRows()
}

function openForm() {
  formMode.value = 'create'
  form.value = createEmptyForm()
  formPopup.value?.open()
}

function editRow(item) {
  formMode.value = 'edit'
  const row = normalizeRow(item)
  form.value = {
    ...createEmptyForm(),
    ...row,
    category: normalizeDisplayText(row.category),
    workshop: normalizeDisplayText(row.workshop),
    machine_status: normalizeDisplayText(row.configured_machine_status) || '可用',
  }
  formPopup.value?.open()
}

function closeForm() {
  formPopup.value?.close()
}

function toggleProcess(value) {
  const list = form.value.supported_process_types
  const index = list.indexOf(value)
  if (index >= 0) list.splice(index, 1)
  else list.push(value)
}

function openProcessPicker() {
  processPopup.value?.open()
}

async function submitForm() {
  const equipmentNumber = String(form.value.equipment_number || '').trim()
  const resourceName = String(form.value.name || equipmentNumber).trim()
  if (!resourceName && !equipmentNumber) {
    uni.showToast({ title: '请填写设备编号', icon: 'none' })
    return
  }
  saving.value = true
  try {
    const response = await schedulingEquipmentApi.save({
      ...form.value,
      name: resourceName,
      equipment_number: equipmentNumber,
      category: normalizeDisplayText(form.value.category),
      subcategory: normalizeDisplayText(form.value.subcategory),
      ip_address: normalizeDisplayText(form.value.ip_address),
      collection_protocol: normalizeDisplayText(form.value.collection_protocol),
      workshop: normalizeDisplayText(form.value.workshop),
      machine_status: normalizeDisplayText(form.value.machine_status),
    })
    if (response.code === API_CODE_SUCCESS) {
      uni.showToast({ title: '保存成功', icon: 'success' })
      closeForm()
      await reloadData()
    } else {
      uni.showToast({ title: response.msg || '保存失败', icon: 'none' })
    }
  } finally {
    saving.value = false
  }
}

function openDetail(item) {
  detail.value = item || {}
  detailPopup.value?.open()
}

function removeRow(item) {
  uni.showModal({
    title: '确认删除',
    content: `删除设备 ${displayText(item.name)}？`,
    success: async ({ confirm }) => {
      if (!confirm) return
      const response = await schedulingEquipmentApi.remove({ name: item.name })
      if (response.code === API_CODE_SUCCESS) {
        uni.showToast({ title: '删除成功', icon: 'success' })
        await reloadData()
      } else {
        uni.showToast({ title: response.msg || '删除失败', icon: 'none' })
      }
    },
  })
}

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:equipment:list', 'scheduling:machine:list'])
  if (initialized.value) reloadRows()
})

onShow(() => {
  if (initialized.value && !loaded.value) reloadRows()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 10rpx; }
.summary-card,.reserve-card,.search-card,.filter-card,.equipment-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:800; }
.page-title { display:block; margin-top:8rpx; color:#0f172a; font-size:36rpx; line-height:1.2; font-weight:900; }
.page-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:24rpx; line-height:1.45; }
.new-btn,.submit-btn,.reserve-btn { border:0; border-radius:18rpx; background:#2563eb; color:#fff; font-weight:900; }
.new-btn { width:112rpx; height:72rpx; margin:0; padding:0 12rpx; display:flex; align-items:center; justify-content:center; gap:6rpx; border:2rpx solid #2563eb; border-radius:16rpx; font-size:23rpx; line-height:1; box-shadow:0 8rpx 16rpx rgba(37,99,235,.2); box-sizing:border-box; }
.new-btn::after { border:0; }
.new-btn text { white-space:nowrap; }
.stats-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:12rpx; }
.stats-grid view { min-width:0; padding:16rpx 8rpx; background:#fff; border:2rpx solid #e2e8f0; border-radius:18rpx; text-align:center; }
.stats-grid text { display:block; }
.stats-grid text:first-child { color:#64748b; font-size:20rpx; }
.stats-grid text:last-child { margin-top:8rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.reserve-card { margin-top:18rpx; padding:18rpx; display:grid; grid-template-columns:150rpx 1fr 136rpx; gap:12rpx; align-items:center; }
.reserve-card text { display:block; }
.reserve-card text:first-child { color:#64748b; font-size:20rpx; }
.reserve-card text:last-child { margin-top:4rpx; color:#0f172a; font-size:28rpx; font-weight:900; }
.reserve-btn { height:64rpx; font-size:22rpx; }
.search-card { margin-top:18rpx; padding:12rpx; display:flex; align-items:center; gap:12rpx; }
.search-card :deep(.uni-easyinput) { flex:1; min-width:0; }
.popup-close { border:0; padding:0; margin:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.filter-card { margin-top:14rpx; padding:12rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.filter-card :deep(.uni-select) { border-color:#dbe5f1; border-radius:16rpx; }
.state-card { margin:24rpx; padding:60rpx 24rpx; display:flex; flex-direction:column; align-items:center; text-align:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.equipment-card { margin:18rpx 24rpx 0; padding:22rpx; }
.equipment-head { display:flex; align-items:flex-start; gap:16rpx; }
.equipment-main { flex:1; min-width:0; }
.title-line { display:flex; align-items:center; gap:10rpx; min-width:0; }
.equipment-title { display:block; color:#0f172a; font-size:30rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.equipment-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.reserved-chip,.status-chip { flex:none; padding:7rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; }
.reserved-chip { color:#b45309; background:#fef3c7; }
.status-chip.active { color:#047857; background:#d1fae5; }
.status-chip.inactive { color:#be123c; background:#ffe4e6; }
.status-chip.maintenance { color:#b45309; background:#fef3c7; }
.status-chip.other { color:#64748b; background:#f1f5f9; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3,1fr); gap:12rpx; }
.metric-grid view { min-width:0; padding:14rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.metric-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-grid text:first-child { color:#64748b; font-size:20rpx; }
.metric-grid text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.process-box { margin-top:16rpx; padding:4rpx 16rpx; border-radius:16rpx; background:#f8fafc; }
.process-row { min-height:52rpx; padding:10rpx 0; display:grid; grid-template-columns:112rpx minmax(0,1fr); gap:12rpx; align-items:start; border-bottom:2rpx solid #e8eef5; }
.process-row:last-child { border-bottom:0; }
.process-row text:first-child { color:#64748b; font-size:21rpx; line-height:1.5; }
.process-row text:last-child { min-width:0; color:#334155; font-size:22rpx; line-height:1.5; word-break:break-all; }
.card-footer { margin-top:16rpx; display:flex; align-items:center; justify-content:space-between; gap:14rpx; color:#64748b; font-size:22rpx; }
.card-footer > text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { display:flex; gap:8rpx; }
.mini-btn { height:52rpx; min-width:78rpx; border:0; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; }
.mini-btn.warn { color:#b45309; background:#fef3c7; }
.mini-btn.danger { color:#be123c; background:#ffe4e6; }
.popup-panel { max-height:82vh; padding:24rpx; border-radius:28rpx 28rpx 0 0; box-sizing:border-box; overflow-y:auto; }
.form-popup-panel { height:82vh; max-height:82vh; padding:0; display:flex; flex-direction:column; overflow:hidden; }
.popup-head { display:flex; align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.form-popup-head { flex:none; padding:24rpx 24rpx 18rpx; background:#fff; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.popup-close { width:64rpx; height:64rpx; border-radius:999rpx; background:#f8fafc; }
.form-body { padding:18rpx 0 calc(28rpx + env(safe-area-inset-bottom)); }
.form-popup-scroll { flex:1; height:0; min-height:0; padding:0 24rpx; box-sizing:border-box; }
.field-block { margin-bottom:16rpx; }
.field-block > text { display:block; margin-bottom:8rpx; color:#334155; font-size:23rpx; font-weight:800; }
.field-hint { margin-top:-2rpx !important; margin-bottom:0 !important; color:#94a3b8 !important; font-size:20rpx !important; font-weight:400 !important; line-height:1.4; }
.text-input,.textarea-input { width:100%; padding:0 18rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; color:#0f172a; font-size:25rpx; box-sizing:border-box; }
.text-input { height:72rpx; }
.textarea-input { min-height:128rpx; padding-top:16rpx; padding-bottom:16rpx; line-height:1.45; }
.field-block :deep(.uni-select),.field-block :deep(.uni-date-x) { border-color:#dbe5f1; border-radius:16rpx; }
.two-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.process-select { max-height:260rpx; padding:12rpx; overflow-y:auto; background:#f8fafc; border:2rpx solid #dbe5f1; border-radius:16rpx; }
.process-option { min-height:52rpx; display:flex; align-items:center; gap:8rpx; color:#334155; font-size:23rpx; }
.submit-btn { width:100%; height:84rpx; font-size:28rpx; }
.detail-grid { margin-top:18rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-grid view,.detail-section { padding:16rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.detail-grid text,.detail-section text { display:block; }
.detail-grid text:first-child,.detail-section text:first-child { color:#64748b; font-size:21rpx; }
.detail-grid text:last-child,.detail-section text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; word-break:break-all; }
.detail-section { margin-top:14rpx; }
.page-bottom-space { height:34rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
.summary-card { display:block; }
.summary-actions { margin-top:18rpx; display:flex; align-items:center; justify-content:flex-end; gap:8rpx; }
.capacity-btn { min-width:138rpx; height:72rpx; margin:0; padding:0 12rpx; display:flex; align-items:center; justify-content:center; gap:6rpx; border:2rpx solid #bfdbfe; border-radius:16rpx; background:#f0f7ff; color:#2563eb; font-size:21rpx; font-weight:900; line-height:1; box-sizing:border-box; }
.capacity-btn::after { border:0; }
.capacity-btn text { white-space:nowrap; }
.batch-btn { min-width:118rpx; height:72rpx; margin:0; padding:0 12rpx; display:flex; align-items:center; justify-content:center; gap:8rpx; border:2rpx solid #bfdbfe; border-radius:16rpx; background:#f0f7ff; color:#2563eb; font-size:21rpx; font-weight:900; line-height:1; box-sizing:border-box; }
.batch-btn::after { border:0; }
.batch-btn text { white-space:nowrap; }
.batch-btn.active { border-color:#60a5fa; background:#e6f4ff; color:#1677ff; box-shadow:0 6rpx 14rpx rgba(22,119,255,.1); }
.batch-btn[disabled] { border-color:#dbe5f1; background:#f8fafc; color:#94a3b8; opacity:1; }
.batch-count { min-width:30rpx; height:30rpx; padding:0 5rpx; display:flex; align-items:center; justify-content:center; border-radius:999rpx; background:#1677ff; color:#fff; font-size:18rpx; font-weight:900; line-height:30rpx; box-sizing:border-box; }
.capacity-panel { height:82vh; max-height:82vh; padding:0; display:flex; flex-direction:column; overflow:hidden; }
.capacity-popup-head { flex:none; padding:24rpx 24rpx 18rpx; background:#fff; box-shadow:0 8rpx 14rpx rgba(15,23,42,.05); }
.capacity-content { flex:1; height:0; min-height:0; padding:0 24rpx; box-sizing:border-box; }
.capacity-loading { min-height:250rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14rpx; color:#64748b; font-size:24rpx; }
.capacity-control { margin-top:18rpx; padding:18rpx; border:2rpx solid #dbeafe; border-radius:16rpx; background:#f8fbff; }
.capacity-control-head { display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.capacity-control-head > view:first-child text { display:block; }
.capacity-control-head > view:first-child text:first-child { color:#64748b; font-size:21rpx; }
.capacity-control-head > view:first-child text:last-child { margin-top:4rpx; color:#0f172a; font-size:34rpx; font-weight:900; }
.capacity-number-input { width:128rpx; height:62rpx; padding:0 12rpx; display:flex; align-items:center; gap:4rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; background:#fff; box-sizing:border-box; }
.capacity-number-input input { flex:1; min-width:0; height:58rpx; color:#0f172a; font-size:25rpx; text-align:center; }
.capacity-number-input text { color:#64748b; font-size:22rpx; }
.capacity-control slider { margin:16rpx 0 0; }
.capacity-previewing { display:block; margin-top:12rpx; color:#1677ff; font-size:21rpx; text-align:right; }
.capacity-stats { margin-top:16rpx; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10rpx; }
.capacity-stat { min-width:0; padding:14rpx 10rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#f8fafc; }
.capacity-stat text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.capacity-stat text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.capacity-stat text:last-child { margin-top:4rpx; color:#64748b; font-size:19rpx; }
.capacity-feedback { margin-top:14rpx; padding:14rpx; display:flex; align-items:flex-start; gap:8rpx; border-radius:12rpx; background:#e6f4ff; color:#1d4ed8; font-size:22rpx; line-height:1.45; }
.capacity-feedback.error { background:#fff1f2; color:#be123c; }
.capacity-feedback :deep(.uni-icons) { flex:none; margin-top:2rpx; }
.capacity-device-group { margin-top:16rpx; overflow:hidden; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; }
.capacity-device-head { min-height:56rpx; padding:0 14rpx; display:flex; align-items:center; justify-content:space-between; gap:10rpx; background:#f8fafc; border-bottom:2rpx solid #e8eef5; }
.capacity-device-head text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.capacity-device-head text:last-child { color:#64748b; font-size:20rpx; }
.capacity-device-list { height:180rpx; }
.capacity-device-row { min-height:50rpx; padding:0 14rpx; display:grid; grid-template-columns:1.2fr 1fr .9fr; gap:8rpx; align-items:center; border-bottom:2rpx solid #f1f5f9; }
.capacity-device-row text { min-width:0; overflow:hidden; color:#475569; font-size:20rpx; text-overflow:ellipsis; white-space:nowrap; }
.capacity-device-row text:first-child { color:#1d4ed8; }
.capacity-device-row text:last-child { text-align:right; }
.capacity-device-empty { display:block; padding:26rpx; color:#94a3b8; font-size:22rpx; text-align:center; }
.capacity-actions { flex:none; padding:18rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.28fr); gap:14rpx; border-top:2rpx solid #eef2f7; background:#fff; }
.capacity-cancel-btn,.capacity-confirm-btn { width:100%; height:78rpx; margin:0; padding:0 18rpx; display:flex; align-items:center; justify-content:center; border-radius:16rpx; font-size:25rpx; font-weight:900; line-height:1; letter-spacing:0; box-sizing:border-box; }
.capacity-cancel-btn { border:2rpx solid #cbd5e1; background:#f8fafc; color:#334155; }
.capacity-confirm-btn { border:2rpx solid #2563eb; background:#2563eb; color:#fff; box-shadow:0 8rpx 16rpx rgba(37,99,235,.2); }
.capacity-cancel-btn::after,.capacity-confirm-btn::after { border:0; }
.capacity-cancel-btn:active,.capacity-confirm-btn:active { transform:translateY(1rpx); }
.capacity-confirm-btn[disabled],.capacity-cancel-btn[disabled] { opacity:.5; box-shadow:none; }
.filter-card { grid-template-columns:repeat(3,1fr); }
.equipment-check { flex:none; margin:4rpx 2rpx 0 0; transform:scale(.8); }
.capability-chip { flex:none; padding:5rpx 9rpx; border-radius:999rpx; color:#2563eb; background:#dbeafe; font-size:18rpx; font-weight:800; }
.capability-chip.repair { color:#b45309; background:#fef3c7; }
.capability-chip.history { color:#7c3aed; background:#ede9fe; }
.batch-panel { padding-bottom:calc(28rpx + env(safe-area-inset-bottom)); }
.batch-notice { margin:18rpx 0; padding:18rpx; display:flex; align-items:flex-start; gap:14rpx; border:2rpx solid #91caff; border-radius:16rpx; background:#e6f4ff; }
.batch-notice :deep(.uni-icons) { flex:none; margin-top:2rpx; }
.batch-notice view { min-width:0; }
.batch-notice text { display:block; color:#1e3a5f; font-size:23rpx; line-height:1.55; }
.batch-notice text:first-child { margin-bottom:5rpx; color:#0f3d7a; font-size:25rpx; font-weight:900; }
.required-mark { display:inline; color:#ef4444; }
.batch-selected-list { margin:-2rpx 0 20rpx; padding:16rpx; background:#f8fafc; border-radius:12rpx; }
.batch-selected-list text { display:block; color:#64748b; font-size:21rpx; line-height:1.45; }
.batch-selected-list text:last-child { margin-top:4rpx; color:#334155; font-size:23rpx; word-break:break-all; }
.batch-capability-picker { min-height:72rpx; padding:0 18rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; color:#0f172a; font-size:24rpx; box-sizing:border-box; }
.batch-capability-picker text { flex:1; min-width:0; }
.capability-picker-panel { padding-bottom:calc(28rpx + env(safe-area-inset-bottom)); }
.capability-picker-list { margin-top:14rpx; }
.capability-picker-option { min-height:80rpx; padding:0 14rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; border-bottom:2rpx solid #eef2f7; color:#334155; font-size:26rpx; }
.capability-picker-option.active { color:#1677ff; font-weight:900; background:#f0f7ff; }
.process-picker { min-height:72rpx; padding:0 18rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; color:#94a3b8; font-size:24rpx; box-sizing:border-box; }
.process-picker text:first-child { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.process-picker text.has-value { color:#0f172a; }
.process-panel { padding-bottom:calc(28rpx + env(safe-area-inset-bottom)); }
.process-popup-list { max-height:52vh; margin:18rpx 0; padding:4rpx 2rpx; }
.process-popup-option { min-height:72rpx; display:flex; align-items:center; gap:12rpx; padding:0 12rpx; border-bottom:2rpx solid #eef2f7; color:#334155; font-size:25rpx; }
.process-popup-option checkbox { transform:scale(.9); }
.process-empty { display:block; padding:28rpx 12rpx; color:#94a3b8; text-align:center; font-size:23rpx; }
.native-date-picker { height:72rpx; padding:0 18rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; color:#0f172a; font-size:24rpx; box-sizing:border-box; }
.native-date-picker text:first-child { flex:1; min-width:0; }
.date-wheel-panel { background:#fff; padding-bottom:env(safe-area-inset-bottom); }
.date-wheel-actions { height:88rpx; padding:0 24rpx; display:flex; align-items:center; justify-content:space-between; border-bottom:2rpx solid #eef2f7; }
.date-wheel-actions button { width:auto; min-width:0; height:auto; margin:0; padding:0; border:0; background:transparent; color:#64748b; font-size:28rpx; line-height:1.4; }
.date-wheel-actions button::after { border:0; }
.date-wheel-actions button.done { color:#1677ff; }
.date-wheel { height:276px; }
.date-wheel-item { width:100%; height:46px; box-sizing:border-box; display:flex; align-items:center; justify-content:center; color:#334155; font-size:27rpx; line-height:46px; text-align:center; }
@media (max-width:600px) { .summary-actions { gap:6rpx; }.batch-btn { max-width:150rpx; padding:0 10rpx; }.filter-card { grid-template-columns:1fr 1fr; } }
</style>
