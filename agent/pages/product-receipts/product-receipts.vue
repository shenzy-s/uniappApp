<template>
  <view class="page" v-if="canAccess">
    <view class="section filters">
      <picker mode="date" :value="workDate" @change="onDateChange">
        <view class="picker">完工日期：{{ workDate }} <text>›</text></view>
      </picker>
    </view>

    <view class="section">
      <view class="section-head">
        <view class="section-title">计划入库</view>
        <view class="section-count">{{ plannedReceipts.length }} 条</view>
      </view>
      <view v-if="loading" class="empty">正在读取计划入库信息...</view>
      <view v-else-if="!plannedReceipts.length" class="empty">暂无计划入库信息</view>

      <view v-for="item in plannedReceipts" :key="item.key" class="receipt-row">
        <view class="row-main">
          <view class="receipt-grid">
            <view>生产订单号：{{ item.orderNo || '—' }}</view>
            <view>生产计划单号：{{ item.dispatchPlanNo || '—' }}</view>
            <view>入库编号：</view>
            <view>产品编号：{{ item.productCode }}</view>
            <view>物料描述：{{ item.productName || '—' }}</view>
            <view>产线：{{ item.lineName || '—' }}</view>
            <view>订单数量：{{ item.orderQuantity }} 件</view>
            <view>订单已领料数量：{{ item.orderIssuedQuantity }} 件</view>
            <view>订单已入库数量：{{ item.orderReceivedQuantity }} 件</view>
            <view>计划数量：{{ item.plannedQuantity == null ? '—' : item.plannedQuantity + ' 件' }}</view>
            <view>计划完工数量：{{ item.completedQuantity }} 件</view>
            <view>计划已入库数量：{{ item.receivedQuantity }} 件</view>
          </view>
          <view class="receipt-quantity">
            <view class="field-label">本次入库数量</view>
            <input
              class="quantity-input"
              v-model="item.quantity"
              type="number"
              @input="markQuantityChanged(item)"
            />
            <button
              class="save-button"
              :disabled="savingKey === item.key"
              @tap="saveQuantity(item)"
            >{{ savingKey === item.key ? '保存中' : '保存' }}</button>
          </view>
        </view>
        <button
          class="upload-button"
          :disabled="!!uploadingKey"
          @tap="uploadToU9(item)"
        >{{ uploadingKey === item.key ? '上传中' : '上传' }}</button>
      </view>
    </view>

    <view class="section">
      <view class="section-head">
        <view class="section-title">已入库</view>
        <view class="section-count">{{ receivedReceipts.length }} 条</view>
      </view>
      <view v-if="loading" class="empty">正在读取已入库信息...</view>
      <view v-else-if="!receivedReceipts.length" class="empty">暂无已入库信息</view>

      <view v-for="item in receivedReceipts" :key="item.key" class="receipt-row received-row">
        <view class="row-main">
          <view class="receipt-grid">
            <view>生产订单号：{{ item.orderNo || '—' }}</view>
            <view>生产计划单号：{{ item.dispatchPlanNo || '—' }}</view>
            <view>入库编号：{{ item.u9ReceiptNo }}</view>
            <view>产品编号：{{ item.productCode }}</view>
            <view>物料描述：{{ item.productName || '—' }}</view>
            <view>产线：{{ item.lineName || '—' }}</view>
            <view>订单数量：{{ item.orderQuantity }} 件</view>
            <view>订单已领料数量：{{ item.orderIssuedQuantity }} 件</view>
            <view>订单已入库数量：{{ item.orderReceivedQuantity }} 件</view>
            <view>计划数量：{{ item.plannedQuantity == null ? '—' : item.plannedQuantity + ' 件' }}</view>
            <view>计划完工数量：{{ item.completedQuantity }} 件</view>
            <view>计划已入库数量：{{ item.receivedQuantity }} 件</view>
            <view>入库人：{{ item.uploadedByAccount || '—' }}</view>
            <view>入库时间：{{ formatReceiptDateTime(item.uploadedAt) }}</view>
            <view>本次入库数量：{{ item.quantity }} 件</view>
          </view>
        </view>
        <button
          class="cancel-button"
          :disabled="!!cancellingKey"
          @tap="cancelInU9(item)"
        >{{ cancellingKey === item.key ? '取消中' : '取消' }}</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import {
  syncBackendScannedWarehouseReceipts,
  updateBackendWarehouseReceipt,
  createBackendU9UploadTask,
  getBackendU9UploadTask,
  createBackendU9CancelTask,
  getBackendU9CancelTask,
  getBackendWarehouseReceiptReport
} from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(user.role)))
const workDate = ref(localDate())
const plannedReceipts = ref([])
const receivedReceipts = ref([])
const loading = ref(false)
const uploadingKey = ref('')
const savingKey = ref('')
const cancellingKey = ref('')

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

