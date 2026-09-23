<template>
  <workbench-reminder />
  <scroll-view class="page" scroll-y>
    <view v-if="showTabs" class="tabs">
      <view :class="tabClass('inbound')" @click="switchTab('inbound')">
        <text>入库单</text>
      </view>
      <view :class="tabClass('outbound')" @click="switchTab('outbound')">
        <text>出库单</text>
      </view>
    </view>

    <view v-if="activeTab === 'inbound'" class="card">
      <view class="head">
        <text class="head-title">入库信息</text>
        <button class="ghost" @click="resetInbound">重置</button>
      </view>

      <view class="item">
        <text class="label">仓库</text>
        <view class="picker-box" @click="pickWarehouse('inbound')">
          <text>{{ textOf(inboundForm.warehouse, '请选择仓库') }}</text>
        </view>
      </view>

      <view class="item">
        <text class="label">日期</text>
        <picker mode="date" :value="inboundForm.inboundDate" @change="onInboundDate">
          <view class="picker-box">
            <text>{{ inboundForm.inboundDate }}</text>
          </view>
        </picker>
      </view>

      <view class="item">
        <text class="label">供应商</text>
        <view class="picker-box" @click="pickPartner">
          <text>{{ textOf(inboundForm.partnerName, '请选择供应商') }}</text>
        </view>
      </view>

      <view class="item">
        <text class="label">备注</text>
        <textarea
          v-model="inboundForm.remark"
          class="textarea"
          placeholder="补充说明"
          placeholder-class="placeholder"
        />
      </view>

      <view class="notice-box">
        <text class="notice-text">
          移动端仅提交入库申请，不提供审批与检验结果操作，提交后检验结果默认为待检。
        </text>
      </view>

      <view class="item">
        <text class="label">搜索物料</text>
        <input
          v-model="materialKeyword"
          class="input"
          placeholder="编号、名称、规格"
          placeholder-class="placeholder"
        />
      </view>

      <view class="row">
        <button class="sub-btn" @click="loadMaterials">
          {{ loadingMaterials ? '加载中...' : '搜索物料' }}
        </button>
        <button class="sub-btn" @click="resetMaterialSearch">常用物料</button>
      </view>

      <view class="list">
        <view
          v-for="(item, index) in materialRows"
          :key="materialKey(item, index)"
          :class="optionClass(hasInbound(item.id))"
          @click="addInbound(item)"
        >
          <text class="option-title">{{ textOf(item.materialName) }}</text>
          <text class="option-text">{{ textOf(item.materialNo) }} / {{ textOf(item.specification) }}</text>
          <text class="option-text">库存 {{ numText(item.stockQuantity, 3) }} {{ textOf(item.unit, '') }}</text>
        </view>
      </view>

      <view class="section">
        <text class="section-title">入库明细</text>
        <text class="muted">{{ inboundDetails.length }} 条</text>
      </view>

      <view v-if="inboundDetails.length === 0" class="empty">先选择要入库的物料</view>

      <view v-for="(item, index) in inboundDetails" :key="item.key" class="detail">
        <view class="head">
          <view>
            <text class="option-title">{{ textOf(item.materialName) }}</text>
            <text class="option-text">{{ textOf(item.materialNo) }} / {{ textOf(item.specification) }}</text>
          </view>
          <button class="danger" @click="removeInbound(index)">删除</button>
        </view>

        <view class="row">
          <view class="grow">
            <text class="label">数量</text>
            <input
              v-model="item.quantityText"
              class="input"
              type="digit"
              placeholder="数量"
              placeholder-class="placeholder"
            />
          </view>
          <view class="grow">
            <text class="label">单价</text>
            <input
              v-model="item.unitPriceText"
              class="input"
              type="digit"
              placeholder="单价"
              placeholder-class="placeholder"
            />
          </view>
        </view>

        <view class="item">
          <text class="label">备注</text>
          <input
            v-model="item.remark"
            class="input"
            placeholder="可选"
            placeholder-class="placeholder"
          />
        </view>

        <view class="kv">
          <text>金额</text>
          <text>{{ money(lineInboundAmount(item)) }}</text>
        </view>
      </view>

      <view class="totals">
        <text>总数量 {{ numText(inboundTotalQty, 3) }}</text>
        <text>总金额 {{ money(inboundTotalAmount) }}</text>
      </view>

      <button class="submit inbound" :disabled="savingInbound" @click="submitInbound">
        {{ savingInbound ? '提交中...' : '提交入库单' }}
      </button>
    </view>

    <view v-else class="card">
      <view class="head">
        <text class="head-title">出库信息</text>
        <button class="ghost" @click="resetOutbound">重置</button>
      </view>

      <view class="item">
        <text class="label">仓库</text>
        <view class="picker-box" @click="pickWarehouse('outbound')">
          <text>{{ textOf(outboundForm.warehouse, '请选择仓库') }}</text>
        </view>
      </view>

      <view class="item">
        <text class="label">日期</text>
        <picker mode="date" :value="outboundForm.outboundDate" @change="onOutboundDate">
          <view class="picker-box">
            <text>{{ outboundForm.outboundDate }}</text>
          </view>
        </picker>
      </view>

      <view class="item">
        <text class="label">用途</text>
        <input
          v-model="outboundForm.purpose"
          class="input"
          placeholder="例如生产领料"
          placeholder-class="placeholder"
        />
      </view>

      <view class="item">
        <text class="label">备注</text>
        <textarea
          v-model="outboundForm.remark"
          class="textarea"
          placeholder="补充说明"
          placeholder-class="placeholder"
        />
      </view>

      <view class="notice-box">
        <text class="notice-text">出库仅支持选择已有批次，不支持直接选择已有物料。</text>
      </view>

      <view class="item">
        <text class="label">搜索批次</text>
        <input
          v-model="batchKeyword"
          class="input"
          placeholder="批次号、物料编号、名称"
          placeholder-class="placeholder"
        />
      </view>

      <view class="row">
        <button class="sub-btn" @click="loadBatches">
          {{ loadingBatches ? '加载中...' : '搜索批次' }}
        </button>
        <button class="sub-btn" @click="resetBatchSearch">当前仓库批次</button>
      </view>

      <view class="list">
        <view
          v-for="(item, index) in batchRows"
          :key="batchKey(item, index)"
          :class="optionClass(hasOutbound(item.id))"
          @click="addOutbound(item)"
        >
          <text class="option-title">{{ textOf(item.batchNo) }}</text>
          <text class="option-text">{{ textOf(item.materialName) }} / {{ textOf(item.materialNo) }}</text>
          <text class="option-text">
            {{ textOf(item.warehouse) }} / 可用 {{ numText(item.remainingQuantity, 3) }} {{ textOf(item.unit, '') }}
          </text>
        </view>
      </view>

      <view class="section">
        <text class="section-title">出库明细</text>
        <text class="muted">{{ outboundDetails.length }} 条</text>
      </view>

      <view v-if="outboundDetails.length === 0" class="empty">先选择要出库的批次</view>

      <view v-for="(item, index) in outboundDetails" :key="item.key" class="detail">
        <view class="head">
          <view>
            <text class="option-title">{{ textOf(item.materialName) }}</text>
            <text class="option-text">{{ textOf(item.batchNo) }} / {{ textOf(item.materialNo) }}</text>
          </view>
          <button class="danger" @click="removeOutbound(index)">删除</button>
        </view>

        <view class="kv">
          <text>可用库存</text>
          <text>{{ numText(item.remainingQuantity, 3) }} {{ textOf(item.unit, '') }}</text>
        </view>

        <view class="row">
          <view class="grow">
            <text class="label">数量</text>
            <input
              v-model="item.quantityText"
              class="input"
              type="digit"
              placeholder="数量"
              placeholder-class="placeholder"
            />
          </view>
          <view class="grow">
            <text class="label">单价</text>
            <view class="picker-box readonly">
              <text>{{ money(item.unitPrice) }}</text>
            </view>
          </view>
        </view>

        <view class="item">
          <text class="label">备注</text>
          <input
            v-model="item.remark"
            class="input"
            placeholder="可选"
            placeholder-class="placeholder"
          />
        </view>

        <view class="kv">
          <text>金额</text>
          <text>{{ money(lineOutboundAmount(item)) }}</text>
        </view>
      </view>

      <view class="totals outbound-box">
        <text>总数量 {{ numText(outboundTotalQty, 3) }}</text>
        <text>总金额 {{ money(outboundTotalAmount) }}</text>
      </view>

      <button class="submit outbound" :disabled="savingOutbound" @click="submitOutbound">
        {{ savingOutbound ? '提交中...' : '提交出库单' }}
      </button>
    </view>

    <view class="card">
      <view class="head">
        <text class="head-title">最近单据</text>
            <button class="ghost app-refresh-button" @click="refreshRecords"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
      </view>

      <view v-if="currentLoading" class="empty">单据加载中...</view>
      <view v-else-if="currentRecords.length === 0" class="empty">暂时还没有单据</view>

      <view v-else class="list">
        <view v-for="(item, index) in currentRecords" :key="recordKey(item, index)" class="detail">
          <view class="head">
            <text class="option-title">{{ textOf(item.recordNo) }}</text>
            <text class="option-text">{{ dateText(item.recordDate) }}</text>
          </view>
          <view class="kv">
            <text>仓库</text>
            <text>{{ textOf(item.warehouse) }}</text>
          </view>
          <view class="kv">
            <text>数量</text>
            <text>{{ numText(item.totalQuantity, 3) }}</text>
          </view>
          <view class="kv">
            <text>金额</text>
            <text>{{ money(item.totalAmount) }}</text>
          </view>
          <view v-if="activeTab === 'outbound' && has(item.purpose)" class="kv">
            <text>用途</text>
            <text>{{ textOf(item.purpose) }}</text>
          </view>
          <text v-if="has(item.detailSummary)" class="option-text summary">{{ trim(item.detailSummary) }}</text>
          <text v-if="has(item.remark)" class="option-text summary muted-box">{{ trim(item.remark) }}</text>
        </view>
      </view>
    </view>
  </scroll-view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { materialIOApi } from '../../api/warehouse/materialIO'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'

