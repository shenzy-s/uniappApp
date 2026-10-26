<template>
  <view class="page" v-if="canAccess">
    <view class="head">
      <view class="title">入库单审核</view>
      <view class="refresh" @tap="loadReceipts">刷新</view>
    </view>

    <view class="section filters">
      <picker mode="date" :value="workDate" @change="onDateChange">
        <view class="picker">完工日期：{{ workDate }} <text>›</text></view>
      </picker>
    </view>

    <view v-if="false" class="section">
      <view class="section-head">
        <view class="section-title">已完工</view>
        <view class="section-note">{{ completed.length }} 条</view>
      </view>
      <view v-if="loading" class="empty">正在读取看板产量报表...</view>
      <view v-else-if="!completed.length" class="empty">暂无已完工信息</view>

      <view v-for="item in completed" :key="item.key" class="completed-row">
        <view class="field-label">生产编号</view>
        <input class="field-input" v-model.trim="item.productCode" maxlength="100" />
        <view class="field-label">产品名称</view>
        <input class="field-input" v-model.trim="item.productName" maxlength="200" />
        <view class="quantity-line">
          <view>
            <view class="field-label">生产数量</view>
            <input class="quantity-input" v-model="item.quantity" type="number" />
          </view>
          <button
            class="confirm-button"
            :disabled="checkingDefectsKey === item.key || confirmingKey === item.key || !validCompletedItem(item)"
            @tap="confirmCompleted(item)"
          >{{ checkingDefectsKey === item.key ? '检查中' : (confirmingKey === item.key ? '确认中' : '确认') }}</button>
        </view>
        <view class="source-note">已同步看板当天实际产量，当前可确认 {{ item.availableQuantity }} 件</view>
      </view>
    </view>

    <view class="section">
      <view class="section-head">
        <view class="section-title">入库单</view>
        <view class="section-note">{{ unuploaded.length }} 条</view>
      </view>
      <view v-if="loading" class="empty">正在读取未入库单...</view>
      <view v-else-if="!unuploaded.length" class="empty">暂无待审核入库单</view>
      <view v-for="item in unuploaded" :key="item.key" class="unuploaded-row">
        <view class="row-main">
          <view class="row-title">{{ item.dispatchPlanNo || item.receiptNo }}</view>
          <view class="receipt-grid">
            <view>订单编号：{{ item.orderNo || '—' }}</view>
            <view>产品编号：{{ item.productCode }}</view>
            <view>生产计划单号：{{ item.dispatchPlanNo || '—' }}</view>
            <view>计划数量：{{ item.plannedQuantity }} 件</view>
            <view>计划完工数量：{{ item.planCompletedQuantity }} 件</view>
            <view>计划已入库数量：{{ item.alreadyReceivedQuantity }} 件</view>
          </view>
          <view class="receipt-quantity">
            <view class="field-label">本次入库数量</view>
            <input class="quantity-input" v-model="item.quantity" type="number" :disabled="item.status === 'submitted'" @input="markQuantityChanged(item)" />
            <button v-if="item.status !== 'submitted'" class="save-button" :disabled="savingKey === item.key" @tap="saveQuantity(item)">{{ savingKey === item.key ? '保存中' : '保存' }}</button>
          </view>
          <view class="row-meta">{{ triggerText(item.triggerReason) }} · {{ item.productName }} · {{ item.status === 'submitted' ? '已上传' : '待审核' }}</view>
        </view>
        <button
          v-if="item.status !== 'submitted'"
          class="upload-button"
          :disabled="!!uploadingKey"
          @tap="uploadToU9(item)"
        >{{ uploadingKey === item.key ? '上传中' : '上传' }}</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import {
  getBackendDefects,
  getBackendGeneratedWarehouseReceipts,
  getBackendPendingWarehouseReceipts,
  generateBackendWarehouseReceipts,
  updateBackendWarehouseReceipt,
  createBackendU9UploadTask,
  getBackendU9UploadTask
} from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(user.role)))
const workDate = ref(localDate())
const completed = ref([])
const unuploaded = ref([])
const loading = ref(false)
const confirmingKey = ref('')
const checkingDefectsKey = ref('')
const uploadingKey = ref('')
const savingKey = ref('')

onShow(async () => {
  if (!canAccess.value) return uni.navigateBack()
  await loadReceipts()
})