function hasDispatchSchedule(item) {
  return Boolean(
    String(item.dispatchPlanNo || '').trim()
    && String(item.orderNo || '').trim()
    && Number(item.plannedQuantity) > 0
  )
}

function mergeReceiptRows(rows) {
  return (rows || []).map((row) => {
    const status = String(row.status || 'draft')
    const currentQuantity = Number(
      row.current_receipt_quantity ??
      (Number(row.normal_quantity || 0) + Number(row.spare_quantity || 0))
    )
    const alreadyReceivedQuantity = Number(row.already_received_quantity || 0)
    const orderNo = displayOrderNo(row.order_no)
    const dispatchPlanNo = String(row.dispatch_plan_no || row.plan_no || '').trim()
    const plannedQuantity = Number(row.planned_quantity || 0)
    const hasSchedule = Boolean(dispatchPlanNo && orderNo && plannedQuantity > 0)
    return {
      key: String(row.id),
      receiptIds: [Number(row.id)],
      receiptNo: String(row.receipt_no || ''),
      u9ReceiptNo: normalizeU9ReceiptNumbers(row.u9_receipt_no),
      u9MatchOrderNo: orderNo,
      orderNo: hasSchedule ? orderNo : '',
      lineName: String(row.line_name || row.line_code || ''),
      dispatchPlanNo: hasSchedule ? dispatchPlanNo : '',
      productCode: String(row.product_code || ''),
      productName: String(row.product_name || ''),
      orderQuantity: Number(row.order_quantity || 0),
      orderIssuedQuantity: Number(row.order_issued_quantity || 0),
      orderReceivedQuantity: Number(row.order_received_quantity || 0),
      plannedQuantity: hasSchedule ? plannedQuantity : null,
      completedQuantity: Number(row.plan_completed_quantity ?? row.completed_quantity ?? 0),
      alreadyReceivedQuantity,
      receivedQuantity: alreadyReceivedQuantity + (status === 'submitted' ? currentQuantity : 0),
      quantity: String(currentQuantity),
      quantitySaved: true,
      isTestData: Boolean(row.is_test_data),
      status,
      uploadedByAccount: String(row.uploaded_by_account || ''),
      uploadedAt: row.uploaded_at || null
    }
  })
}

function displayOrderNo(value) {
  const orderNo = String(value || '').trim()
  const marker = orderNo.lastIndexOf('-U9-')
  const sourceSuffix = marker >= 0 ? orderNo.slice(marker + 4) : ''
  if (marker > 0 && orderNo.slice(0, marker).startsWith('MO-') && sourceSuffix.length > 0 && sourceSuffix.length <= 12) {
    return orderNo.slice(0, marker)
  }
  return orderNo
}

function u9ReceiptMatchKey(orderNo, productCode) {
  const order = displayOrderNo(orderNo).toUpperCase()
  const product = String(productCode || '').trim().toUpperCase()
  return order && product ? order + '|' + product : ''
}

function normalizeU9ReceiptNumbers(value) {
  return String(value || '')
    .split(/[、,，]/)
    .map((number) => number.trim())
    .filter((number, index, numbers) => /^RK/i.test(number) && numbers.indexOf(number) === index)
    .join('、')
}

function indexU9Receipts(rows) {
  const receipts = new Map()
  for (const row of rows || []) {
    if (Number(row.doc_state) !== 2) continue
    const keys = [...new Set(
      [row.specs, row.item_code]
        .map((productCode) => u9ReceiptMatchKey(row.mo_no, productCode))
        .filter(Boolean)
    )]
    for (const key of keys) {
      const current = receipts.get(key) || { documentNumbers: [], receivedQuantity: 0 }
      const documentNumber = normalizeU9ReceiptNumbers(row.doc_no)
      if (documentNumber && !current.documentNumbers.includes(documentNumber)) {
        current.documentNumbers.push(documentNumber)
      }
      const quantity = Number(row.received_qty || 0)
      if (Number.isFinite(quantity)) current.receivedQuantity += quantity
      receipts.set(key, current)
    }
  }
  return receipts
}