const toast = useToast()
const activeTab = ref('inbound')
const materialKeyword = ref('')
const batchKeyword = ref('')
const warehouseRows = ref([])
const materialRows = ref([])
const partnerRows = ref([])
const batchRows = ref([])
const inboundDetails = ref([])
const outboundDetails = ref([])
const inboundRecords = ref([])
const outboundRecords = ref([])
const loadingMaterials = ref(false)
const loadingBatches = ref(false)
const loadingInboundRecords = ref(false)
const loadingOutboundRecords = ref(false)
const savingInbound = ref(false)
const savingOutbound = ref(false)
const inboundForm = reactive({ warehouse: '', inboundDate: today(), partnerId: null, partnerName: '', remark: '' })
const outboundForm = reactive({ warehouse: '', outboundDate: today(), purpose: '', remark: '' })

function trim(value) {
  return value == null ? '' : String(value).trim()
}

function has(value) {
  return trim(value).length > 0
}

function textOf(value, fallback = '-') {
  return has(value) ? trim(value) : fallback
}

function num(value) {
  const parsed = Number(value ?? 0)
  return Number.isNaN(parsed) ? 0 : parsed
}

function numInput(value) {
  const text = trim(value)
  if (!text) return null
  const parsed = Number(text)
  return Number.isNaN(parsed) ? null : parsed
}

