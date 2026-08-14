<template>
  <view class="equipment-form-page">
    <workbench-reminder />
    <scroll-view class="page-body" scroll-y>
      <view class="form-card">
        <text class="section-title">基础信息</text>

        <view class="form-item">
          <text class="form-label">设备编号</text>
          <input v-model="form.equipmentCode" class="input" placeholder="请输入设备编号" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">设备名称</text>
          <input v-model="form.equipmentName" class="input" placeholder="请输入设备名称" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">类别</text>
          <input v-model="form.category" class="input" placeholder="请输入类别" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">状态</text>
          <view class="status-list">
            <view
              v-for="item in statusOptions"
              :key="item.value"
              :class="form.status === item.value ? 'status-option active' : 'status-option'"
              @click="form.status = item.value"
            >
              <text :class="form.status === item.value ? 'status-option-text active' : 'status-option-text'">
                {{ item.label }}
              </text>
            </view>
          </view>
        </view>

        <view class="form-item">
          <text class="form-label">产能</text>
          <input v-model="form.productionCapacity" class="input" placeholder="请输入产能" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">品牌</text>
          <input v-model="form.brand" class="input" placeholder="请输入品牌" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">系统软件</text>
          <input v-model="form.systemSoftware" class="input" placeholder="请输入系统软件" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">机台行程</text>
          <input v-model="form.travelRange" class="input" placeholder="请输入机台行程" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">设备型号</text>
          <input v-model="form.model" class="input" placeholder="请输入设备型号" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">使用部门</text>
          <input v-model="form.department" class="input" placeholder="请输入使用部门" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">启用年月</text>
          <input v-model="form.commissionYearMonth" class="input" placeholder="例如：2024-01" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">加工精度</text>
          <input v-model="form.machiningAccuracy" class="input" placeholder="请输入加工精度" placeholder-class="placeholder" />
        </view>

        <view class="form-item">
          <text class="form-label">可加工范围</text>
          <textarea
            v-model="form.machiningRange"
            class="textarea"
            auto-height
            placeholder="请输入可加工范围"
            placeholder-class="placeholder"
          />
        </view>
      </view>

      <view class="form-card">
        <text class="section-title">工序与备注</text>

        <view class="form-item">
          <text class="form-label">可加工工序</text>
          <view class="process-selector">
            <view v-if="form.supportedProcessTypes.length > 0" class="selected-process-list">
              <view
                v-for="processType in form.supportedProcessTypes"
                :key="processType"
                class="selected-process-chip"
              >
                <text class="selected-process-text">{{ getProcessLabel(processType) }}</text>
                <text class="selected-process-remove" @click="removeProcess(processType)">×</text>
              </view>
            </view>
            <text v-else class="helper-text">暂未关联可加工工序。</text>

            <picker
              v-if="availableProcessOptions.length > 0"
              class="picker-wrap"
              mode="selector"
              :range="availableProcessOptionLabels"
              @change="handleProcessPickerChange"
            >
              <view class="selector">
                <text class="selector-placeholder">请选择可加工工序</text>
              </view>
            </picker>

            <text v-else class="helper-text">
              {{ processOptions.length > 0 ? '当前已无可添加的可加工工序。' : '当前没有可选的 skill，可先在后台维护。' }}
            </text>
          </view>
        </view>

        <view class="form-item">
          <text class="form-label">备注</text>
          <textarea
            v-model="form.remark"
            class="textarea"
            auto-height
            placeholder="请输入备注"
            placeholder-class="placeholder"
          />
        </view>
      </view>

      <view class="action-bar">
        <button class="ghost-btn" @click="handleReset">重置</button>
        <button class="primary-btn" :disabled="saving" @click="handleSubmit">
          {{ saving ? '保存中...' : '保存主资源' }}
        </button>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { equipmentApi } from './api/system/equipment'
import { skillApi } from './api/system/skill'
import { authGuard } from './router/guard'
import { useToast } from './hooks/useToast'
import {
  buildEquipmentPayload,
  createEquipmentForm,
  EQUIPMENT_STATUS_OPTIONS,
  normalizeEquipment
} from './utils/equipment'

const toast = useToast()
const form = reactive(createEquipmentForm())
const saving = ref(false)
const processOptions = ref([])
const isEdit = computed(() => String(form.id).length > 0)
const statusOptions = EQUIPMENT_STATUS_OPTIONS
const availableProcessOptions = computed(() =>
  processOptions.value.filter((item) => !form.supportedProcessTypes.includes(item.value))
)
const availableProcessOptionLabels = computed(() =>
  availableProcessOptions.value.map((item) => item.label)
)

function applyFormData(data = {}) {
  const normalized = normalizeEquipment(data)
  Object.assign(form, createEquipmentForm(), normalized, {
    supportedProcessTypes: Array.isArray(normalized.supportedProcessTypes)
      ? [...normalized.supportedProcessTypes]
      : []
  })
}

async function loadProcessOptions() {
  try {
    const res = await skillApi.list({ pageNum: 1, pageSize: 1000 })
    const seen = new Set()
    processOptions.value = Array.isArray(res?.rows)
      ? res.rows
          .map((item) => {
            const value = item.name || item.skillName || item.skill_name || ''
            return {
              value,
              label: value
            }
          })
          .filter((item) => {
            if (!item.value || seen.has(item.value)) {
              return false
            }
            seen.add(item.value)
            return true
          })
      : []
  } catch (error) {
    processOptions.value = []
  }
}

async function loadDetail(id) {
  const res = await equipmentApi.get(id)
  applyFormData(res?.data || res || {})
}

function isProcessSelected(value) {
  return form.supportedProcessTypes.includes(value)
}