function applyU9ReceiptData(items, u9Rows) {
  const receipts = indexU9Receipts(u9Rows)
  return items.map((item) => {
    const match = receipts.get(u9ReceiptMatchKey(item.u9MatchOrderNo || item.orderNo, item.productCode))
    return {
      ...item,
      orderReceivedQuantity: match
        ? match.receivedQuantity
        : item.orderReceivedQuantity,
      u9ReceiptNo: normalizeU9ReceiptNumbers(item.u9ReceiptNo),
      u9ReceivedQuantity: match ? match.receivedQuantity : null
    }
  })
}

function markQuantityChanged(item) {
  item.quantitySaved = false
}

async function saveQuantity(item) {
  const quantity = positiveInteger(item.quantity)
  if (!quantity) return uni.showToast({ title: '请填写大于0的本次入库数量', icon: 'none' })
  savingKey.value = item.key
  try {
    const saved = await updateBackendWarehouseReceipt(item.receiptIds[0], {
      current_receipt_quantity: quantity
    })
    item.quantity = String(saved.current_receipt_quantity ?? quantity)
    item.completedQuantity = Number(
      saved.plan_completed_quantity ?? saved.completed_quantity ?? item.completedQuantity
    )
    item.alreadyReceivedQuantity = Number(
      saved.already_received_quantity ?? item.alreadyReceivedQuantity
    )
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
    const report = await syncBackendScannedWarehouseReceipts(workDate.value)
    const rows = mergeReceiptRows(report && report.rows)
    const planned = rows.filter((item) => item.status !== 'submitted')
    const submitted = rows.filter((item) => item.status === 'submitted')
    try {
      const moNos = [...new Set(rows.map((item) => item.u9MatchOrderNo).filter(Boolean))]
      const u9Report = await getBackendWarehouseReceiptReport({
        allDates: moNos.length > 0,
        moNos,
        workDate: workDate.value
      })
      plannedReceipts.value = applyU9ReceiptData(planned, u9Report && u9Report.rows)
      receivedReceipts.value = applyU9ReceiptData(submitted, u9Report && u9Report.rows)
    } catch (error) {
      console.warn('[product-receipts] unable to read U9 receipt numbers', error)
      plannedReceipts.value = applyU9ReceiptData(planned, [])
      receivedReceipts.value = applyU9ReceiptData(submitted, [])
    }
  } catch (error) {
    plannedReceipts.value = []
    receivedReceipts.value = []
    uni.showToast({ title: error.message || '入库信息加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function onDateChange(event) {
  workDate.value = event.detail.value
  void loadReceipts()
}

function formatReceiptDateTime(value) {
  if (!value) return '—'
  return String(value).replace('T', ' ').replace(/([+-]\d{2}:\d{2}|Z)$/, '').slice(0, 19)
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function uploadToU9(item) {
  if (uploadingKey.value) return
  if (!item.isTestData && !hasDispatchSchedule(item)) {
    uni.showModal({
      title: '暂不能上传',
      content: '该完工数据尚未匹配完整的排产计划。请先补填并下达计划编号、订单编号和计划数量，返回本页同步更新后再上传。',
      showCancel: false
    })
    return
  }
  uploadingKey.value = item.key
  try {
    const reviewedQuantity = positiveInteger(item.quantity)
    if (!reviewedQuantity) throw new Error('请先填写大于0的本次入库数量')
    if (!item.quantitySaved) throw new Error('数量已修改，请先点击保存后再上传')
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
      started = await createBackendU9UploadTask(item.receiptIds)
    }
    const taskId = String((started && started.task_id) || '')
    if (!taskId) throw new Error('U9上传任务创建失败')
    uni.setStorageSync(storageKey, taskId)

    const deadline = Date.now() + 600000
    let result = started
    while (['pending', 'running'].includes(String((result && result.status) || ''))) {
      if (Date.now() >= deadline) {
        throw new Error('上传仍在处理中，重新点击上传可查看原任务结果')
      }
      uni.showLoading({ title: String(result.message || '正在上传U9').slice(0, 18), mask: true })
      await wait(1500)
      result = await getBackendU9UploadTask(taskId)
    }
    if (String((result && result.status) || '') !== 'succeeded') {
      throw new Error(String((result && result.message) || 'U9上传失败'))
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

async function cancelInU9(item) {
  if (cancellingKey.value) return
  const answer = await new Promise((resolve, reject) => uni.showModal({
    title: '确认取消入库',
    content: `系统将登录U9，按生产订单${item.orderNo || '该订单'}找到刚才上传的完工申报并执行弃审。成品入库单和完工申报均不删除。`,
    confirmText: '确认取消',
    success: resolve,
    fail: reject
  }))
  if (!answer.confirm) return

  cancellingKey.value = item.key
  uni.showLoading({ title: '正在核对U9', mask: true })
  const receiptId = Number(item.receiptIds[0])
  const storageKey = 'u9-cancel-task:' + receiptId
  try {
    let task = null
    const previous = uni.getStorageSync(storageKey)
    if (previous) {
      try {
        task = await getBackendU9CancelTask(previous)
      } catch (error) {
        uni.removeStorageSync(storageKey)
      }
    }
    if (!task || task.status === 'failed') {
      uni.removeStorageSync(storageKey)
      task = await createBackendU9CancelTask(receiptId)
    }
    const taskId = String((task && task.task_id) || '')
    if (!taskId) throw new Error('U9取消任务创建失败')
    uni.setStorageSync(storageKey, taskId)

    const deadline = Date.now() + 600000
    while (['pending', 'running'].includes(String((task && task.status) || ''))) {
      if (Date.now() >= deadline) {
        throw new Error('取消仍在处理中，重新点击取消可查看原任务结果')
      }
      uni.showLoading({ title: String(task.message || '正在取消U9').slice(0, 18), mask: true })
      await wait(1500)
      task = await getBackendU9CancelTask(taskId)
    }
    if (String((task && task.status) || '') !== 'succeeded') {
      throw new Error(String((task && task.message) || 'U9取消失败'))
    }
    uni.removeStorageSync(storageKey)
    uni.hideLoading()
    await new Promise((resolve) => uni.showModal({
      title: '取消成功',
      content: String(task.message || 'U9完工申报已弃审，记录已返回计划入库'),
      showCancel: false,
      complete: resolve
    }))
    await loadReceipts()
  } catch (error) {
    uni.hideLoading()
    uni.showModal({
      title: '取消未完成',
      content: error.message || '请核查U9中的完工申报状态',
      showCancel: false
    })
  } finally {
    cancellingKey.value = ''
  }
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 24rpx 20rpx 48rpx; background: #f5f6f8; }
.section { margin-bottom: 18rpx; padding: 24rpx; border-radius: 12rpx; background: #fff; }
.section-head { display: flex; align-items: center; justify-content: space-between; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.section-count { color: #8c959f; font-size: 22rpx; }
.picker { height: 76rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #4b535c; font-size: 25rpx; line-height: 76rpx; }
.picker text { float: right; color: #aab1ba; font-size: 34rpx; }
.receipt-row { display: flex; align-items: flex-end; gap: 16rpx; padding: 20rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.receipt-row:last-child { border-bottom: 0; }
.row-main { min-width: 0; flex: 1; }
.row-title { overflow: hidden; color: #1f2329; font-size: 26rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.receipt-grid { display: flex; flex-wrap: wrap; margin-top: 12rpx; border-top: 1rpx solid #edf0f4; border-left: 1rpx solid #edf0f4; }
.receipt-grid view { width: 50%; min-height: 54rpx; padding: 9rpx 10rpx; box-sizing: border-box; border-right: 1rpx solid #edf0f4; border-bottom: 1rpx solid #edf0f4; color: #4b535c; font-size: 21rpx; line-height: 1.45; }
.receipt-quantity { display: flex; align-items: flex-end; gap: 10rpx; margin-top: 14rpx; }
.field-label { flex: 0 0 auto; margin: 0 2rpx 16rpx 0; color: #66707a; font-size: 22rpx; }
.quantity-input { min-width: 0; height: 62rpx; padding: 0 16rpx; box-sizing: border-box; flex: 1; border-radius: 8rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; text-align: right; }
.save-button, .upload-button, .cancel-button { flex: 0 0 auto; height: 62rpx; margin: 0; padding: 0; border-radius: 8rpx; font-size: 23rpx; line-height: 60rpx; }
.save-button { width: 92rpx; border: 1rpx solid #bfd0fa; background: #f4f7ff; color: #3d6df2; }
.upload-button { width: 116rpx; border: 1rpx solid #e0a23a; background: #fff8e8; color: #9a6500; }
.cancel-button { width: 116rpx; border: 1rpx solid #d4d8de; background: #f5f6f8; color: #8c959f; }
.save-button::after, .upload-button::after, .cancel-button::after { border: 0; }
.save-button[disabled], .upload-button[disabled], .cancel-button[disabled] { opacity: .45; }
.empty { padding: 28rpx 0; color: #9aa0a6; font-size: 24rpx; text-align: center; }
@media (max-width: 420px) {
  .receipt-row { align-items: stretch; flex-direction: column; }
  .upload-button, .cancel-button { width: 100%; }
}
</style>