function numText(value, precision = 2) {
  return num(value).toFixed(precision).replace(/\.?0+$/, '') || '0'
}

function money(value) {
  return `CNY ${numText(value, 2)}`
}

function today() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function dateText(value) {
  const text = trim(value).replace('T', ' ')
  return text ? text.slice(0, 16) : '-'
}

function tabClass(tab) {
  return activeTab.value === tab ? `tab active ${tab}` : 'tab'
}

function optionClass(active) {
  return active ? 'option active-option' : 'option'
}

function materialKey(item, index) {
  return `${item.id || index}-${item.materialNo || 'm'}`
}

function batchKey(item, index) {
  return `${item.id || index}-${item.batchNo || 'b'}`
}

function recordKey(item, index) {
  return `${item.id || index}-${item.recordNo || 'r'}`
}

function hasInbound(id) {
  return inboundDetails.value.some((item) => String(item.materialId) === String(id))
}

function hasOutbound(id) {
  return outboundDetails.value.some((item) => String(item.batchId) === String(id))
}

function lineInboundAmount(item) {
  return Math.max(numInput(item.quantityText) || 0, 0) * Math.max(numInput(item.unitPriceText) || 0, 0)
}

function lineOutboundAmount(item) {
  return Math.max(numInput(item.quantityText) || 0, 0) * num(item.unitPrice)
}