function getProcessLabel(value) {
  const matched = processOptions.value.find((item) => item.value === value)
  return matched ? matched.label : value
}

function removeProcess(value) {
  form.supportedProcessTypes = form.supportedProcessTypes.filter((item) => item !== value)
}

function handleProcessPickerChange(event) {
  const selectedIndex = Number(event?.detail?.value)
  if (Number.isNaN(selectedIndex) || selectedIndex < 0) {
    return
  }
  const selected = availableProcessOptions.value[selectedIndex]
  if (!selected || isProcessSelected(selected.value)) {
    return
  }
  form.supportedProcessTypes = form.supportedProcessTypes.concat(selected.value)
}

function validateForm() {
  if (!form.equipmentCode) {
    toast.showToast('请输入设备编号')
    return false
  }
  if (!form.equipmentName) {
    toast.showToast('请输入设备名称')
    return false
  }
  if (!form.status) {
    toast.showToast('请选择状态')
    return false
  }
  return true
}

function handleReset() {
  if (isEdit.value) {
    loadDetail(form.id)
    return
  }
  Object.assign(form, createEquipmentForm())
}

async function handleSubmit() {
  if (saving.value || !validateForm()) {
    return
  }

  saving.value = true
  try {
    const payload = buildEquipmentPayload(form)
    if (isEdit.value) {
      await equipmentApi.update(payload)
    } else {
      await equipmentApi.create(payload)
    }
    toast.showSuccessToast(isEdit.value ? '主资源修改成功' : '主资源新增成功')
    setTimeout(() => {
      uni.navigateBack()
    }, 300)
  } catch (error) {
    toast.showErrorToast(error.message || '保存失败')
  } finally {
    saving.value = false
  }
}

onLoad(async (options) => {
  const allowed = await authGuard(['system:equipment:list'])
  if (!allowed) {
    return
  }

  await loadProcessOptions()

  if (options?.id) {
    try {
      await loadDetail(options.id)
    } catch (error) {
      toast.showErrorToast(error.message || '加载设备详情失败')
    }
  }
})
</script>

<style scoped>
.equipment-form-page {
  min-height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
  background: var(--app-bg);
}

.hero {
  margin: 24rpx 24rpx 0;
  padding: 28rpx 24rpx;
  background: var(--app-surface);
  border-radius: var(--app-radius-lg);
  box-shadow: var(--app-shadow);
}

.hero-title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: var(--app-text);
}

.hero-subtitle {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--app-text-muted);
}

.page-body {
  height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px) - 150rpx);
  min-height: 0;
  padding-bottom: env(safe-area-inset-bottom);
  box-sizing: border-box;
}

.form-card {
  margin: 24rpx;
  background: var(--app-surface);
  border-radius: var(--app-radius-lg);
  padding: 24rpx;
  box-shadow: var(--app-shadow);
}

.section-title {
  display: block;
  margin-bottom: 18rpx;
  font-size: 30rpx;
  font-weight: 600;
  color: var(--app-text);
}

.form-item {
  margin-bottom: 20rpx;
}

.form-label {
  display: block;
  margin-bottom: 10rpx;
  font-size: 24rpx;
  color: var(--app-text-secondary);
}

.input,
.textarea {
  width: 100%;
  border-radius: 18rpx;
  border: 2rpx solid var(--app-border);
  background: var(--app-surface-soft);
  font-size: 28rpx;
  color: var(--app-text);
  box-sizing: border-box;
}

.input {
  min-height: 84rpx;
  padding: 0 22rpx;
}

.textarea {
  min-height: 160rpx;
  padding: 18rpx 22rpx;
  line-height: 1.7;
}

.placeholder,
.selector-placeholder {
  color: var(--app-text-muted);
}

.status-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.status-option {
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
}

.status-option.active {
  background: var(--app-primary-soft);
  border-color: var(--app-primary);
}

.status-option-text {
  font-size: 24rpx;
  color: var(--app-text-secondary);
}

.status-option-text.active {
  color: var(--app-primary);
}

.process-selector {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.selected-process-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.selected-process-chip {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
  background: var(--app-primary-soft);
}

.selected-process-text,
.selected-process-remove {
  font-size: 24rpx;
  color: var(--app-primary);
}

.picker-wrap {
  width: 100%;
}

.selector {
  display: flex;
  align-items: center;
  min-height: 84rpx;
  padding: 0 22rpx;
  border-radius: 18rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
  box-sizing: border-box;
}

.helper-text {
  display: block;
  font-size: 22rpx;
  line-height: 1.7;
  color: var(--app-text-muted);
}

.action-bar {
  display: flex;
  gap: 12rpx;
  padding: 0 24rpx 28rpx;
}

.primary-btn,
.ghost-btn {
  flex: 1;
  min-height: 84rpx;
  border-radius: 20rpx;
  font-size: 28rpx;
  font-weight: 600;
}

.primary-btn {
  background: var(--app-primary);
  color: #ffffff;
}

.ghost-btn {
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
  border: 2rpx solid var(--app-border);
}


/* #ifdef APP-PLUS */
.status-list {
  gap: 0;
}

.status-list > * {
  margin-right: 12rpx;
}

.status-list > * {
  margin-bottom: 12rpx;
}

.process-selector {
  gap: 0;
}

.process-selector > * + * {
  margin-top: 12rpx;
}

.selected-process-list {
  gap: 0;
}

.selected-process-list > * {
  margin-right: 12rpx;
}

.selected-process-list > * {
  margin-bottom: 12rpx;
}

.selected-process-chip {
  gap: 0;
}

.selected-process-chip > * + * {
  margin-left: 8rpx;
}

.action-bar {
  gap: 0;
}

.action-bar > * + * {
  margin-left: 12rpx;
}
/* #endif */
</style>
