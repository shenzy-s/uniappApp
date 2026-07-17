<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="displayDetails"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="50"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :loading-more-enabled="false"
      :hide-empty-view="true"
      @query="queryDetails"
    >
      <view class="top-panel">
          <view class="summary-card">
            <view class="summary-head">
              <view>
                <text class="summary-title">供应商入库</text>
                <text class="summary-desc">按供应商发货单带出待入库明细</text>
              </view>
              <uni-tag text="待检" type="warning" size="small" :circle="true" />
            </view>

            <view class="summary-grid">
              <view class="summary-item">
                <text class="summary-value">{{ inboundDetails.length }}</text>
                <text class="summary-label">明细</text>
              </view>
              <view class="summary-item">
                <text class="summary-value">{{ numText(inboundTotalQty, 3) }}</text>
                <text class="summary-label">数量</text>
              </view>
              <view class="summary-item">
                <text class="summary-value">{{ money(inboundTotalAmount, false) }}</text>
                <text class="summary-label">金额</text>
              </view>
            </view>
          </view>

          <view class="form-card">
            <view class="card-head">
              <text class="card-title">入库信息</text>
              <view class="head-actions">
                <button class="icon-text-btn" @click="openRecentInboundPage">
                  <uni-icons type="calendar" size="16" color="#64748b" />
                  <text>最近</text>
                </button>
                <button class="icon-text-btn" @click="resetInbound">
                  <uni-icons type="refreshempty" size="16" color="#64748b" />
                  <text>重置</text>
                </button>
              </view>
            </view>

            <view class="field-block">
              <text class="label required">入库类型</text>
              <view class="picker-box" @click="openInboundTypePicker">
                <text class="picker-text">{{ inboundTypeText(inboundForm.inboundType) }}</text>
                <uni-icons type="right" size="16" color="#94a3b8" />
              </view>
            </view>

            <view class="field-block">
              <text class="label required">供应商</text>
              <view :class="partnerSelectDisabled ? 'picker-box disabled' : 'picker-box'" @click="openSupplierPicker">
                <text class="picker-text">{{ textOf(inboundForm.partnerName, '请选择供应商') }}</text>
                <uni-icons type="right" size="16" color="#94a3b8" />
              </view>
            </view>

            <view class="field-block">
              <text class="label required">采购订单</text>
              <view class="picker-box" @click="openPurchaseOrderPicker">
                <text class="picker-text">{{ textOf(inboundForm.orderNo, '请选择采购订单（可切换追加）') }}</text>
                <uni-icons type="right" size="16" color="#94a3b8" />
              </view>
              <text class="field-hint">采购订单入库可按订单逐次追加明细，供应商信息由订单自动带出。</text>
            </view>

            <view class="field-block">
              <text class="label">发货单</text>
              <view class="picker-box" @click="openDeliveryPicker">
                <text class="picker-text">{{ textOf(inboundForm.deliveryNo, '请选择待入库发货单') }}</text>
                <uni-icons type="right" size="16" color="#94a3b8" />
              </view>
            </view>

            <view class="field-row">
              <view class="field-block">
                <text class="label required">入库仓库</text>
                <view class="picker-box" @click="openWarehousePicker">
                  <text class="picker-text">{{ textOf(inboundForm.warehouse, '请选择仓库') }}</text>
                  <uni-icons type="right" size="16" color="#94a3b8" />
                </view>
              </view>
              <view class="field-block">
                <text class="label">入库日期</text>
                <view class="picker-box" @click="openDateSheet">
                  <text class="picker-text">{{ inboundForm.inboundDate }}</text>
                  <uni-icons type="right" size="16" color="#94a3b8" />
                </view>
              </view>
            </view>

            <view class="field-block">
              <text class="label required">检验结果</text>
              <view class="picker-box" @click="openInspectResultPicker">
                <text class="picker-text">{{ inspectResultText(inboundForm.inspectResult) }}</text>
                <uni-icons type="right" size="16" color="#94a3b8" />
              </view>
            </view>

            <view class="field-block">
              <text class="label">备注</text>
              <uni-easyinput
                v-model="inboundForm.remark"
                class="remark-input"
                type="textarea"
                :maxlength="200"
                :auto-height="false"
                placeholder="请输入备注"
                :input-border="false"
                :styles="easyInputStyles"
              />
            </view>
          </view>

          <view class="list-head">
            <view>
              <text class="card-title">入库明细</text>
              <text class="list-tip">{{ detailTipText }}</text>
            </view>
          </view>
      </view>

      <view v-if="loadingDetails" class="state-card">
        <uni-icons type="spinner-cycle" size="26" color="#2f7df6" />
        <text class="state-title">正在加载发货明细...</text>
      </view>

      <view v-else-if="!displayDetails.length" class="state-card empty">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="state-title">暂无可入库明细</text>
        <text class="state-desc">请选择供应商和待入库发货单</text>
      </view>

      <view v-else class="detail-list">
        <view
          v-for="(item, index) in displayDetails"
          :key="item.key || index"
          class="detail-card"
          @click="openQuantityDialog(item)"
        >
          <view class="detail-head">
            <view class="detail-main">
              <text class="detail-title">{{ textOf(item.materialName) }}</text>
              <text class="detail-subtitle">{{ textOf(item.materialNo) }} / {{ textOf(item.specification) }}</text>
            </view>
            <uni-tag text="供应商发货" type="success" size="small" :circle="true" />
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-value">{{ numText(item.orderQuantity, 3) }}</text>
              <text class="metric-label">发货</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numText(item.receivedQuantity, 3) }}</text>
              <text class="metric-label">已收</text>
            </view>
            <view class="metric-item warning">
              <text class="metric-value">{{ numText(item.remainingQuantity, 3) }}</text>
              <text class="metric-label">可入</text>
            </view>
            <view class="metric-item primary">
              <text class="metric-value">{{ numText(item.quantityText, 3) }}</text>
              <text class="metric-label">本次</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">发货单</text>
              <text class="info-value">{{ textOf(item.deliveryNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">采购单</text>
              <text class="info-value">{{ textOf(item.orderNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">模具</text>
              <text class="info-value">{{ textOf(item.moldNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">单位</text>
              <text class="info-value">{{ textOf(item.unit, '-') }}</text>
            </view>
          </view>

          <view class="detail-footer">
            <text class="detail-entry">点击修改数量和备注</text>
            <uni-icons type="right" size="18" color="#2f7df6" />
          </view>
        </view>
      </view>

      <view class="bottom-space"></view>
    </z-paging>

    <view class="submit-bar">
      <view class="submit-summary">
        <text class="submit-total">{{ numText(inboundTotalQty, 3) }}</text>
        <text class="submit-label">本次入库数量</text>
      </view>
      <button class="submit-btn" :disabled="savingInbound" @click="submitInbound">
        {{ savingInbound ? '提交中...' : '提交入库' }}
      </button>
    </view>

    <uni-popup ref="inboundTypePopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel option-panel">
        <view class="popup-head">
          <view class="popup-main">
            <text class="popup-title">选择入库类型</text>
            <text class="popup-subtitle">同步电脑端仓储入库确认类型</text>
          </view>
          <button class="popup-close" @click="closeInboundTypePicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="option-list">
          <view
            v-for="item in inboundTypeOptions"
            :key="item.value"
            :class="Number(item.value) === Number(inboundForm.inboundType) ? 'option-card active' : 'option-card'"
            @click="selectInboundType(item)"
          >
            <text class="option-name">{{ item.text }}</text>
            <uni-icons
              v-if="Number(item.value) === Number(inboundForm.inboundType)"
              type="checkmarkempty"
              size="22"
              color="#2f7df6"
            />
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="inspectResultPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel option-panel">
        <view class="popup-head">
          <view class="popup-main">
            <text class="popup-title">选择检验结果</text>
            <text class="popup-subtitle">提交后用于入库确认判断</text>
          </view>
          <button class="popup-close" @click="closeInspectResultPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="option-list">
          <view
            v-for="item in inspectResultOptions"
            :key="item.value"
            :class="Number(item.value) === Number(inboundForm.inspectResult) ? 'option-card active' : 'option-card'"
            @click="selectInspectResult(item)"
          >
            <text class="option-name">{{ item.text }}</text>
            <uni-icons
              v-if="Number(item.value) === Number(inboundForm.inspectResult)"
              type="checkmarkempty"
              size="22"
              color="#2f7df6"
            />
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="warehousePopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel warehouse-panel">
        <view class="popup-head">
          <view class="popup-main">
            <text class="popup-title">选择入库仓库</text>
            <text class="popup-subtitle">同步电脑端仓储入库确认仓库列表</text>
          </view>
          <button class="popup-close" @click="closeWarehousePicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <uni-search-bar
          v-model="warehouseKeyword"
          class="supplier-search"
          radius="18"
          placeholder="搜索仓库名称 / 编码"
          cancel-button="none"
          bg-color="#ffffff"
          @confirm="searchWarehouses"
          @clear="searchWarehouses"
        />

        <scroll-view class="supplier-list" scroll-y>
          <view v-if="!filteredWarehouseRows.length" class="supplier-empty">
            <uni-icons type="folder-add" size="28" color="#94a3b8" />
            <text>暂无仓库</text>
          </view>
          <view
            v-for="item in filteredWarehouseRows"
            :key="item.id || item.warehouseName"
            :class="String(item.warehouseName) === String(inboundForm.warehouse) ? 'warehouse-card active' : 'warehouse-card'"
            @click="selectWarehouse(item)"
          >
            <view class="warehouse-main">
              <text class="warehouse-name">{{ textOf(item.warehouseName) }}</text>
              <text class="warehouse-meta">{{ warehouseMetaText(item) }}</text>
            </view>
            <uni-icons
              v-if="String(item.warehouseName) === String(inboundForm.warehouse)"
              type="checkmarkempty"
              size="22"
              color="#2f7df6"
            />
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="supplierPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel supplier-panel">
        <view class="popup-head">
          <view class="popup-main">
            <text class="popup-title">选择供应商</text>
            <text class="popup-subtitle">同步电脑端仓储入库确认供应商列表</text>
          </view>
          <button class="popup-close" @click="closeSupplierPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <uni-search-bar
          v-model="supplierKeyword"
          class="supplier-search"
          radius="18"
          placeholder="搜索供应商名称 / 编码"
          cancel-button="none"
          bg-color="#ffffff"
          @confirm="searchSuppliers"
          @clear="searchSuppliers"
        />

        <scroll-view class="supplier-list" scroll-y>
          <view v-if="!filteredSupplierRows.length" class="supplier-empty">
            <uni-icons type="folder-add" size="28" color="#94a3b8" />
            <text>暂无供应商</text>
          </view>
          <view
            v-for="item in filteredSupplierRows"
            :key="item.id"
            :class="String(item.id) === String(inboundForm.partnerId) ? 'supplier-card active' : 'supplier-card'"
            @click="selectSupplier(item)"
          >
            <view class="supplier-main">
              <text class="supplier-name">{{ textOf(item.partnerName) }}</text>
              <text class="supplier-meta">{{ supplierMetaText(item) }}</text>
            </view>
            <uni-icons
              v-if="String(item.id) === String(inboundForm.partnerId)"
              type="checkmarkempty"
              size="22"
              color="#2f7df6"
            />
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="purchaseOrderPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel delivery-panel">
        <view class="popup-head">
          <view class="popup-main">
            <text class="popup-title">选择采购订单</text>
            <text class="popup-subtitle">支持切换追加同一供应商的采购订单明细</text>
          </view>
          <button class="popup-close" @click="closePurchaseOrderPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <uni-search-bar
          v-model="purchaseOrderKeyword"
          class="supplier-search"
          radius="18"
          placeholder="搜索采购订单号 / 模具号 / 供应商"
          cancel-button="none"
          bg-color="#ffffff"
          @confirm="searchPurchaseOrders"
          @clear="searchPurchaseOrders"
        />

        <scroll-view class="supplier-list" scroll-y>
          <view v-if="!filteredPurchaseOrderRows.length" class="supplier-empty">
            <uni-icons type="folder-add" size="28" color="#94a3b8" />
            <text>暂无可入库采购订单</text>
          </view>
          <view
            v-for="item in filteredPurchaseOrderRows"
            :key="item.id"
            :class="String(item.id) === String(inboundForm.orderId) ? 'delivery-card active' : 'delivery-card'"
            @click="selectPurchaseOrder(item)"
          >
            <view class="delivery-main">
              <view class="delivery-head">
                <text class="delivery-no">{{ textOf(item.orderNo) }}</text>
                <uni-tag :text="statusLabel(item.status)" type="primary" size="small" :circle="true" />
              </view>
              <text class="delivery-meta">{{ purchaseOrderMetaText(item) }}</text>
            </view>
            <uni-icons
              v-if="String(item.id) === String(inboundForm.orderId)"
              type="checkmarkempty"
              size="22"
              color="#2f7df6"
            />
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="deliveryPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel delivery-panel">
        <view class="popup-head">
          <view class="popup-main">
            <text class="popup-title">选择发货单</text>
            <text class="popup-subtitle">仅显示当前供应商待入库发货单</text>
          </view>
          <button class="popup-close" @click="closeDeliveryPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <uni-search-bar
          v-model="deliveryKeyword"
          class="supplier-search"
          radius="18"
          placeholder="搜索发货单号 / 采购单号"
          cancel-button="none"
          bg-color="#ffffff"
          @confirm="searchDeliveries"
          @clear="searchDeliveries"
        />

        <scroll-view class="supplier-list" scroll-y>
          <view v-if="!filteredDeliveryRows.length" class="supplier-empty">
            <uni-icons type="folder-add" size="28" color="#94a3b8" />
            <text>暂无待入库发货单</text>
          </view>
          <view
            v-for="item in filteredDeliveryRows"
            :key="item.id"
            :class="String(item.id) === String(inboundForm.deliveryId) ? 'delivery-card active' : 'delivery-card'"
            @click="selectDelivery(item)"
          >
            <view class="delivery-main">
              <view class="delivery-head">
                <text class="delivery-no">{{ textOf(item.deliveryNo) }}</text>
                <uni-tag :text="`可入 ${numText(item.remainingQty, 3)}`" type="warning" size="small" :circle="true" />
              </view>
              <text class="delivery-meta">{{ deliveryMetaText(item) }}</text>
            </view>
            <uni-icons
              v-if="String(item.id) === String(inboundForm.deliveryId)"
              type="checkmarkempty"
              size="22"
              color="#2f7df6"
            />
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="quantityPopup" type="bottom" background-color="#ffffff" @change="onQuantityPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view class="popup-main">
            <text class="popup-title">{{ textOf(selectedDetail?.materialName) }}</text>
            <text class="popup-subtitle">可入 {{ numText(selectedDetail?.remainingQuantity, 3) }} {{ textOf(selectedDetail?.unit, '') }}</text>
          </view>
          <button class="popup-close" @click="closeQuantityDialog">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label required">本次入库数量</text>
          <uni-easyinput
            v-model="quantityText"
            type="digit"
            placeholder="请输入数量，填 0 可移除"
            :input-border="false"
            :styles="easyInputStyles"
          />
        </view>

        <view class="field-block">
          <text class="label">明细备注</text>
          <uni-easyinput
            v-model="detailRemark"
            placeholder="可选"
            :input-border="false"
            :styles="easyInputStyles"
          />
        </view>

        <view class="popup-actions">
          <button class="ghost-btn action-btn" @click="closeQuantityDialog">取消</button>
          <button class="primary-btn action-btn" @click="confirmQuantity">确定</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="datePopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel date-panel">
        <view class="date-head">
          <button class="date-action cancel" @click="closeDateSheet">取消</button>
          <text class="date-title">选择入库日期</text>
          <button class="date-action confirm" @click="confirmDateSheet">确定</button>
        </view>

        <picker-view
          class="date-wheel"
          :value="datePickerValue"
          :indicator-style="dateIndicatorStyle"
          @change="onDatePickerChange"
        >
          <picker-view-column>
            <view v-for="year in dateYearOptions" :key="year" class="date-wheel-item">{{ year }}年</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="month in dateMonthOptions" :key="month" class="date-wheel-item">{{ pad2(month) }}月</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="day in dateDayOptions" :key="day" class="date-wheel-item">{{ pad2(day) }}日</view>
          </picker-view-column>
        </picker-view>
      </view>
    </uni-popup>

  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../../constants/app'
import { materialIOApi } from '../../api/warehouse/materialIO'
import { purchaseOrderApi } from '../../api/purchase/order'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'
import { useMaterialInboundDraftStore, useUserStore } from '../../store'

const toast = useToast()
const userStore = useUserStore()
const paging = ref(null)
const inboundTypePopup = ref(null)
const inspectResultPopup = ref(null)
const warehousePopup = ref(null)
const supplierPopup = ref(null)
const purchaseOrderPopup = ref(null)
const deliveryPopup = ref(null)
const quantityPopup = ref(null)
const datePopup = ref(null)
const warehouseRows = ref([])
const partnerRows = ref([])
const purchaseOrderRows = ref([])
const deliveryRows = ref([])
const displayDetails = ref([])
const warehouseKeyword = ref('')
const supplierKeyword = ref('')
const purchaseOrderKeyword = ref('')
const deliveryKeyword = ref('')
const loadingDetails = ref(false)
const savingInbound = ref(false)
const editingInboundId = ref(null)
const selectedDetail = ref(null)
const quantityText = ref('')
const detailRemark = ref('')
const dateYearOptions = ref(buildYearOptions())
const dateMonthOptions = ref(Array.from({ length: 12 }, (_, index) => index + 1))
const datePickerValue = ref([0, 0, 0])
const dateIndicatorStyle = 'height: 88rpx;'
const { inboundDetails, replaceInboundDetails, clearInboundDetails } = useMaterialInboundDraftStore()
const inboundTypeOptions = [
  { text: '采购入库', value: 1 },
  { text: '退货入库', value: 2 },
  { text: '其他入库', value: 3 }
]
const inspectResultOptions = [
  { text: '待检', value: 0 },
  { text: '合格', value: 1 },
  { text: '不合格', value: 2 }
]

const inboundForm = reactive({
  inboundType: 1,
  warehouse: '',
  inboundDate: today(),
  inspectResult: 0,
  partnerId: null,
  partnerName: '',
  orderId: null,
  orderNo: '',
  deliveryId: null,
  deliveryNo: '',
  remark: '',
})
const routePreset = ref({
  partnerId: null,
  partnerName: '',
  orderId: null,
  orderNo: '',
  deliveryId: null,
  deliveryNo: '',
})

const easyInputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '16rpx',
  color: '#0f172a'
}

const userInfo = computed(() => userStore.userInfo.value || {})
const userPartnerId = computed(() => userInfo.value.partnerId ?? userInfo.value.partner_id ?? null)
const userPartnerName = computed(() => userInfo.value.partnerName ?? userInfo.value.partner_name ?? '')
const partnerLocked = computed(() => userPartnerId.value != null)
const partnerSelectDisabled = computed(() => partnerLocked.value || inboundDetails.value.some((item) => item.orderId != null))
const filteredWarehouseRows = computed(() => {
  const keyword = trim(warehouseKeyword.value).toLowerCase()
  if (!keyword) return warehouseRows.value
  return warehouseRows.value.filter((item) => {
    return [
      item.warehouseName,
      item.warehouseNo,
      item.warehouseType,
      item.location,
      item.remark
    ]
      .map((value) => trim(value).toLowerCase())
      .some((value) => value.includes(keyword))
  })
})
const filteredSupplierRows = computed(() => {
  const keyword = trim(supplierKeyword.value).toLowerCase()
  if (!keyword) return partnerRows.value
  return partnerRows.value.filter((item) => {
    return [
      item.partnerName,
      item.partnerCode,
      item.categoryName,
      item.regionName,
      item.contactName,
      item.contactPhone
    ]
      .map((value) => trim(value).toLowerCase())
      .some((value) => value.includes(keyword))
  })
})
const filteredPurchaseOrderRows = computed(() => {
  const keyword = trim(purchaseOrderKeyword.value).toLowerCase()
  const source = inboundForm.partnerId
    ? purchaseOrderRows.value.filter((item) => String(item.partnerId || '') === String(inboundForm.partnerId))
    : purchaseOrderRows.value
  if (!keyword) return source
  return source.filter((item) => {
    return [
      item.orderNo,
      item.moldNo,
      item.partnerName,
      item.projectNo,
      item.remark
    ]
      .map((value) => trim(value).toLowerCase())
      .some((value) => value.includes(keyword))
  })
})
const filteredDeliveryRows = computed(() => {
  const keyword = trim(deliveryKeyword.value).toLowerCase()
  if (!keyword) return deliveryRows.value
  return deliveryRows.value.filter((item) => {
    return [
      item.deliveryNo,
      item.purchaseOrderNo,
      item.orderNo,
      item.partnerName,
      item.remark
    ]
      .map((value) => trim(value).toLowerCase())
      .some((value) => value.includes(keyword))
  })
})
const selectedDateYear = computed(() => dateYearOptions.value[datePickerValue.value[0]] || new Date().getFullYear())
const selectedDateMonth = computed(() => dateMonthOptions.value[datePickerValue.value[1]] || 1)
const dateDayOptions = computed(() => {
  const days = daysInMonth(selectedDateYear.value, selectedDateMonth.value)
  return Array.from({ length: days }, (_, index) => index + 1)
})
const detailTipText = computed(() => {
  if (loadingDetails.value) return '正在按发货单加载明细'
  if (!inboundForm.deliveryId) return '请选择发货单后带出明细'
  return `共 ${inboundDetails.value.length} 条，点击明细可修改数量`
})

function trim(value) {
  return value == null ? '' : String(value).trim()
}

function has(value) {
  return trim(value).length > 0
}

function routeText(value) {
  if (Array.isArray(value)) return trim(value[0])
  return trim(value)
}

function routeId(value) {
  const text = routeText(value)
  return text ? text : null
}

function textOf(value, fallback = '-') {
  return has(value) ? trim(value) : fallback
}

function optionText(options, value, fallback = '-') {
  return options.find((item) => Number(item.value) === Number(value))?.text || fallback
}

function inboundTypeText(value) {
  return optionText(inboundTypeOptions, value, '请选择入库类型')
}

function inspectResultText(value) {
  return optionText(inspectResultOptions, value, '请选择检验结果')
}

function normalizePartner(item = {}) {
  return {
    id: item.id,
    partnerCode: item.partnerCode ?? item.partner_code ?? '',
    partnerName: item.partnerName ?? item.partner_name ?? '',
    partnerType: item.partnerType ?? item.partner_type,
    categoryName: item.categoryName ?? item.category_name ?? '',
    regionName: item.regionName ?? item.region_name ?? '',
    contactName: item.contactName ?? item.contact_name ?? '',
    contactPhone: item.contactPhone ?? item.contact_phone ?? '',
    status: item.status ?? ''
  }
}

function normalizeWarehouse(item = {}) {
  return {
    id: item.id,
    warehouseNo: item.warehouseNo ?? item.warehouse_no ?? '',
    warehouseName: item.warehouseName ?? item.warehouse_name ?? '',
    warehouseType: item.warehouseType ?? item.warehouse_type ?? '',
    location: item.location ?? '',
    status: item.status ?? '',
    remark: item.remark ?? ''
  }
}

function warehouseMetaText(item = {}) {
  return [
    item.warehouseNo,
    item.warehouseType ? `类型 ${item.warehouseType}` : '',
    item.location,
    item.status ? `状态 ${item.status}` : ''
  ].filter((value) => has(value)).join(' / ') || '仓库主数据'
}

function supplierMetaText(item = {}) {
  return [
    item.partnerCode,
    item.categoryName,
    item.regionName,
    item.contactName,
    item.contactPhone
  ].filter((value) => has(value)).join(' / ') || '供应商主数据'
}

function deliveryMetaText(item = {}) {
  const orderNo = item.purchaseOrderNo || item.orderNo
  return [
    orderNo ? `采购单 ${orderNo}` : '',
    has(item.partnerName) ? item.partnerName : '',
    `可入 ${numText(item.remainingQty, 3)}`
  ].filter(Boolean).join(' / ')
}

function normalizePurchaseOrder(item = {}) {
  return {
    id: item.id,
    orderNo: item.orderNo ?? item.order_no ?? item.purchaseOrderNo ?? item.purchase_order_no,
    partnerId: item.partnerId ?? item.partner_id ?? item.supplierId ?? item.supplier_id,
    partnerName: item.partnerName ?? item.partner_name ?? item.supplierName ?? item.supplier_name,
    moldNo: item.moldNo ?? item.mold_no,
    projectNo: item.projectNo ?? item.project_no,
    expectedDate: item.expectedDate ?? item.expected_date,
    status: item.status,
    totalQuantity: item.totalQuantity ?? item.total_quantity,
    totalAmount: item.totalAmount ?? item.total_amount,
    remark: item.remark,
  }
}

function purchaseOrderMetaText(item = {}) {
  return [
    has(item.partnerName) ? item.partnerName : '',
    has(item.moldNo) ? `模具 ${item.moldNo}` : '',
    has(item.expectedDate) ? `预计 ${String(item.expectedDate).slice(0, 10)}` : '',
  ].filter(Boolean).join(' / ') || '采购订单'
}

function statusLabel(value) {
  const status = Number(value)
  if (status === 1) return '待入库'
  if (status === 2) return '部分入库'
  if (status === 3) return '可入库'
  return '采购订单'
}

function getPurchaseOrdersByPartnerId(partnerId) {
  if (!partnerId) return []
  return purchaseOrderRows.value.filter((item) =>
    String(item.partnerId) === String(partnerId) && [1, 2, 3].includes(Number(item.status))
  )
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

function money(value, withCurrency = true) {
  const text = numText(value, 2)
  return withCurrency ? `CNY ${text}` : text
}

function detailIdentity(item) {
  return item?.supplierDeliveryDetailId != null
    ? `delivery-${item.supplierDeliveryDetailId}`
    : `order-${item?.orderDetailId}`
}

function today() {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

function pad2(value) {
  return String(value).padStart(2, '0')
}

function buildYearOptions() {
  const currentYear = new Date().getFullYear()
  return Array.from({ length: 16 }, (_, index) => currentYear - 8 + index)
}

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate()
}

function parseDateParts(value) {
  const text = trim(value) || today()
  const [yearText, monthText, dayText] = text.slice(0, 10).split('-')
  const fallback = new Date()
  const year = Number(yearText) || fallback.getFullYear()
  const month = Math.min(Math.max(Number(monthText) || fallback.getMonth() + 1, 1), 12)
  const day = Math.min(Math.max(Number(dayText) || fallback.getDate(), 1), daysInMonth(year, month))
  return { year, month, day }
}

function syncDatePickerValue(value) {
  const { year, month, day } = parseDateParts(value)
  if (!dateYearOptions.value.includes(year)) {
    dateYearOptions.value = Array.from({ length: 16 }, (_, index) => year - 8 + index)
  }
  datePickerValue.value = [
    Math.max(dateYearOptions.value.indexOf(year), 0),
    Math.max(dateMonthOptions.value.indexOf(month), 0),
    Math.max(day - 1, 0)
  ]
}

function selectedDateValue() {
  const year = selectedDateYear.value
  const month = selectedDateMonth.value
  const day = Math.min(datePickerValue.value[2] + 1, daysInMonth(year, month))
  return `${year}-${pad2(month)}-${pad2(day)}`
}

function openInboundTypePicker() {
  inboundTypePopup.value?.open?.()
}

function closeInboundTypePicker() {
  inboundTypePopup.value?.close?.()
}

function selectInboundType(item) {
  inboundForm.inboundType = Number(item?.value ?? 1)
  closeInboundTypePicker()
}

function openInspectResultPicker() {
  inspectResultPopup.value?.open?.()
}

function closeInspectResultPicker() {
  inspectResultPopup.value?.close?.()
}

function selectInspectResult(item) {
  inboundForm.inspectResult = Number(item?.value ?? 0)
  closeInspectResultPicker()
}

function lineInboundAmount(item) {
  return Math.max(numInput(item.quantityText) || 0, 0) * Math.max(numInput(item.unitPriceText) || 0, 0)
}

const inboundTotalQty = computed(() =>
  inboundDetails.value.reduce((sum, item) => sum + Math.max(numInput(item.quantityText) || 0, 0), 0)
)

const inboundTotalAmount = computed(() =>
  inboundDetails.value.reduce((sum, item) => sum + lineInboundAmount(item), 0)
)

function completeDetailsView(rows = inboundDetails.value) {
  const list = Array.isArray(rows) ? rows : []
  if (paging.value && typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(list, true)
    return
  }
  displayDetails.value = list
}

function reloadDetailsView() {
  nextTick(() => {
    if (paging.value && typeof paging.value.reload === 'function') {
      paging.value.reload()
      return
    }
    completeDetailsView()
  })
}

async function queryDetails() {
  if (inboundForm.deliveryId && !loadingDetails.value) {
    await loadSupplierDeliveryDetails(false)
    return
  }
  completeDetailsView()
}

function normalizeInboundDetails(details = []) {
  return (Array.isArray(details) ? details : [])
    .map((item, index) => {
      const remainingQuantity = num(item.remainingQuantity)
      const quantity = Math.min(Math.max(numInput(item.quantityText) ?? remainingQuantity, 0), remainingQuantity)
      const supplierDeliveryDetailId = item.supplierDeliveryDetailId ?? item.supplier_delivery_detail_id ?? item.id
      const supplierDeliveryId = item.supplierDeliveryId ?? item.supplier_delivery_id ?? item.deliveryId ?? item.delivery_id ?? inboundForm.deliveryId
      const deliveryNo = item.deliveryNo ?? item.delivery_no ?? inboundForm.deliveryNo
      return {
        key: item.key || `delivery-${supplierDeliveryDetailId || index}`,
        orderId: item.orderId ?? item.purchaseOrderId ?? item.purchase_order_id,
        orderNo: item.orderNo || item.purchaseOrderNo || item.purchase_order_no || '',
        orderDetailId: item.orderDetailId ?? item.purchaseOrderDetailId ?? item.purchase_order_detail_id,
        supplierDeliveryId,
        supplierDeliveryDetailId,
        deliveryNo,
        materialId: item.materialId ?? item.material_id,
        materialNo: item.materialNo || item.material_no || '',
        materialName: item.materialName || item.material_name || '',
        specification: item.specification || '',
        unit: item.unit || '',
        partnerId: item.partnerId ?? inboundForm.partnerId,
        supplierName: item.partnerName || item.supplierName || inboundForm.partnerName,
        orderQuantity: item.orderQuantity ?? item.deliveryQty ?? item.delivery_qty ?? 0,
        receivedQuantity: item.receivedQuantity ?? item.receivedQty ?? item.received_qty ?? 0,
        returnQuantity: item.returnQuantity ?? item.returnQty ?? item.return_qty ?? 0,
        remainingQuantity,
        moldNo: item.moldNo || '',
        partName: item.partName || item.partNo || '',
        quantityText: quantity > 0 ? numText(quantity, 3) : '',
        unitPriceText: numText(item.unitPrice ?? item.unitPriceText, 2),
        remark: item.remark ?? '',
      }
    })
    .filter((item) => item.supplierDeliveryDetailId != null && item.orderDetailId != null && (numInput(item.quantityText) || 0) > 0)
}

function normalizeEditInboundDetails(details = []) {
  return (Array.isArray(details) ? details : [])
    .map((item, index) => {
      const quantity = num(item.inboundQuantity ?? item.inbound_quantity ?? item.quantity)
      const supplierDeliveryDetailId = item.supplierDeliveryDetailId ?? item.supplier_delivery_detail_id
      const supplierDeliveryId = item.supplierDeliveryId ?? item.supplier_delivery_id ?? item.deliveryId ?? item.delivery_id ?? inboundForm.deliveryId
      return {
        key: item.key || `inbound-${item.id || supplierDeliveryDetailId || index}`,
        id: item.id,
        orderId: item.orderId ?? item.order_id,
        orderNo: item.orderNo || item.order_no || '',
        orderDetailId: item.orderDetailId ?? item.order_detail_id,
        supplierDeliveryId,
        supplierDeliveryDetailId,
        deliveryNo: item.deliveryNo ?? item.delivery_no ?? inboundForm.deliveryNo,
        materialId: item.materialId ?? item.material_id,
        materialNo: item.materialNo || item.material_no || item.partNo || item.part_no || '',
        materialName: item.materialName || item.material_name || item.partName || item.part_name || '',
        specification: item.specification || '',
        unit: item.unit || '',
        partnerId: item.partnerId ?? inboundForm.partnerId,
        supplierName: item.partnerName || item.supplierName || inboundForm.partnerName,
        orderQuantity: item.orderQuantity ?? item.order_quantity ?? quantity,
        receivedQuantity: item.receivedQuantity ?? item.received_quantity ?? 0,
        returnQuantity: item.returnQuantity ?? item.return_quantity ?? 0,
        remainingQuantity: Math.max(num(item.remainingQuantity ?? item.remaining_quantity ?? quantity), quantity),
        moldNo: item.moldNo || item.mold_no || '',
        partName: item.partName || item.part_name || item.partNo || item.part_no || '',
        quantityText: quantity > 0 ? numText(quantity, 3) : '',
        unitPriceText: numText(item.unitPrice ?? item.unit_price ?? 0, 2),
        remark: item.remark ?? '',
      }
    })
    .filter((item) => item.orderDetailId != null && (numInput(item.quantityText) || 0) > 0)
}

function normalizePurchaseOrderDetails(details = [], order = {}) {
  return (Array.isArray(details) ? details : [])
    .map((item, index) => {
      const orderDetailId = item.id ?? item.orderDetailId ?? item.order_detail_id
      const quantity = num(item.quantity ?? item.orderQuantity ?? item.order_quantity)
      const received = num(item.receivedQuantity ?? item.received_quantity ?? item.inboundQuantity ?? item.inbound_quantity)
      const remainingQuantity = Math.max(num(item.remainingQuantity ?? item.remaining_quantity ?? item.supplyRemainingQuantity ?? item.supply_remaining_quantity ?? (quantity - received)), 0)
      const inboundQuantity = Math.min(Math.max(remainingQuantity, 0), remainingQuantity)
      return {
        key: `order-${orderDetailId || index}`,
        orderId: item.orderId ?? item.order_id ?? order.id ?? inboundForm.orderId,
        orderNo: item.orderNo || item.order_no || order.orderNo || inboundForm.orderNo || '',
        orderDetailId,
        supplierDeliveryId: null,
        supplierDeliveryDetailId: null,
        deliveryNo: '',
        materialId: item.materialId ?? item.material_id,
        materialNo: item.materialNo || item.material_no || item.partNo || item.part_no || '',
        materialName: item.materialName || item.material_name || item.partName || item.part_name || '',
        specification: item.specification || '',
        unit: item.unit || '',
        partnerId: order.partnerId ?? inboundForm.partnerId,
        supplierName: order.partnerName || inboundForm.partnerName,
        orderQuantity: quantity,
        receivedQuantity: received,
        returnQuantity: item.returnQuantity ?? item.return_quantity ?? 0,
        remainingQuantity,
        moldNo: item.moldNo || item.mold_no || order.moldNo || '',
        partName: item.partName || item.part_name || item.partNo || item.part_no || '',
        quantityText: inboundQuantity > 0 ? numText(inboundQuantity, 3) : '',
        unitPriceText: numText(item.unitPrice ?? item.unit_price ?? 0, 2),
        remark: item.remark ?? '',
      }
    })
    .filter((item) => item.orderDetailId != null && (numInput(item.quantityText) || 0) > 0)
}

function applyBoundPartner() {
  if (!partnerLocked.value) return
  inboundForm.partnerId = userPartnerId.value
  inboundForm.partnerName = userPartnerName.value || partnerRows.value[0]?.partnerName || inboundForm.partnerName
}

function openDateSheet() {
  syncDatePickerValue(inboundForm.inboundDate)
  datePopup.value?.open?.()
}

function closeDateSheet() {
  datePopup.value?.close?.()
}

function onDatePickerChange(event) {
  const nextValue = event.detail?.value || [0, 0, 0]
  const year = dateYearOptions.value[nextValue[0]] || selectedDateYear.value
  const month = dateMonthOptions.value[nextValue[1]] || selectedDateMonth.value
  const maxDayIndex = daysInMonth(year, month) - 1
  datePickerValue.value = [
    nextValue[0] || 0,
    nextValue[1] || 0,
    Math.min(nextValue[2] || 0, maxDayIndex)
  ]
}

function confirmDateSheet() {
  inboundForm.inboundDate = selectedDateValue()
  closeDateSheet()
}

function openRecentInboundPage() {
  uni.navigateTo({ url: '/pages/material-inbound/recent' })
}

function openWarehousePicker() {
  if (!warehouseRows.value.length) {
    toast.showErrorToast('暂无可选仓库')
    return
  }
  warehouseKeyword.value = ''
  warehousePopup.value?.open?.()
}

function closeWarehousePicker() {
  warehousePopup.value?.close?.()
}

async function searchWarehouses() {
  await loadWarehouses(trim(warehouseKeyword.value), false)
}

function selectWarehouse(warehouse) {
  inboundForm.warehouse = warehouse?.warehouseName || ''
  closeWarehousePicker()
}

function openSupplierPicker() {
  if (partnerSelectDisabled.value) {
    toast.showToast(partnerLocked.value ? '当前账号已绑定供应商' : '采购订单入库时供应商由订单自动带出')
    return
  }
  if (!partnerRows.value.length) {
    toast.showErrorToast('暂无可选供应商')
    return
  }
  supplierKeyword.value = ''
  supplierPopup.value?.open?.()
}

function closeSupplierPicker() {
  supplierPopup.value?.close?.()
}

async function searchSuppliers() {
  await loadPartners(trim(supplierKeyword.value), false)
}

async function selectSupplier(partner) {
  inboundForm.partnerId = partner?.id ?? null
  inboundForm.partnerName = partner?.partnerName || ''
  inboundForm.orderId = null
  inboundForm.orderNo = ''
  inboundForm.deliveryId = null
  inboundForm.deliveryNo = ''
  deliveryRows.value = []
  clearInboundDetails()
  reloadDetailsView()
  closeSupplierPicker()
  await loadSupplierDeliveries(true)
  await loadSupplierOrderDetails(inboundForm.partnerId, true)
}

async function openPurchaseOrderPicker() {
  purchaseOrderKeyword.value = ''
  if (!purchaseOrderRows.value.length) {
    await loadPurchaseOrders(false)
  }
  if (!filteredPurchaseOrderRows.value.length) {
    toast.showToast(inboundForm.partnerId ? '该供应商暂无可入库采购订单' : '暂无可入库采购订单')
    return
  }
  purchaseOrderPopup.value?.open?.()
}

function closePurchaseOrderPicker() {
  purchaseOrderPopup.value?.close?.()
}

async function searchPurchaseOrders() {
  await loadPurchaseOrders(false, trim(purchaseOrderKeyword.value))
}

async function selectPurchaseOrder(order) {
  const partnerId = order?.partnerId ?? null
  const existingPartnerIds = [...new Set(inboundDetails.value.map((item) => item.partnerId).filter((value) => value != null).map(String))]
  if (existingPartnerIds.length && partnerId != null && existingPartnerIds[0] !== String(partnerId)) {
    toast.showToast('同一入库单只能追加同一供应商的明细')
    return
  }
  inboundForm.orderId = order?.id ?? null
  inboundForm.orderNo = order?.orderNo || ''
  inboundForm.partnerId = partnerId ?? inboundForm.partnerId
  inboundForm.partnerName = order?.partnerName || inboundForm.partnerName
  inboundForm.deliveryId = null
  inboundForm.deliveryNo = ''
  closePurchaseOrderPicker()
  if (inboundForm.partnerId) {
    await loadSupplierDeliveries(false)
  }
  await loadPurchaseOrderDetails(order?.id, true)
}

async function openDeliveryPicker() {
  if (!inboundForm.partnerId) {
    toast.showToast('请先选择供应商')
    return
  }
  if (!deliveryRows.value.length) {
    await loadSupplierDeliveries(false)
  }
  if (!deliveryRows.value.length) {
    toast.showToast('该供应商暂无待入库发货单')
    return
  }
  deliveryKeyword.value = ''
  deliveryPopup.value?.open?.()
}

function closeDeliveryPicker() {
  deliveryPopup.value?.close?.()
}

async function searchDeliveries() {
  await loadSupplierDeliveries(false, trim(deliveryKeyword.value))
}

async function selectDelivery(delivery) {
  inboundForm.deliveryId = delivery?.id ?? null
  inboundForm.deliveryNo = delivery?.deliveryNo || ''
  inboundForm.orderId = null
  inboundForm.orderNo = ''
  clearInboundDetails()
  closeDeliveryPicker()
  await loadSupplierDeliveryDetails(true)
}

function applyRoutePreset(options = {}) {
  const preset = {
    partnerId: routeId(options.partnerId || options.supplierId || options.supplier_id),
    partnerName: routeText(options.partnerName || options.supplierName || options.supplier_name),
    orderId: routeId(options.orderId || options.purchaseOrderId || options.purchase_order_id),
    orderNo: routeText(options.orderNo || options.purchaseOrderNo || options.purchase_order_no),
    deliveryId: routeId(options.deliveryId || options.supplierDeliveryId || options.businessId || options.id),
    deliveryNo: routeText(options.deliveryNo || options.delivery_no || options.businessNo || options.no),
  }
  routePreset.value = preset
  if (preset.partnerId) inboundForm.partnerId = preset.partnerId
  if (preset.partnerName) inboundForm.partnerName = preset.partnerName
  if (preset.orderId) inboundForm.orderId = preset.orderId
  if (preset.orderNo) inboundForm.orderNo = preset.orderNo
  if (preset.deliveryId) inboundForm.deliveryId = preset.deliveryId
  if (preset.deliveryNo) inboundForm.deliveryNo = preset.deliveryNo
}

async function loadWarehouses(keyword = '', showTips = true) {
  const res = await materialIOApi.listSystemWarehouses(keyword, 1000)
  if (res.code !== API_CODE_SUCCESS) {
    if (showTips) toast.showErrorToast(res.message || '加载仓库失败')
    return
  }

  warehouseRows.value = (Array.isArray(res.data) ? res.data : []).map((item) => normalizeWarehouse(item))
  if (!has(inboundForm.warehouse)) {
    const defaultWarehouse = warehouseRows.value.find((item) => item.warehouseName === '物料库')
    inboundForm.warehouse = defaultWarehouse?.warehouseName || warehouseRows.value[0]?.warehouseName || '物料库'
  }
}

async function loadPartners(keyword = '', showTips = true) {
  const res = await materialIOApi.listProcureSuppliers(keyword, 1000)
  if (res.code !== API_CODE_SUCCESS) {
    if (showTips) toast.showErrorToast(res.message || '加载供应商失败')
    return
  }

  partnerRows.value = (Array.isArray(res.data) ? res.data : []).map((item) => normalizePartner(item))
  applyBoundPartner()
  if (!partnerLocked.value && !inboundForm.partnerId && partnerRows.value.length === 1) {
    inboundForm.partnerId = partnerRows.value[0].id
    inboundForm.partnerName = partnerRows.value[0].partnerName || ''
  }
}

async function loadPurchaseOrders(showTips = false, keyword = '') {
  const res = await purchaseOrderApi.list({
    pageNum: 1,
    pageSize: 1000,
    orderNo: trim(keyword) || undefined,
  })
  if (res.code !== API_CODE_SUCCESS) {
    if (showTips) toast.showErrorToast(res.message || '加载采购订单失败')
    return
  }

  const rows = Array.isArray(res.rows) ? res.rows : (Array.isArray(res.data) ? res.data : [])
  purchaseOrderRows.value = rows
    .map((item) => normalizePurchaseOrder(item))
    .filter((item) => [1, 2, 3].includes(Number(item.status)))
}

async function loadSupplierDeliveries(showTips = false, keyword = '') {
  if (!inboundForm.partnerId) {
    if (showTips) toast.showToast('请先选择供应商')
    return
  }

  const res = await materialIOApi.listSupplierDeliveries({
    query: keyword,
    partnerId: inboundForm.partnerId,
    limit: 200,
  })
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载发货单失败')
    return
  }

  deliveryRows.value = Array.isArray(res.data) ? res.data : []
  const keepRouteDelivery = routePreset.value.deliveryId && String(routePreset.value.deliveryId) === String(inboundForm.deliveryId)
  if (inboundForm.deliveryId && !deliveryRows.value.some((item) => String(item.id) === String(inboundForm.deliveryId)) && !keepRouteDelivery) {
    inboundForm.deliveryId = null
    inboundForm.deliveryNo = ''
    clearInboundDetails()
    reloadDetailsView()
  }
  if (showTips) {
    if (deliveryRows.value.length) {
      toast.showSuccessToast(`已加载 ${deliveryRows.value.length} 张待入库发货单`)
    } else {
      toast.showToast('该供应商暂无待入库发货单')
    }
  }
}

async function loadSupplierDeliveryDetails(showTips = false) {
  if (!inboundForm.deliveryId) {
    if (showTips) toast.showToast('请先选择发货单')
    return
  }

  loadingDetails.value = true
  try {
    const res = await materialIOApi.getSupplierDeliveryDetail(inboundForm.deliveryId)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载发货明细失败')
      return
    }

    const delivery = res.data || {}
    inboundForm.deliveryNo = delivery.deliveryNo || inboundForm.deliveryNo
    inboundForm.partnerId = delivery.partnerId ?? delivery.partner_id ?? delivery.supplierId ?? delivery.supplier_id ?? inboundForm.partnerId
    if (!inboundForm.partnerName) {
      inboundForm.partnerName = delivery.partnerName || delivery.supplierName || ''
    }
    const rows = normalizeInboundDetails(delivery.detailList || delivery.detail_list || [])
    replaceInboundDetails(rows)
    completeDetailsView(rows)
    if (showTips) {
      if (rows.length) {
        toast.showSuccessToast(`已带出 ${rows.length} 条发货明细`)
      } else {
        toast.showToast('该发货单暂无剩余可入库明细')
      }
    }
  } finally {
    loadingDetails.value = false
    completeDetailsView()
  }
}

async function loadPurchaseOrderDetails(orderId, showTips = false) {
  if (!orderId) {
    if (showTips) toast.showToast('请先选择采购订单')
    return
  }

  loadingDetails.value = true
  try {
    const order = purchaseOrderRows.value.find((item) => String(item.id) === String(orderId)) || {
      id: orderId,
      orderNo: inboundForm.orderNo,
      partnerId: inboundForm.partnerId,
      partnerName: inboundForm.partnerName,
    }
    const res = await materialIOApi.listPurchaseInboundDetails({
      query: order.orderNo || inboundForm.orderNo || '',
      partnerId: order.partnerId ?? inboundForm.partnerId,
      limit: 200,
    })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载采购订单明细失败')
      return
    }

    const sourceRows = (Array.isArray(res.data) ? res.data : []).filter((item) => String(item.orderId) === String(orderId))
    const existed = new Set(inboundDetails.value.map((item) => detailIdentity(item)))
    const rows = normalizePurchaseOrderDetails(sourceRows, order).filter((item) => !existed.has(detailIdentity(item)))
    const nextRows = [...inboundDetails.value, ...rows]
    replaceInboundDetails(nextRows)
    completeDetailsView(nextRows)
    if (showTips) {
      if (rows.length) {
        toast.showSuccessToast(`已带出 ${rows.length} 条采购订单明细`)
      } else {
        toast.showToast('该采购订单暂无可追加入库明细')
      }
    }
  } finally {
    loadingDetails.value = false
    completeDetailsView()
  }
}

async function loadSupplierOrderDetails(partnerId, showTips = false) {
  if (!partnerId) {
    inboundForm.orderId = null
    inboundForm.orderNo = ''
    clearInboundDetails()
    completeDetailsView([])
    return
  }
  if (!purchaseOrderRows.value.length) {
    await loadPurchaseOrders(false)
  }

  const supplierOrders = getPurchaseOrdersByPartnerId(partnerId)
  if (!supplierOrders.length) {
    inboundForm.orderId = null
    inboundForm.orderNo = ''
    clearInboundDetails()
    completeDetailsView([])
    if (showTips) toast.showToast('该供应商暂无可入库采购订单')
    return
  }

  loadingDetails.value = true
  try {
    const res = await materialIOApi.listPurchaseInboundDetails({
      partnerId,
      limit: 500,
    })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载供应商采购订单明细失败')
      return
    }

    const orderMap = new Map(supplierOrders.map((item) => [String(item.id), item]))
    const sourceRows = (Array.isArray(res.data) ? res.data : []).filter((item) => orderMap.has(String(item.orderId)))
    const rows = sourceRows
      .map((item) => normalizePurchaseOrderDetails([item], orderMap.get(String(item.orderId)))[0])
      .filter(Boolean)
    const orderIdsWithDetails = [...new Set(rows.map((item) => String(item.orderId)).filter(Boolean))]
    const matchedOrder = orderIdsWithDetails.length === 1 ? orderMap.get(orderIdsWithDetails[0]) : null
    inboundForm.orderId = matchedOrder?.id ?? null
    inboundForm.orderNo = matchedOrder?.orderNo || ''
    replaceInboundDetails(rows)
    completeDetailsView(rows)

    if (showTips) {
      if (rows.length) {
        toast.showSuccessToast(`已带出 ${orderIdsWithDetails.length} 张采购订单，${rows.length} 条可入库明细`)
      } else {
        toast.showToast('该供应商采购订单暂无剩余可入库明细')
      }
    }
  } finally {
    loadingDetails.value = false
    completeDetailsView()
  }
}

async function loadEditInbound(inboundId) {
  if (!inboundId) return false
  const res = await materialIOApi.getInboundConfirmation(inboundId)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载入库确认详情失败')
    return false
  }
  const data = res.data || {}
  editingInboundId.value = data.id ?? inboundId
  inboundForm.inboundType = Number(data.inboundType ?? data.inbound_type ?? 1)
  inboundForm.warehouse = data.warehouse ?? data.warehouseName ?? data.warehouse_name ?? inboundForm.warehouse
  inboundForm.inboundDate = String(data.inboundDate ?? data.inbound_date ?? today()).slice(0, 10)
  inboundForm.inspectResult = Number(data.inspectResult ?? data.inspect_result ?? 0)
  inboundForm.partnerId = data.partnerId ?? data.partner_id ?? data.supplierId ?? data.supplier_id ?? null
  inboundForm.partnerName = data.partnerName ?? data.partner_name ?? data.supplierName ?? data.supplier_name ?? ''
  inboundForm.orderId = data.orderId ?? data.order_id ?? data.purchaseOrderId ?? data.purchase_order_id ?? null
  inboundForm.orderNo = data.orderNo ?? data.order_no ?? data.purchaseOrderNo ?? data.purchase_order_no ?? ''
  inboundForm.deliveryId = data.deliveryId ?? data.delivery_id ?? null
  inboundForm.deliveryNo = data.deliveryNo ?? data.delivery_no ?? ''
  inboundForm.remark = data.remark ?? ''
  const details = normalizeEditInboundDetails(data.detailList ?? data.detail_list ?? [])
  replaceInboundDetails(details)
  completeDetailsView(details)
  if (inboundForm.partnerId) await loadSupplierDeliveries(false)
  return true
}

function openQuantityDialog(item) {
  selectedDetail.value = item
  quantityText.value = item.quantityText || ''
  detailRemark.value = item.remark || ''
  quantityPopup.value?.open?.()
}

function closeQuantityDialog() {
  quantityPopup.value?.close?.()
}

function onQuantityPopupChange(event) {
  if (event.show) return
  selectedDetail.value = null
  quantityText.value = ''
  detailRemark.value = ''
}

function confirmQuantity() {
  const detail = selectedDetail.value
  if (!detail) return

  const quantity = numInput(quantityText.value)
  if (quantity == null || quantity < 0) {
    toast.showToast('请输入正确的入库数量')
    return
  }
  if (quantity > num(detail.remainingQuantity)) {
    toast.showToast('入库数量不能超过剩余可入库数量')
    return
  }

  if (quantity === 0) {
    replaceInboundDetails(inboundDetails.value.filter((item) => detailIdentity(item) !== detailIdentity(detail)))
  } else {
    replaceInboundDetails(
      inboundDetails.value.map((item) =>
        detailIdentity(item) === detailIdentity(detail)
          ? { ...item, quantityText: numText(quantity, 3), remark: trim(detailRemark.value) }
          : item
      )
    )
  }
  reloadDetailsView()
  closeQuantityDialog()
}

function resetInbound() {
  editingInboundId.value = null
  inboundForm.inboundType = 1
  inboundForm.warehouse = warehouseRows.value[0]?.warehouseName || ''
  inboundForm.inboundDate = today()
  inboundForm.inspectResult = 0
  inboundForm.remark = ''
  inboundForm.orderId = null
  inboundForm.orderNo = ''
  inboundForm.deliveryId = null
  inboundForm.deliveryNo = ''
  if (!partnerLocked.value) {
    inboundForm.partnerId = null
    inboundForm.partnerName = ''
    deliveryRows.value = []
  } else {
    applyBoundPartner()
  }
  clearInboundDetails()
  reloadDetailsView()
}

function validInbound() {
  if (![1, 2, 3].includes(Number(inboundForm.inboundType))) {
    toast.showToast('请选择入库类型')
    return false
  }
  if (!inboundForm.partnerId) {
    toast.showToast('请选择供应商')
    return false
  }
  const hasSource = inboundForm.deliveryId || inboundForm.orderId || inboundDetails.value.some((item) => item.supplierDeliveryDetailId != null || item.orderId != null)
  if (!hasSource) {
    toast.showToast('请选择采购订单或发货单')
    return false
  }
  if (!has(inboundForm.warehouse)) {
    toast.showToast('请选择入库仓库')
    return false
  }
  if (![0, 1, 2].includes(Number(inboundForm.inspectResult))) {
    toast.showToast('请选择检验结果')
    return false
  }
  if (!inboundDetails.value.length) {
    toast.showToast('请先选择入库明细')
    return false
  }

  const invalid = inboundDetails.value.find((item) => {
    const quantity = numInput(item.quantityText)
    const hasDetailSource = item.supplierDeliveryDetailId != null || item.orderId != null
    return !hasDetailSource || item.orderDetailId == null || quantity == null || quantity <= 0 || quantity > num(item.remainingQuantity)
  })

  if (invalid) {
    toast.showToast(`请检查 ${textOf(invalid.materialName)} 的入库数量`)
    return false
  }

  return true
}

async function submitInbound() {
  if (!validInbound()) return

  savingInbound.value = true
  try {
    const payload = {
      id: editingInboundId.value,
      inboundType: inboundForm.inboundType,
      warehouse: inboundForm.warehouse,
      inboundDate: inboundForm.inboundDate,
      inspectResult: inboundForm.inspectResult,
      partnerId: inboundForm.partnerId,
      partnerName: trim(inboundForm.partnerName) || null,
      orderId: inboundForm.orderId || inboundDetails.value.find((item) => item.orderId)?.orderId || null,
      orderNo: trim(inboundForm.orderNo) || inboundDetails.value.find((item) => item.orderNo)?.orderNo || null,
      deliveryId: inboundForm.deliveryId || null,
      deliveryNo: trim(inboundForm.deliveryNo) || null,
      remark: trim(inboundForm.remark) || null,
      detailList: inboundDetails.value.map((item) => ({
        id: item.id,
        orderId: item.orderId,
        orderNo: item.orderNo || null,
        orderDetailId: item.orderDetailId,
        supplierDeliveryId: item.supplierDeliveryId,
        supplierDeliveryDetailId: item.supplierDeliveryDetailId,
        materialId: item.materialId,
        inboundQuantity: Number((numInput(item.quantityText) || 0).toFixed(3)),
        unitPrice: Number((numInput(item.unitPriceText) || 0).toFixed(2)),
        remark: trim(item.remark) || null,
      })),
    }
    const res = editingInboundId.value
      ? await materialIOApi.updateInbound(payload)
      : await materialIOApi.saveInbound(payload)

    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '入库单提交失败')
      return
    }

    toast.showSuccessToast('入库申请已提交')
    resetInbound()
    if (inboundForm.partnerId) {
      await loadSupplierDeliveries(false)
    }
    await loadPurchaseOrders(false)
  } finally {
    savingInbound.value = false
  }
}

async function initPage(options = {}) {
  const passed = await authGuard(['material:inbound:add', 'material:inbound:list', 'supplier:purchaseOrder:list', 'supplier:inbound:list', 'system:warehouse:list'])
  if (!passed) return
  applyRoutePreset(options)
  await userStore.getProfile()
  await Promise.all([loadWarehouses(), loadPartners(), loadPurchaseOrders(false)])
  const inboundId = routeId(options.inboundId || options.id)
  if (routeText(options.mode) === 'edit' && inboundId) {
    await loadEditInbound(inboundId)
    reloadDetailsView()
    return
  }
  if (routePreset.value.deliveryId) {
    await loadSupplierDeliveryDetails(false)
    if (inboundForm.partnerId) {
      await loadSupplierDeliveries(false)
    }
  } else if (routePreset.value.orderId) {
    await loadPurchaseOrderDetails(routePreset.value.orderId, false)
  } else if (inboundForm.partnerId) {
    await loadSupplierDeliveries(false)
    if (routePreset.value.deliveryNo) {
      const matchedDelivery = deliveryRows.value.find((item) => trim(item.deliveryNo) === routePreset.value.deliveryNo)
      if (matchedDelivery) {
        await selectDelivery(matchedDelivery)
      } else {
        await loadSupplierOrderDetails(inboundForm.partnerId, false)
      }
    } else {
      await loadSupplierOrderDetails(inboundForm.partnerId, false)
    }
  }
  reloadDetailsView()
}

onLoad((options = {}) => {
  initPage(options)
})
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top));
  background: #f4f7fb;
}
.page-paging {
  height: 100%;
}
.top-panel {
  padding: 20rpx 24rpx 10rpx;
}
.summary-card,
.form-card,
.detail-card,
.state-card {
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 20rpx;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}
.summary-card,
.form-card {
  padding: 24rpx;
}
.summary-head,
.card-head,
.head-actions,
.detail-head,
.detail-footer,
.popup-head,
.popup-actions,
.field-row {
  display: flex;
}
.summary-head,
.card-head,
.detail-head,
.popup-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}
.summary-title {
  display: block;
  font-size: 34rpx;
  line-height: 1.3;
  font-weight: 800;
  color: #0f172a;
}
.summary-desc,
.list-tip,
.detail-subtitle,
.state-desc,
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 22rpx;
}
.summary-item,
.metric-item,
.info-item {
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
}
.summary-item {
  min-height: 96rpx;
  padding: 14rpx 8rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.summary-value,
.metric-value {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 30rpx;
  line-height: 1.15;
  font-weight: 800;
  color: #0f172a;
}
.summary-label,
.metric-label {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
  color: #64748b;
}
.form-card {
  margin-top: 16rpx;
}
.card-title,
.detail-title,
.popup-title,
.state-title {
  display: block;
  font-size: 30rpx;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.35;
}
.head-actions {
  align-items: center;
  gap: 10rpx;
}
.icon-text-btn,
.popup-close,
.ghost-btn,
.primary-btn,
.submit-btn {
  margin: 0;
  padding: 0;
  border: 0;
}
.icon-text-btn {
  min-width: 100rpx;
  height: 60rpx;
  padding: 0 16rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #dbe5f1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  color: #64748b;
  font-size: 23rpx;
  font-weight: 700;
}
.field-block {
  margin-top: 22rpx;
}
.field-row {
  gap: 12rpx;
}
.field-row .field-block {
  flex: 1;
  min-width: 0;
}
.label {
  display: block;
  margin-bottom: 10rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: #334155;
}
.required::before {
  content: '* ';
  color: #ef4444;
}
.picker-box {
  min-height: 78rpx;
  padding: 0 18rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #dbe5f1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.picker-box.disabled {
  opacity: 0.7;
}
.picker-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 25rpx;
  color: #0f172a;
}
.remark-input :deep(.uni-easyinput__content) {
  min-height: 126rpx;
  box-sizing: border-box;
}
.remark-input :deep(.uni-easyinput__content-textarea) {
  min-height: 126rpx;
  padding: 10rpx 18rpx !important;
  box-sizing: border-box;
  font-size: 25rpx;
  line-height: 1.5;
}
.list-head {
  margin-top: 18rpx;
  padding: 0 2rpx;
}
.state-card {
  margin: 16rpx 24rpx 0;
  min-height: 210rpx;
  padding: 26rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 14rpx;
}
.detail-list {
  padding: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.detail-card {
  padding: 22rpx;
}
.detail-main,
.popup-main {
  flex: 1;
  min-width: 0;
}
.detail-title {
  font-size: 29rpx;
  word-break: break-all;
}
.metric-grid {
  margin-top: 18rpx;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10rpx;
}
.metric-item {
  min-height: 92rpx;
  padding: 12rpx 6rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.metric-item.warning {
  background: #fff7ed;
  border-color: #fed7aa;
}
.metric-item.primary {
  background: #eff6ff;
  border-color: #bfdbfe;
}
.metric-value {
  font-size: 27rpx;
}
.info-grid {
  margin-top: 12rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.info-item {
  min-height: 82rpx;
  padding: 12rpx 14rpx;
}
.info-label {
  display: block;
  font-size: 22rpx;
  color: #64748b;
}
.info-value {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.4;
  color: #0f172a;
  word-break: break-all;
}
.detail-footer {
  align-items: center;
  justify-content: space-between;
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 2rpx solid #edf2f7;
}
.detail-entry {
  font-size: 23rpx;
  color: #2f7df6;
  font-weight: 700;
}
.bottom-space {
  height: 146rpx;
}
.submit-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  background: rgba(255, 255, 255, 0.96);
  border-top: 2rpx solid #dbe5f1;
  display: flex;
  align-items: center;
  gap: 18rpx;
}
.submit-summary {
  flex: 1;
  min-width: 0;
}
.submit-total {
  display: block;
  font-size: 32rpx;
  line-height: 1.2;
  font-weight: 800;
  color: #0f172a;
}
.submit-label {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: #64748b;
}
.submit-btn {
  width: 240rpx;
  height: 82rpx;
  border-radius: 18rpx;
  background: #2f7df6;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}
.submit-btn[disabled] {
  opacity: 0.55;
}
.popup-panel {
  padding: 28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  border-radius: 28rpx 28rpx 0 0;
}
.option-panel {
  max-height: 70vh;
}
.option-list {
  margin-top: 22rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.option-card {
  min-height: 86rpx;
  padding: 0 20rpx;
  border-radius: 18rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.option-card.active {
  background: #eff6ff;
  border-color: #93c5fd;
}
.option-name {
  flex: 1;
  min-width: 0;
  font-size: 28rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
}
.date-panel {
  padding: 0 0 calc(18rpx + env(safe-area-inset-bottom));
  overflow: hidden;
}
.date-head {
  height: 96rpx;
  padding: 0 24rpx;
  border-bottom: 2rpx solid #eef2f7;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.date-title {
  font-size: 30rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
}
.date-action {
  min-width: 108rpx;
  height: 64rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 0;
  border-radius: 16rpx;
  background: transparent;
  font-size: 26rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}
.date-action.cancel {
  color: #64748b;
}
.date-action.confirm {
  color: #2f7df6;
}
.date-wheel {
  position: relative;
  width: 100%;
  height: 520rpx;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.96) 0%,
    rgba(255, 255, 255, 0.76) 18%,
    rgba(255, 255, 255, 0) 36%,
    rgba(255, 255, 255, 0) 64%,
    rgba(255, 255, 255, 0.76) 82%,
    rgba(255, 255, 255, 0.96) 100%
  );
}
.date-wheel :deep(.uni-picker-view-indicator) {
  border-top: 2rpx solid #edf2f7;
  border-bottom: 2rpx solid #edf2f7;
}
.date-wheel-item {
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  font-weight: 700;
  color: #334155;
}
.warehouse-panel,
.supplier-panel,
.delivery-panel {
  max-height: 84vh;
}
.supplier-search {
  margin-top: 22rpx;
  padding: 0 !important;
}
.supplier-search :deep(.uni-searchbar) {
  padding: 0 !important;
}
.supplier-search :deep(.uni-searchbar__box) {
  height: 74rpx;
  border: 2rpx solid #dbe5f1;
  box-sizing: border-box;
}
.supplier-list {
  margin-top: 18rpx;
  max-height: 680rpx;
}
.supplier-card {
  min-height: 100rpx;
  padding: 18rpx;
  border-radius: 18rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.supplier-card + .supplier-card {
  margin-top: 12rpx;
}
.supplier-card.active {
  background: #eff6ff;
  border-color: #93c5fd;
}
.supplier-main {
  flex: 1;
  min-width: 0;
}
.supplier-name {
  display: block;
  font-size: 28rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.supplier-meta {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.4;
  color: #64748b;
  word-break: break-all;
}
.supplier-empty {
  min-height: 180rpx;
  border-radius: 18rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  font-size: 25rpx;
  color: #64748b;
}
.warehouse-card {
  min-height: 100rpx;
  padding: 18rpx;
  border-radius: 18rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.warehouse-card + .warehouse-card {
  margin-top: 12rpx;
}
.warehouse-card.active {
  background: #eff6ff;
  border-color: #93c5fd;
}
.warehouse-main {
  flex: 1;
  min-width: 0;
}
.warehouse-name {
  display: block;
  font-size: 28rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.warehouse-meta {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.4;
  color: #64748b;
  word-break: break-all;
}
.delivery-card {
  min-height: 112rpx;
  padding: 18rpx;
  border-radius: 18rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.delivery-card + .delivery-card {
  margin-top: 12rpx;
}
.delivery-card.active {
  background: #eff6ff;
  border-color: #93c5fd;
}
.delivery-main {
  flex: 1;
  min-width: 0;
}
.delivery-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14rpx;
}
.delivery-no {
  flex: 1;
  min-width: 0;
  display: block;
  font-size: 28rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.delivery-meta {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.4;
  color: #64748b;
  word-break: break-all;
}
.popup-close {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}
.popup-actions {
  gap: 16rpx;
  margin-top: 28rpx;
}
.ghost-btn,
.primary-btn {
  min-height: 78rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 27rpx;
  font-weight: 800;
}
.ghost-btn {
  background: #f8fafc;
  color: #475569;
  border: 2rpx solid #dbe5f1;
}
.primary-btn {
  background: #2f7df6;
  color: #ffffff;
}
.action-btn {
  flex: 1;
}
button::after {
  border: none;
}


/* #ifdef APP-PLUS */
.summary-head,
.card-head,
.detail-head,
.popup-head {
  gap: 0;
}

.summary-head > * + *,
.card-head > * + *,
.detail-head > * + *,
.popup-head > * + * {
  margin-left: 18rpx;
}

.summary-grid {
  gap: 0;
}

.summary-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 10rpx;
}

.summary-grid > *:nth-child(n + 4) {
  margin-top: 10rpx;
}

.head-actions {
  gap: 0;
}

.head-actions > * + * {
  margin-left: 10rpx;
}

.icon-text-btn {
  gap: 0;
}

.icon-text-btn > * + * {
  margin-left: 6rpx;
}

.field-row {
  gap: 0;
}

.field-row > * + * {
  margin-left: 12rpx;
}

.picker-box {
  gap: 0;
}

.picker-box > * + * {
  margin-left: 12rpx;
}

.state-card {
  gap: 0;
}

.state-card > * + * {
  margin-top: 14rpx;
}

.detail-list {
  gap: 0;
}

.detail-list > * + * {
  margin-top: 16rpx;
}

.metric-grid {
  gap: 0;
}

.metric-grid > *:not(:nth-child(4n + 1)) {
  margin-left: 10rpx;
}

.metric-grid > *:nth-child(n + 5) {
  margin-top: 10rpx;
}

.info-grid {
  gap: 0;
}

.info-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 10rpx;
}

.info-grid > *:nth-child(n + 3) {
  margin-top: 10rpx;
}

.submit-bar {
  gap: 0;
}

.submit-bar > * + * {
  margin-left: 18rpx;
}

.option-list {
  gap: 0;
}

.option-list > * + * {
  margin-top: 12rpx;
}

.option-card {
  gap: 0;
}

.option-card > * + * {
  margin-left: 16rpx;
}

.supplier-card {
  gap: 0;
}

.supplier-card > * + * {
  margin-left: 16rpx;
}

.supplier-empty {
  gap: 0;
}

.supplier-empty > * + * {
  margin-top: 12rpx;
}

.warehouse-card {
  gap: 0;
}

.warehouse-card > * + * {
  margin-left: 16rpx;
}

.delivery-card {
  gap: 0;
}

.delivery-card > * + * {
  margin-left: 16rpx;
}

.delivery-head {
  gap: 0;
}

.delivery-head > * + * {
  margin-left: 14rpx;
}

.popup-actions {
  gap: 0;
}

.popup-actions > * + * {
  margin-left: 16rpx;
}
/* #endif */
</style>