const inboundTotalQty = computed(() =>
  inboundDetails.value.reduce((sum, item) => sum + Math.max(numInput(item.quantityText) || 0, 0), 0)
)
const inboundTotalAmount = computed(() =>
  inboundDetails.value.reduce((sum, item) => sum + lineInboundAmount(item), 0)
)
const outboundTotalQty = computed(() =>
  outboundDetails.value.reduce((sum, item) => sum + Math.max(numInput(item.quantityText) || 0, 0), 0)
)
const outboundTotalAmount = computed(() =>
  outboundDetails.value.reduce((sum, item) => sum + lineOutboundAmount(item), 0)
)
const currentRecords = computed(() => (activeTab.value === 'inbound' ? inboundRecords.value : outboundRecords.value))
const currentLoading = computed(() =>
  activeTab.value === 'inbound' ? loadingInboundRecords.value : loadingOutboundRecords.value
)

function onInboundDate(e) {
  inboundForm.inboundDate = e?.detail?.value || today()
}

function onOutboundDate(e) {
  outboundForm.outboundDate = e?.detail?.value || today()
}

async function switchTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab

  if (tab === 'inbound') {
    if (!materialRows.value.length) {
      await loadMaterials()
    }
    return
  }

  if (has(outboundForm.warehouse) && !batchRows.value.length) {
    await loadBatches()
  }
}

async function pickWarehouse(mode) {
  if (!warehouseRows.value.length) {
    toast.showErrorToast('暂无可选仓库')
    return
  }
  try {
    const index = await new Promise((resolve, reject) => {
      uni.showActionSheet({
        itemList: warehouseRows.value.map((item) => textOf(item.warehouseName)),
        success: (res) => resolve(res.tapIndex),
        fail: (err) => reject(err),
      })
    })
    const name = warehouseRows.value[index]?.warehouseName || ''
    if (mode === 'inbound') {
      inboundForm.warehouse = name
      return
    }
    const changed = has(outboundForm.warehouse) && outboundForm.warehouse !== name
    outboundForm.warehouse = name
    if (changed && outboundDetails.value.length) {
      outboundDetails.value = []
      toast.showToast('切换仓库后已清空已选批次')
    }
    resetBatchSearch()
  } catch (error) {}
}

async function pickPartner() {
  if (!partnerRows.value.length) {
    toast.showErrorToast('暂无可选供应商')
    return
  }
  try {
    const index = await new Promise((resolve, reject) => {
      uni.showActionSheet({
        itemList: partnerRows.value.map((item) => {
          const code = textOf(item.partnerCode, '')
          const name = textOf(item.partnerName, '')
          return code ? `${name} (${code})` : name
        }),
        success: (res) => resolve(res.tapIndex),
        fail: (err) => reject(err),
      })
    })
    const partner = partnerRows.value[index]
    inboundForm.partnerId = partner?.id ?? null
    inboundForm.partnerName = partner?.partnerName || ''
  } catch (error) {}
}

async function loadWarehouses() {
  const res = await materialIOApi.listWarehouses('', 50)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载仓库失败')
    return
  }
  warehouseRows.value = Array.isArray(res.data) ? res.data : []
  if (!has(inboundForm.warehouse) && warehouseRows.value[0]) {
    inboundForm.warehouse = warehouseRows.value[0].warehouseName || ''
  }
  if (!has(outboundForm.warehouse) && warehouseRows.value[0]) {
    outboundForm.warehouse = warehouseRows.value[0].warehouseName || ''
  }
}