function localDate() {
  const now = new Date()
  return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')
}

function positiveInteger(value) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : 0
}

function mergeCompletedRows(rows) {
  const grouped = new Map()
  for (const row of rows || []) {
    const key = String(row.product_id || row.product_code || '')
    if (!key) continue
    const source = {
      sourceKey: String(row.source_key || ''),
      lineId: Number(row.line_id),
      availableQuantity: Number(row.available_quantity || 0)
    }
    if (!source.sourceKey) continue
    const current = grouped.get(key)
    if (current) {
      current.quantity += source.availableQuantity
      current.availableQuantity += source.availableQuantity
      current.sourceCount += 1
      current.sources.push(source)
      continue
    }
    grouped.set(key, {
      key,
      productCode: String(row.product_code || ''),
      productName: String(row.product_name || ''),
      quantity: source.availableQuantity,
      availableQuantity: source.availableQuantity,
      sourceCount: 1,
      sources: [source]
    })
  }
  return [...grouped.values()]
}

function mergeUnuploadedRows(rows) {
  return (rows || []).map((row) => ({
    key: String(row.id),
    receiptIds: [Number(row.id)],
    receiptNo: String(row.receipt_no || ''),
    orderNo: String(row.order_no || ''),
    dispatchPlanNo: String(row.dispatch_plan_no || row.plan_no || ''),
    productCode: String(row.product_code || ''),
    productName: String(row.product_name || ''),
    plannedQuantity: Number(row.planned_quantity || 0),
    planCompletedQuantity: Number(row.plan_completed_quantity || row.completed_quantity || 0),
    alreadyReceivedQuantity: Number(row.already_received_quantity || 0),
    quantity: String(row.current_receipt_quantity || (Number(row.normal_quantity || 0) + Number(row.spare_quantity || 0))),
    quantitySaved: true,
    status: String(row.status || 'draft'),
    triggerReason: String(row.trigger_reason || ''),
    isTestData: !!row.is_test_data
  }))
}

function markQuantityChanged(item) {
  item.quantitySaved = false
}

function triggerText(reason) {
  if (reason === 'current_plan_switched') return '当前计划切换自动生成'
  if (reason === 'line_idle_over_10_minutes') return '产线停线超过10分钟自动生成'
  if (reason === 'current_plan_stopped') return '当前计划停止自动生成'
  return '待审核入库单'
}