async function loadPartners() {
  const res = await materialIOApi.listPartners('', 100)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载供应商失败')
    return
  }
  partnerRows.value = Array.isArray(res.data) ? res.data : []
}

async function loadMaterials() {
  if (activeTab.value !== 'inbound') return
  loadingMaterials.value = true
  try {
    const res = await materialIOApi.listMaterials(materialKeyword.value, 30)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载物料失败')
      return
    }
    materialRows.value = Array.isArray(res.data) ? res.data : []
  } finally {
    loadingMaterials.value = false
  }
}

async function loadBatches() {
  if (!has(outboundForm.warehouse)) {
    batchRows.value = []
    toast.showToast('请先选择出库仓库')
    return
  }
  loadingBatches.value = true
  try {
    const res = await materialIOApi.listBatches({
      query: batchKeyword.value,
      limit: 30,
      warehouse: outboundForm.warehouse,
    })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载批次失败')
      return
    }
    batchRows.value = Array.isArray(res.data) ? res.data : []
  } finally {
    loadingBatches.value = false
  }
}

function resetMaterialSearch() {
  materialKeyword.value = ''
  loadMaterials()
}

function resetBatchSearch() {
  batchKeyword.value = ''
  loadBatches()
}

function addInbound(item) {
  if (hasInbound(item.id)) {
    toast.showToast('该物料已在单据中')
    return
  }
  inboundDetails.value = [
    {
      key: `in-${item.id}-${Date.now()}`,
      materialId: item.id,
      materialNo: item.materialNo,
      materialName: item.materialName,
      specification: item.specification,
      quantityText: '',
      unitPriceText: numText(item.unitPrice, 2),
      remark: '',
    },
  ]
  if (!has(inboundForm.partnerName) && has(item.supplierName)) {
    const matchedPartner = partnerRows.value.find((partner) => trim(partner.partnerName) === trim(item.supplierName))
    inboundForm.partnerId = matchedPartner?.id ?? null
    inboundForm.partnerName = matchedPartner?.partnerName || item.supplierName
  }
}

function addOutbound(item) {
  if (!has(outboundForm.warehouse)) {
    toast.showToast('请先选择出库仓库')
    return
  }
  if (hasOutbound(item.id)) {
    toast.showToast('该批次已在单据中')
    return
  }
  outboundDetails.value = [
    ...outboundDetails.value,
    {
      key: `out-${item.id}-${Date.now()}`,
      batchId: item.id,
      batchNo: item.batchNo,
      materialName: item.materialName,
      materialNo: item.materialNo,
      specification: item.specification,
      unit: item.unit,
      remainingQuantity: num(item.remainingQuantity),
      unitPrice: num(item.unitPrice),
      quantityText: '',
      remark: '',
    },
  ]
}

function removeInbound(index) {
  inboundDetails.value = inboundDetails.value.filter((_, currentIndex) => currentIndex !== index)
}

function removeOutbound(index) {
  outboundDetails.value = outboundDetails.value.filter((_, currentIndex) => currentIndex !== index)
}

function resetInbound() {
  inboundForm.warehouse = warehouseRows.value[0]?.warehouseName || ''
  inboundForm.inboundDate = today()
  inboundForm.partnerId = null
  inboundForm.partnerName = ''
  inboundForm.remark = ''
  inboundDetails.value = []
}

function resetOutbound() {
  outboundForm.warehouse = warehouseRows.value[0]?.warehouseName || ''
  outboundForm.outboundDate = today()
  outboundForm.purpose = ''
  outboundForm.remark = ''
  outboundDetails.value = []
  resetBatchSearch()
}

async function loadInboundRecords() {
  loadingInboundRecords.value = true
  try {
    const res = await materialIOApi.listInboundRecords(10)
    if (res.code === API_CODE_SUCCESS) {
      inboundRecords.value = Array.isArray(res.data) ? res.data : []
    }
  } finally {
    loadingInboundRecords.value = false
  }
}

async function loadOutboundRecords() {
  loadingOutboundRecords.value = true
  try {
    const res = await materialIOApi.listOutboundRecords(10)
    if (res.code === API_CODE_SUCCESS) {
      outboundRecords.value = Array.isArray(res.data) ? res.data : []
    }
  } finally {
    loadingOutboundRecords.value = false
  }
}

function refreshRecords() {
  return activeTab.value === 'inbound' ? loadInboundRecords() : loadOutboundRecords()
}

function validInbound() {
  if (!has(inboundForm.warehouse)) {
    toast.showToast('请选择入库仓库')
    return false
  }
  if (!inboundDetails.value.length) {
    toast.showToast('请先选择入库物料')
    return false
  }
  const invalid = inboundDetails.value.find((item) => {
    const quantity = numInput(item.quantityText)
    const unitPrice = numInput(item.unitPriceText)
    return quantity == null || quantity <= 0 || unitPrice == null || unitPrice < 0
  })
  if (invalid) {
    toast.showToast(`请检查物料 ${textOf(invalid.materialName)} 的数量和单价`)
    return false
  }
  return true
}

function validOutbound() {
  if (!has(outboundForm.warehouse)) {
    toast.showToast('请选择出库仓库')
    return false
  }
  if (!outboundDetails.value.length) {
    toast.showToast('请先选择出库批次')
    return false
  }
  const invalid = outboundDetails.value.find((item) => {
    const quantity = numInput(item.quantityText) || 0
    return quantity <= 0 || quantity > num(item.remainingQuantity)
  })
  if (invalid) {
    toast.showToast(`请检查批次 ${textOf(invalid.batchNo)} 的出库数量`)
    return false
  }
  return true
}

async function submitInbound() {
  if (!validInbound()) return
  savingInbound.value = true
  try {
    const res = await materialIOApi.saveInbound({
      warehouse: inboundForm.warehouse,
      inboundDate: inboundForm.inboundDate,
      partnerId: inboundForm.partnerId,
      partnerName: trim(inboundForm.partnerName) || null,
      remark: trim(inboundForm.remark) || null,
      detailList: inboundDetails.value.map((item) => ({
        materialId: item.materialId,
        inboundQuantity: Number((numInput(item.quantityText) || 0).toFixed(3)),
        unitPrice: Number((numInput(item.unitPriceText) || 0).toFixed(2)),
        remark: trim(item.remark) || null,
      })),
    })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '入库单提交失败')
      return
    }
    toast.showSuccessToast('入库申请已提交，检验结果默认为待检')
    resetInbound()
    await Promise.all([loadInboundRecords(), loadMaterials(), loadBatches()])
  } finally {
    savingInbound.value = false
  }
}

async function submitOutbound() {
  if (!validOutbound()) return
  savingOutbound.value = true
  try {
    const res = await materialIOApi.saveOutbound({
      warehouse: outboundForm.warehouse,
      outboundDate: outboundForm.outboundDate,
      purpose: trim(outboundForm.purpose) || null,
      remark: trim(outboundForm.remark) || null,
      detailList: outboundDetails.value.map((item) => ({
        batchId: item.batchId,
        outboundQuantity: Number((numInput(item.quantityText) || 0).toFixed(3)),
        remark: trim(item.remark) || null,
      })),
    })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '出库单提交失败')
      return
    }
    toast.showSuccessToast('出库单已提交')
    resetOutbound()
    await Promise.all([loadOutboundRecords(), loadBatches()])
  } finally {
    savingOutbound.value = false
  }
}

async function initPage() {
  const passed = await authGuard()
  if (!passed) return
  await loadWarehouses()
  await Promise.all([loadPartners(), loadMaterials(), loadInboundRecords(), loadOutboundRecords()])
}

onLoad(() => {
  initPage()
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--app-bg);
}

.hero,
.card {
  margin: 24rpx;
  background: var(--app-surface);
  border-radius: var(--app-radius-lg);
  box-shadow: var(--app-shadow);
}

.hero {
  padding: 28rpx 24rpx;
  margin-bottom: 0;
}