async function saveQuantity(item) {
  const quantity = positiveInteger(item.quantity)
  if (!quantity) return uni.showToast({ title: '请填写大于0的本次入库数量', icon: 'none' })
  savingKey.value = item.key
  try {
    const saved = await updateBackendWarehouseReceipt(item.receiptIds[0], { current_receipt_quantity: quantity })
    item.quantity = String(saved.current_receipt_quantity || quantity)
    item.planCompletedQuantity = Number(saved.plan_completed_quantity || item.planCompletedQuantity)
    item.alreadyReceivedQuantity = Number(saved.already_received_quantity || item.alreadyReceivedQuantity)
    item.quantitySaved = true
    uni.showToast({ title: '已保存', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  } finally {
    savingKey.value = ''
  }
}

async function loadReceipts() {
  loading.value = true
  try {
    const [pendingRows, report] = await Promise.all([
      getBackendPendingWarehouseReceipts({ workDate: workDate.value }),
      getBackendGeneratedWarehouseReceipts({ workDate: workDate.value })
    ])
    completed.value = mergeCompletedRows(pendingRows)
    unuploaded.value = mergeUnuploadedRows(report && report.rows)
  } catch (error) {
    completed.value = []
    unuploaded.value = []
    uni.showToast({ title: error.message || '入库信息加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function onDateChange(event) {
  workDate.value = event.detail.value
  void loadReceipts()
}

function validCompletedItem(item) {
  const quantity = positiveInteger(item.quantity)
  return !!String(item.productCode || '').trim()
    && !!String(item.productName || '').trim()
    && quantity > 0
    && quantity <= Number(item.availableQuantity || 0)
}

function receiptItems(item) {
  let remaining = positiveInteger(item.quantity)
  const items = []
  for (const source of item.sources) {
    if (remaining <= 0) break
    const quantity = Math.min(remaining, Number(source.availableQuantity || 0))
    if (quantity > 0) {
      items.push({
        source_key: source.sourceKey,
        quantity,
        qualified: true,
        product_code: String(item.productCode).trim(),
        product_name: String(item.productName).trim()
      })
      remaining -= quantity
    }
  }
  return remaining === 0 ? items : []
}

async function openDefectQuantity(item) {
  const lineIds = [...new Set(
    item.sources
      .map((source) => Number(source.lineId))
      .filter((lineId) => Number.isInteger(lineId) && lineId > 0)
  )]
  if (!lineIds.length) return 0

  const results = await Promise.all(
    lineIds.map((lineId) => getBackendDefects({
      lineId,
      status: 'open',
      recordedDate: workDate.value
    }))
  )
  return results.flat().reduce((total, defect) => {
    if (String(defect.status || '') !== 'open') return total
    return total + Math.max(0, Number(defect.remaining_quantity || 0))
  }, 0)
}

async function confirmCompleted(item) {
  if (!validCompletedItem(item)) {
    return uni.showToast({ title: '请填写有效的编号、产品名称和生产数量', icon: 'none' })
  }
  const items = receiptItems(item)
  if (!items.length) return uni.showToast({ title: '生产数量超过可确认数量', icon: 'none' })

  let openDefects = 0
  checkingDefectsKey.value = item.key
  try {
    openDefects = await openDefectQuantity(item)
  } catch (error) {
    // A temporary defect-query failure must never prevent normal inbound confirmation.
    console.warn('[warehouse-receipts] unable to check open defects', error)
  } finally {
    checkingDefectsKey.value = ''
  }

  const message = [
    `${item.productCode} · ${item.productName}`,
    `确认数量 ${positiveInteger(item.quantity)} 件`
  ]
  if (openDefects > 0) {
    message.push('', `提醒：当前产线当天仍有 ${openDefects} 件未核销不良品。`, '该提醒不影响本次确认，可继续入库。')
  }
  uni.showModal({
    title: openDefects > 0 ? '存在未核销不良品' : '确认入库单',
    content: message.join('\n'),
    success: async (result) => {
      if (!result.confirm) return
      confirmingKey.value = item.key
      try {
        await generateBackendWarehouseReceipts({ work_date: workDate.value, items })
        uni.showToast({ title: '已移入未入库', icon: 'success' })
        await loadReceipts()
      } catch (error) {
        uni.showToast({ title: error.message || '入库单确认失败', icon: 'none' })
      } finally {
        confirmingKey.value = ''
      }
    }
  })
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function uploadToU9(item) {
  if (uploadingKey.value) return
  uploadingKey.value = item.key
  try {
    const reviewedQuantity = positiveInteger(item.quantity)
    if (!reviewedQuantity) throw new Error('请先填写大于0的本次入库数量')
    if (!item.quantitySaved) throw new Error('数量已修改，请先点击保存后再上传')
    let orderNumber = String(item.orderNo || '').trim()
    if (!/^[A-Za-z0-9-]{3,80}$/.test(orderNumber)) {
      const input = await new Promise((resolve, reject) => uni.showModal({
        title: '生产订单编号',
        content: '',
        editable: true,
        placeholderText: '例如 MO-2610100004',
        confirmText: '上传',
        success: resolve,
        fail: reject
      }))
      if (!input.confirm) return
      orderNumber = String(input.content || '').trim()
    }
    if (!/^[A-Za-z0-9-]{3,80}$/.test(orderNumber)) {
      throw new Error('请填写有效的生产订单单据编号')
    }
    uni.showLoading({ title: '正在上传U9', mask: true })
    const storageKey = 'u9-upload-task:' + [...item.receiptIds].sort((a, b) => a - b).join(',')
    const previous = uni.getStorageSync(storageKey)
    let started = null
    if (previous) {
      try {
        started = await getBackendU9UploadTask(previous)
      } catch (error) {
        uni.removeStorageSync(storageKey)
      }
    }
    if (!started || started.status === 'failed') {
      started = await createBackendU9UploadTask(item.receiptIds, orderNumber)
    }
    const taskId = String(started && started.task_id || '')
    if (!taskId) throw new Error('U9上传任务创建失败')
    uni.setStorageSync(storageKey, taskId)

    const deadline = Date.now() + 600000
    let result = started
    while (['pending', 'running'].includes(String(result && result.status || ''))) {
      if (Date.now() >= deadline) throw new Error('上传仍在处理中，重新点击上传可查看原任务结果')
      uni.showLoading({ title: String(result.message || '正在上传U9').slice(0, 18), mask: true })
      await wait(1500)
      result = await getBackendU9UploadTask(taskId)
    }
    if (String(result && result.status || '') !== 'succeeded') {
      throw new Error(String(result && result.message || 'U9上传失败'))
    }

    uni.hideLoading()
    uni.showModal({
      title: '上传成功',
      content: String(result.message || 'U9入库单已提交'),
      showCancel: false
    })
    uni.removeStorageSync(storageKey)
    await loadReceipts()
  } catch (error) {
    uni.hideLoading()
    uni.showModal({
      title: '上传未完成',
      content: error.message || '请核查上传结果',
      showCancel: false
    })
  } finally {
    uploadingKey.value = ''
  }
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 24rpx 20rpx 48rpx; background: #f5f6f8; }
.head { display: flex; align-items: flex-start; justify-content: space-between; margin: 4rpx 4rpx 18rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.refresh { padding: 10rpx; color: #4d6bfe; font-size: 25rpx; }
.section { margin-bottom: 18rpx; padding: 24rpx; border-radius: 12rpx; background: #fff; }
.section-head { display: flex; align-items: center; justify-content: space-between; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.section-note { color: #8c959f; font-size: 22rpx; }
.picker { height: 76rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #4b535c; font-size: 25rpx; line-height: 76rpx; }
.picker text { float: right; color: #aab1ba; font-size: 34rpx; }
.completed-row, .unuploaded-row { padding: 20rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.completed-row:last-child, .unuploaded-row:last-child { border-bottom: 0; }
.field-label { margin: 8rpx 0; color: #66707a; font-size: 22rpx; }
.field-input, .quantity-input { height: 62rpx; padding: 0 16rpx; box-sizing: border-box; border-radius: 8rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; }
.field-input { width: 100%; }
.quantity-line { display: flex; align-items: flex-end; justify-content: space-between; gap: 18rpx; }
.quantity-line > view { min-width: 0; flex: 1; }
.quantity-input { width: 100%; text-align: right; }
.confirm-button, .upload-button { flex: 0 0 auto; width: 116rpx; height: 62rpx; margin: 0; padding: 0; border: 1rpx solid #3d6df2; border-radius: 8rpx; background: #3d6df2; color: #fff; font-size: 24rpx; line-height: 60rpx; }
.confirm-button::after, .upload-button::after { border: 0; }
.confirm-button[disabled], .upload-button[disabled] { opacity: .45; }
.source-note { margin-top: 12rpx; color: #8c959f; font-size: 21rpx; }
.unuploaded-row { display: flex; align-items: flex-end; gap: 16rpx; }
.row-main { min-width: 0; flex: 1; }
.row-title { overflow: hidden; color: #1f2329; font-size: 26rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.row-meta { margin-top: 7rpx; overflow: hidden; color: #8c959f; font-size: 22rpx; text-overflow: ellipsis; white-space: nowrap; }
.upload-button { border-color: #e0a23a; background: #fff8e8; color: #9a6500; }
.receipt-grid { display: flex; flex-wrap: wrap; margin-top: 12rpx; border-top: 1rpx solid #edf0f4; border-left: 1rpx solid #edf0f4; }
.receipt-grid view { width: 50%; min-height: 54rpx; padding: 9rpx 10rpx; box-sizing: border-box; border-right: 1rpx solid #edf0f4; border-bottom: 1rpx solid #edf0f4; color: #4b535c; font-size: 21rpx; line-height: 1.45; }
.receipt-quantity { display: flex; align-items: flex-end; gap: 10rpx; margin-top: 14rpx; }
.receipt-quantity .field-label { flex: 0 0 auto; margin: 0 2rpx 16rpx 0; }
.receipt-quantity .quantity-input { flex: 1; min-width: 0; }
.save-button { flex: 0 0 auto; width: 92rpx; height: 62rpx; margin: 0; padding: 0; border: 1rpx solid #bfd0fa; border-radius: 8rpx; background: #f4f7ff; color: #3d6df2; font-size: 23rpx; line-height: 60rpx; }
.save-button::after { border: 0; }
.empty { padding: 28rpx 0; color: #9aa0a6; font-size: 24rpx; text-align: center; }
</style>