.title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: var(--app-text);
}

.subtitle,
.option-text,
.muted {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  color: var(--app-text-muted);
  line-height: 1.7;
}

.tabs,
.row,
.head,
.kv,
.totals,
.section {
  display: flex;
  gap: 16rpx;
  align-items: center;
  justify-content: space-between;
}

.tabs {
  margin: 24rpx;
  margin-top: 16rpx;
  padding: 8rpx;
  border-radius: 22rpx;
  background: var(--app-surface);
  box-shadow: var(--app-shadow);
}

.tab {
  flex: 1;
  padding: 20rpx 0;
  text-align: center;
  border-radius: 18rpx;
  color: var(--app-text-secondary);
}

.tab.active.inbound,
.tab.active.outbound {
  background: var(--app-primary-soft);
  color: var(--app-primary);
  font-weight: 600;
}

.card {
  padding: 24rpx;
}

.head-title,
.section-title,
.option-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--app-text);
}

.ghost,
.sub-btn,
.danger,
.submit {
  border: none;
}

.ghost,
.danger {
  min-width: 120rpx;
  height: 60rpx;
  padding: 0 20rpx;
  border-radius: 16rpx;
  font-size: 22rpx;
}

.ghost {
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
  border: 2rpx solid var(--app-border);
}

.danger {
  background: var(--app-danger-soft);
  color: var(--app-danger);
}

.item {
  margin-top: 20rpx;
}

.label {
  display: block;
  margin-bottom: 10rpx;
  font-size: 24rpx;
  color: var(--app-text-secondary);
}

.input,
.textarea,
.picker-box {
  width: 100%;
  box-sizing: border-box;
  border-radius: 18rpx;
  border: 2rpx solid var(--app-border);
  background: var(--app-surface-soft);
}

.input,
.picker-box {
  min-height: 84rpx;
  padding: 0 22rpx;
  display: flex;
  align-items: center;
}

.picker-box.readonly {
  background: #f1f4f8;
}

.textarea {
  min-height: 150rpx;
  padding: 22rpx;
}

.placeholder {
  color: var(--app-text-muted);
}

.sub-btn {
  flex: 1;
  height: 78rpx;
  border-radius: 18rpx;
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
  border: 2rpx solid var(--app-border);
  font-size: 24rpx;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-top: 18rpx;
}

.option,
.detail,
.empty,
.totals {
  padding: 20rpx;
  border-radius: 20rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
}

.active-option {
  border-color: var(--app-primary);
  background: var(--app-primary-soft);
}

.empty {
  color: var(--app-text-muted);
  font-size: 24rpx;
}

.grow {
  flex: 1;
}

.summary {
  margin-top: 14rpx;
  padding: 16rpx 18rpx;
  border-radius: 16rpx;
  background: #eef2f6;
}

.summary.muted-box {
  background: #f2f4f7;
}

.notice-box {
  margin-top: 20rpx;
  padding: 18rpx 20rpx;
  border-radius: 18rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
}

.notice-text {
  display: block;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--app-text-secondary);
}

.totals {
  margin-top: 20rpx;
}

.outbound-box {
  background: #f8fafc;
}

.submit {
  margin-top: 20rpx;
  width: 100%;
  height: 90rpx;
  border-radius: 20rpx;
  color: #fff;
  font-size: 28rpx;
  font-weight: 600;
  background: var(--app-primary);
}

@media (max-width: 420px) {
  .row {
    flex-direction: column;
  }

  .grow {
    width: 100%;
  }
}


/* #ifdef APP-PLUS */
.tabs,
.row,
.head,
.kv,
.totals,
.section {
  gap: 0;
}

.tabs > * + *,
.row > * + *,
.head > * + *,
.kv > * + *,
.totals > * + *,
.section > * + * {
  margin-left: 16rpx;
}

.list {
  gap: 0;
}

.list > * + * {
  margin-top: 16rpx;
}

@media (max-width: 420px) {
  .row > * + * {
    margin-left: 0;
    margin-top: 16rpx;
  }
}
/* #endif */
</style>
