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
                <text class="summary-title">{{ pageTitle }}</text>
                <text class="summary-desc">{{ pageDescription }}</text>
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

            <view v-if="!isProcessorMode && !isPurchaseOrderMode" class="field-block">
              <text class="label required">入库类型</text>
              <view class="picker-box" @click="openInboundTypePicker">
                <text class="picker-text">{{ inboundTypeText(inboundForm.inboundType) }}</text>
                <uni-icons type="right" size="16" color="#94a3b8" />
              </view>
            </view>

            <template v-if="isProcessorMode">
              <view class="field-block">
                <text class="label required">{{ partnerLabel }}</text>
                <view :class="partnerLocked ? 'picker-box disabled' : 'picker-box'" @click="openSupplierPicker">
                  <text class="picker-text">{{ textOf(inboundForm.partnerName, `请选择${partnerLabel}`) }}</text>
                  <uni-icons type="right" size="16" color="#94a3b8" />
                </view>
              </view>

              <view class="field-block">
                <text class="label required">{{ deliveryLabel }}</text>
                <view class="picker-box" @click="openDeliveryPicker">
                  <text class="picker-text">{{ textOf(inboundForm.deliveryNo, `请选择${deliveryLabel}`) }}</text>
                  <uni-icons type="right" size="16" color="#94a3b8" />
                </view>
              </view>
            </template>

            <template v-else-if="isPurchaseOrderMode">
              <view class="field-block">
                <text class="label required">采购订单</text>
                <view class="picker-box" @click="openDeliveryPicker">
                  <text class="picker-text">{{ textOf(inboundForm.orderNo, '请选择采购订单') }}</text>
                  <uni-icons type="right" size="16" color="#94a3b8" />
                </view>
              </view>

              <view class="field-block">
                <text class="label">供应商</text>
                <view class="picker-box disabled">
                  <text class="picker-text">{{ textOf(inboundForm.partnerName, '选择订单后自动带出') }}</text>
                </view>
              </view>
            </template>

            <template v-else>
              <view class="field-block">
                <text class="label required">{{ partnerLabel }}</text>
                <view :class="partnerLocked ? 'picker-box disabled' : 'picker-box'" @click="openSupplierPicker">
                  <text class="picker-text">{{ textOf(inboundForm.partnerName, `请选择${partnerLabel}`) }}</text>
                  <uni-icons type="right" size="16" color="#94a3b8" />
                </view>
              </view>

              <view class="field-block">
                <text class="label required">{{ deliveryLabel }}</text>
                <view :class="!inboundForm.partnerId ? 'picker-box disabled' : 'picker-box'" @click="openDeliveryPicker">
                  <text class="picker-text">{{ textOf(inboundForm.deliveryNo, inboundForm.partnerId ? `请选择${deliveryLabel}` : `请先选择${partnerLabel}`) }}</text>
                  <uni-icons type="right" size="16" color="#94a3b8" />
                </view>
              </view>
            </template>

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

            <view v-if="!isProcessorMode" class="field-block">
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
        <text class="state-title">正在加载入库明细...</text>
      </view>

      <view v-else-if="!displayDetails.length" class="state-card empty">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="state-title">暂无可入库明细</text>
        <text class="state-desc">{{ emptyDetailHint }}</text>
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
            <uni-tag :text="detailSourceTagText" type="success" size="small" :circle="true" />
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-value">{{ numText(item.orderQuantity, 3) }}</text>
              <text class="metric-label">{{ sourceQuantityLabel }}</text>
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

          <view v-if="isSupplierMode" class="weight-grid">
            <view class="weight-item">
              <text class="info-label">总重量(KG)</text>
              <text class="weight-value">{{ optionalNumText(item.weight, 3) }}</text>
            </view>
            <view class="weight-item">
              <text class="info-label">入库实际重量(KG)</text>
              <text :class="item.actualWeight == null ? 'weight-value pending' : 'weight-value'">
                {{ item.actualWeight == null ? '待填写' : numText(item.actualWeight, 3) }}
              </text>
            </view>
            <view class="weight-item">
              <text class="info-label">重量差异</text>
              <text :class="weightDifferenceClass(item)">{{ weightDifferenceText(item) }}</text>
            </view>
            <view class="weight-item">
              <text class="info-label">允许范围</text>
              <text class="weight-value tolerance">{{ weightToleranceText(item) }}</text>
            </view>
          </view>

          <view class="detail-footer">
            <text class="detail-entry">{{ isSupplierMode ? '点击修改数量、实际重量和备注' : '点击修改数量和备注' }}</text>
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
            <text class="popup-title">选择{{ partnerLabel }}</text>
            <text class="popup-subtitle">同步电脑端仓储入库确认{{ partnerLabel }}列表</text>
          </view>
          <button class="popup-close" @click="closeSupplierPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <uni-search-bar
          v-model="supplierKeyword"
          class="supplier-search"
          radius="18"
          :placeholder="`搜索${partnerLabel}名称 / 编码`"
          cancel-button="none"
          bg-color="#ffffff"
          @confirm="searchSuppliers"
          @clear="searchSuppliers"
        />

        <scroll-view class="supplier-list" scroll-y>
          <view v-if="!filteredSupplierRows.length" class="supplier-empty">
            <uni-icons type="folder-add" size="28" color="#94a3b8" />
            <text>暂无{{ partnerLabel }}</text>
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

    <uni-popup ref="deliveryPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel delivery-panel">
        <view class="popup-head">
          <view class="popup-main">
            <text class="popup-title">选择{{ deliveryLabel }}</text>
            <text class="popup-subtitle">{{ sourcePickerSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeDeliveryPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <uni-search-bar
          v-model="deliveryKeyword"
          class="supplier-search"
          radius="18"
          :placeholder="sourceSearchPlaceholder"
          cancel-button="none"
          bg-color="#ffffff"
          @confirm="searchDeliveries"
          @clear="searchDeliveries"
        />

        <scroll-view class="supplier-list" scroll-y>
          <view v-if="!filteredDeliveryRows.length" class="supplier-empty">
            <uni-icons type="folder-add" size="28" color="#94a3b8" />
            <text>暂无可入库{{ deliveryLabel }}</text>
          </view>
          <view
            v-for="item in filteredDeliveryRows"
            :key="item.id"
            :class="String(item.id) === String(activeSourceId) ? 'delivery-card active' : 'delivery-card'"
            @click="selectDelivery(item)"
          >
            <view class="delivery-main">
              <view class="delivery-head">
                <text class="delivery-no">{{ textOf(isPurchaseOrderMode ? item.orderNo : item.deliveryNo) }}</text>
                <uni-tag v-if="!isPurchaseOrderMode" :text="`可入 ${numText(item.remainingQty, 3)}`" type="warning" size="small" :circle="true" />
              </view>
              <text class="delivery-meta">{{ deliveryMetaText(item) }}</text>
            </view>
            <uni-icons
              v-if="String(item.id) === String(activeSourceId)"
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

        <template v-if="isSupplierMode">
          <view class="weight-preview">
            <view>
              <text class="info-label">总重量(KG)</text>
              <text class="weight-value">{{ optionalNumText(selectedDetail?.weight, 3) }}</text>
            </view>
            <view>
              <text class="info-label">重量差异</text>
              <text :class="actualWeightDifferenceClass">{{ actualWeightDifferenceText }}</text>
            </view>
          </view>
          <text class="weight-tolerance-tip">允许范围：{{ weightToleranceText(selectedDetail || {}) }}</text>

          <view class="field-block">
            <text :class="selectedDetail?.weight != null ? 'label required' : 'label'">入库实际重量(KG)</text>
            <uni-easyinput
              v-model="actualWeightText"
              type="digit"
              placeholder="请输入入库实际重量"
              :input-border="false"
              :styles="easyInputStyles"
            />
          </view>
        </template>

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
import { API_CODE_SUCCESS } from './constants/app'
import { materialIOApi } from './api/warehouse/materialIO'
import { useToast } from './hooks/useToast'
import { authGuard } from './router/guard'
import { useMaterialInboundDraftStore, useUserStore } from './store/index'

const toast = useToast()
const userStore = useUserStore()
const entryMode = ref('supplier')
const paging = ref(null)
const inboundTypePopup = ref(null)
const inspectResultPopup = ref(null)
const warehousePopup = ref(null)
const supplierPopup = ref(null)
const deliveryPopup = ref(null)
const quantityPopup = ref(null)
const datePopup = ref(null)
const warehouseRows = ref([])
const partnerRows = ref([])
const deliveryRows = ref([])
const displayDetails = ref([])
const warehouseKeyword = ref('')
const supplierKeyword = ref('')
const deliveryKeyword = ref('')
const loadingDetails = ref(false)
const savingInbound = ref(false)
const selectedDetail = ref(null)
const quantityText = ref('')
const actualWeightText = ref('')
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
  processorInboundTarget: '',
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
const isProcessorMode = computed(() => entryMode.value === 'processor')
const isPurchaseOrderMode = computed(() => entryMode.value === 'order')
const isSupplierMode = computed(() => entryMode.value === 'supplier')
const pageTitle = computed(() => isProcessorMode.value ? '加工商入库' : isPurchaseOrderMode.value ? '采购订单入库' : '供应商入库')
const pageDescription = computed(() => isProcessorMode.value
  ? '按加工商发货单带出待入库零件'
  : isPurchaseOrderMode.value
    ? '选择采购订单并带出尚未入库的明细'
    : '先选择供应商，再选择该供应商的待入库发货单并带出明细')
const partnerLabel = computed(() => isProcessorMode.value ? '加工商' : '供应商')
const deliveryLabel = computed(() => isPurchaseOrderMode.value ? '采购订单' : isProcessorMode.value ? '加工商发货单' : '供应商发货单')
const partnerLocked = computed(() => !isProcessorMode.value && !isPurchaseOrderMode.value && userPartnerId.value != null)
const activeSourceId = computed(() => isPurchaseOrderMode.value ? inboundForm.orderId : inboundForm.deliveryId)
const sourcePickerSubtitle = computed(() => isPurchaseOrderMode.value ? '仅显示可办理入库的采购订单' : `仅显示当前${partnerLabel.value}可入库发货单`)
const sourceSearchPlaceholder = computed(() => isPurchaseOrderMode.value ? '搜索采购订单号 / 模具号' : '搜索发货单号 / 采购单号')
const sourceQuantityLabel = computed(() => isPurchaseOrderMode.value ? '订购' : '发货')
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
const filteredDeliveryRows = computed(() => {
  const keyword = trim(deliveryKeyword.value).toLowerCase()
  if (!keyword) return deliveryRows.value
  return deliveryRows.value.filter((item) => {
    return [
      item.deliveryNo,
      item.purchaseOrderNo,
      item.orderNo,
      item.moldNo,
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
  if (loadingDetails.value) return `正在按${deliveryLabel.value}加载明细`
  if (isPurchaseOrderMode.value && !inboundForm.orderId) return '请选择采购订单'
  if (isProcessorMode.value && !inboundForm.deliveryId) return `请选择${partnerLabel.value}和${deliveryLabel.value}`
  if (!isProcessorMode.value && !inboundForm.partnerId) return '请先选择供应商'
  if (!isProcessorMode.value && !inboundForm.deliveryId) return '请选择该供应商的待入库发货单'
  return `共 ${inboundDetails.value.length} 条，点击明细可修改${isSupplierMode.value ? '数量和实际重量' : '数量'}`
})
const emptyDetailHint = computed(() => {
  if (isPurchaseOrderMode.value) return inboundForm.orderId ? '当前采购订单暂无可入库明细' : '请先选择采购订单'
  if (isProcessorMode.value) return `请选择${partnerLabel.value}和${deliveryLabel.value}`
  if (!inboundForm.partnerId) return '请先选择供应商'
  if (!inboundForm.deliveryId) return '请先选择供应商发货单'
  return '当前发货单暂无可入库明细'
})
const detailSourceTagText = computed(() => {
  if (isPurchaseOrderMode.value) return '采购订单'
  if (isProcessorMode.value) return '加工商发货'
  return '供应商发货'
})
const actualWeightDifference = computed(() => {
  const weight = optionalNumber(selectedDetail.value?.weight, 3)
  const actualWeight = optionalNumber(actualWeightText.value, 3)
  if (weight == null || actualWeight == null) return null
  return Number((actualWeight - weight).toFixed(3))
})
const actualWeightDifferenceText = computed(() => {
  return weightDifferenceText(selectedDetail.value || {}, actualWeightText.value)
})
const actualWeightDifferenceClass = computed(() => {
  return weightDifferenceClass(selectedDetail.value || {}, actualWeightText.value)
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
    partnerName: item.partnerName ?? item.partner_name ?? item.name ?? '',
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
  if (isPurchaseOrderMode.value) {
    return [item.moldNo ? `模具 ${item.moldNo}` : '', item.partnerName, item.statusLabel].filter(Boolean).join(' / ') || '采购订单'
  }
  if (isProcessorMode.value) {
    return [
      item.outsourceScope === 'operation' ? '工序委外' : '零件委外',
      item.moldNo ? `模具 ${item.moldNo}` : '',
      `待入 ${numText(item.remainingQty, 3)}`
    ].filter(Boolean).join(' / ')
  }
  const orderNo = item.purchaseOrderNo || item.orderNo
  return [
    orderNo ? `采购单 ${orderNo}` : '',
    has(item.partnerName) ? item.partnerName : '',
    `可入 ${numText(item.remainingQty, 3)}`
  ].filter(Boolean).join(' / ')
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

function optionalNumber(value, precision = null) {
  const parsed = numInput(value)
  if (parsed == null) return null
  return precision == null ? parsed : Number(parsed.toFixed(precision))
}

function numText(value, precision = 2) {
  return num(value).toFixed(precision).replace(/\.?0+$/, '') || '0'
}

function money(value, withCurrency = true) {
  const text = numText(value, 2)
  return withCurrency ? `CNY ${text}` : text
}

function detailIdentity(item) {
  const processorDetailId = processorDeliveryDetailIdOf(item)
  if (processorDetailId != null) return `processor-${processorDetailId}`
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
  if (isProcessorMode.value) return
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
  if (activeSourceId.value && !loadingDetails.value) {
    await loadSupplierDeliveryDetails(false)
    return
  }
  completeDetailsView()
}

function optionalNumText(value, precision = 2, fallback = '-') {
  const parsed = optionalNumber(value, precision)
  return parsed == null ? fallback : numText(parsed, precision)
}

function firstDefined(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '')
}

function optionalBoolean(value) {
  if (value === true || value === 1 || value === '1' || value === 'true') return true
  if (value === false || value === 0 || value === '0' || value === 'false') return false
  return undefined
}

function weightTolerance(item = {}) {
  const weight = optionalNumber(item.weight, 3)
  const minusPercent = optionalNumber(firstDefined(
    item.weightToleranceMinusPercent,
    item.weight_tolerance_minus_percent,
    item.weightToleranceMinusPercentSnapshot,
    item.weight_tolerance_minus_percent_snapshot
  ), 4)
  const plusPercent = optionalNumber(firstDefined(
    item.weightTolerancePlusPercent,
    item.weight_tolerance_plus_percent,
    item.weightTolerancePlusPercentSnapshot,
    item.weight_tolerance_plus_percent_snapshot
  ), 4)
  let minusKg = optionalNumber(firstDefined(item.weightToleranceMinusKg, item.weight_tolerance_minus_kg), 3)
  let plusKg = optionalNumber(firstDefined(item.weightTolerancePlusKg, item.weight_tolerance_plus_kg), 3)
  if (weight != null && minusKg == null && minusPercent != null) {
    minusKg = Number((weight * minusPercent / 100).toFixed(3))
  }
  if (weight != null && plusKg == null && plusPercent != null) {
    plusKg = Number((weight * plusPercent / 100).toFixed(3))
  }
  return {
    weight,
    minusPercent,
    plusPercent,
    minusKg,
    plusKg,
    available: minusKg != null && plusKg != null
  }
}

function weightComparison(item = {}, actualValue = item.actualWeight) {
  const tolerance = weightTolerance(item)
  const actualWeight = optionalNumber(actualValue, 3)
  if (tolerance.weight == null || actualWeight == null) {
    return { status: 'pending', difference: null, ...tolerance }
  }
  const difference = Number((actualWeight - tolerance.weight).toFixed(3))
  const persistedActualWeight = optionalNumber(item.actualWeight, 3)
  const serverMismatch = optionalBoolean(firstDefined(item.weightMismatch, item.weight_mismatch))
  if (serverMismatch !== undefined && persistedActualWeight === actualWeight) {
    return { status: serverMismatch ? 'mismatch' : 'match', difference, ...tolerance }
  }
  if (tolerance.available) {
    const mismatch = difference < -tolerance.minusKg || difference > tolerance.plusKg
    return { status: mismatch ? 'preview_mismatch' : 'preview_match', difference, ...tolerance }
  }
  if (difference === 0) return { status: 'preview_match', difference, ...tolerance }
  return { status: 'unknown', difference, ...tolerance }
}

function signedWeight(value) {
  const parsed = optionalNumber(value, 3)
  if (parsed == null) return '-'
  return `${parsed > 0 ? '+' : ''}${numText(parsed, 3)} KG`
}

function weightDifferenceText(item = {}, actualValue = item.actualWeight) {
  const comparison = weightComparison(item, actualValue)
  if (comparison.difference == null) return '-'
  if (comparison.status === 'match') return `${signedWeight(comparison.difference)} · 服务端判定公差内`
  if (comparison.status === 'mismatch') return `${signedWeight(comparison.difference)} · 服务端判定超出公差`
  if (comparison.status === 'preview_match') return `${signedWeight(comparison.difference)} · 预计公差内（保存以服务端为准）`
  if (comparison.status === 'preview_mismatch') return `${signedWeight(comparison.difference)} · 预计超差（保存以服务端为准）`
  return `${signedWeight(comparison.difference)} · 待服务端判定`
}

function weightDifferenceClass(item = {}, actualValue = item.actualWeight) {
  const status = weightComparison(item, actualValue).status
  if (['mismatch', 'preview_mismatch'].includes(status)) return 'weight-result mismatch'
  if (['match', 'preview_match'].includes(status)) return 'weight-result match'
  return 'weight-result'
}

function weightToleranceText(item = {}) {
  const tolerance = weightTolerance(item)
  if (tolerance.weight == null) return '-'
  if (!tolerance.available) return '保存时由服务端判定'
  const minimum = Math.max(Number((tolerance.weight - tolerance.minusKg).toFixed(3)), 0)
  const maximum = Number((tolerance.weight + tolerance.plusKg).toFixed(3))
  const percentText = tolerance.minusPercent != null || tolerance.plusPercent != null
    ? ` (-${numText(tolerance.minusPercent || 0, 4)}% / +${numText(tolerance.plusPercent || 0, 4)}%)`
    : ''
  return `${numText(minimum, 3)} ~ ${numText(maximum, 3)} KG${percentText}`
}

function normalizePurchaseOrder(item = {}) {
  return {
    id: item.id,
    orderNo: item.orderNo ?? item.order_no ?? '',
    moldNo: item.moldNo ?? item.mold_no ?? '',
    partnerId: item.partnerId ?? item.partner_id,
    partnerName: item.partnerName ?? item.partner_name ?? '',
    status: item.status,
    statusLabel: item.statusLabel ?? item.status_label ?? '',
  }
}

function normalizeInboundDetails(details = []) {
  return (Array.isArray(details) ? details : [])
    .map((item, index) => {
      const orderQuantity = num(item.orderQuantity ?? item.order_quantity ?? item.quantity)
      const receivedQuantity = num(
        item.receivedQuantity ?? item.received_quantity ?? item.inboundQuantity ?? item.inbound_quantity
      )
      const occupiedQuantity = num(item.occupiedQuantity ?? item.occupied_quantity ?? receivedQuantity)
      const serverRemainingQuantity = num(item.remainingQuantity ?? item.remaining_quantity)
      const remainingQuantity = orderQuantity > 0
        ? Math.max(orderQuantity - occupiedQuantity, 0)
        : serverRemainingQuantity
      const quantity = Math.min(Math.max(numInput(item.quantityText) ?? remainingQuantity, 0), remainingQuantity)
      const unitWeight = optionalNumber(item.unitWeight ?? item.unit_weight, 4)
      const sourceWeight = optionalNumber(item.weight ?? item.totalWeight ?? item.total_weight, 3)
      const weight = sourceWeight ?? (unitWeight == null ? null : Number((unitWeight * orderQuantity).toFixed(3)))
      const actualWeight = optionalNumber(item.actualWeight ?? item.actual_weight, 3)
      const weightToleranceMinusPercent = optionalNumber(firstDefined(
        item.weightToleranceMinusPercent,
        item.weight_tolerance_minus_percent,
        item.weightToleranceMinusPercentSnapshot,
        item.weight_tolerance_minus_percent_snapshot
      ), 4)
      const weightTolerancePlusPercent = optionalNumber(firstDefined(
        item.weightTolerancePlusPercent,
        item.weight_tolerance_plus_percent,
        item.weightTolerancePlusPercentSnapshot,
        item.weight_tolerance_plus_percent_snapshot
      ), 4)
      const weightToleranceMinusKg = optionalNumber(firstDefined(item.weightToleranceMinusKg, item.weight_tolerance_minus_kg), 3)
        ?? (weight == null || weightToleranceMinusPercent == null ? null : Number((weight * weightToleranceMinusPercent / 100).toFixed(3)))
      const weightTolerancePlusKg = optionalNumber(firstDefined(item.weightTolerancePlusKg, item.weight_tolerance_plus_kg), 3)
        ?? (weight == null || weightTolerancePlusPercent == null ? null : Number((weight * weightTolerancePlusPercent / 100).toFixed(3)))
      // 供应商发货明细接口通常以 id 表示明细主键，和 Web 端保持同一来源映射。
      const supplierDeliveryDetailId = item.supplierDeliveryDetailId ?? item.supplier_delivery_detail_id ?? item.id ?? null
      const supplierDeliveryId = item.supplierDeliveryId ?? item.supplier_delivery_id ?? item.deliveryId ?? item.delivery_id ?? inboundForm.deliveryId
      const deliveryNo = item.deliveryNo ?? item.delivery_no ?? inboundForm.deliveryNo
      const orderDetailId = item.orderDetailId ?? item.purchaseOrderDetailId ?? item.purchase_order_detail_id ?? item.order_detail_id
      return {
        key: item.key || (supplierDeliveryDetailId != null ? `delivery-${supplierDeliveryDetailId}` : `order-${orderDetailId || index}`),
        orderId: item.orderId ?? item.purchaseOrderId ?? item.purchase_order_id,
        orderNo: item.orderNo || item.purchaseOrderNo || item.purchase_order_no || '',
        orderDetailId,
        supplierDeliveryId,
        supplierDeliveryDetailId,
        deliveryNo,
        materialId: item.materialId ?? item.material_id,
        materialNo: item.materialNo || item.material_no || '',
        materialName: item.materialName || item.material_name || '',
        materialMark: item.materialMark || item.material_mark || '',
        specification: item.specification || '',
        unit: item.unit || '',
        length: optionalNumber(item.length, 3),
        width: optionalNumber(item.width, 3),
        height: optionalNumber(item.height, 3),
        unitWeight,
        weight,
        actualWeight,
        weightDifference: weight == null || actualWeight == null ? null : Number((actualWeight - weight).toFixed(3)),
        weightToleranceMinusPercent,
        weightTolerancePlusPercent,
        weightToleranceMinusKg,
        weightTolerancePlusKg,
        weightMismatch: optionalBoolean(firstDefined(item.weightMismatch, item.weight_mismatch)),
        partnerId: item.partnerId ?? inboundForm.partnerId,
        supplierName: item.partnerName || item.supplierName || inboundForm.partnerName,
        orderQuantity: orderQuantity || item.deliveryQty || item.delivery_qty || 0,
        receivedQuantity,
        occupiedQuantity,
        returnQuantity: item.returnQuantity ?? item.returnQty ?? item.return_qty ?? 0,
        remainingQuantity,
        moldNo: item.moldNo || item.mold_no || '',
        partName: item.partName || item.partNo || '',
        quantityText: quantity > 0 ? numText(quantity, 3) : '',
        unitPriceText: numText(item.unitPrice ?? item.unitPriceText, 2),
        remark: item.remark ?? '',
      }
    })
    .filter((item) => item.orderDetailId != null && (numInput(item.quantityText) || 0) > 0)
}

function normalizePurchaseOrderDetails(details = []) {
  const sourceRows = (Array.isArray(details) ? details : []).map((item) => ({
    ...item,
    orderId: item.orderId ?? item.order_id ?? inboundForm.orderId,
    orderNo: item.orderNo ?? item.order_no ?? inboundForm.orderNo,
    orderDetailId: item.orderDetailId ?? item.order_detail_id ?? item.purchaseOrderDetailId ?? item.purchase_order_detail_id ?? item.id,
  }))
  return normalizeInboundDetails(sourceRows).map((item, index) => ({
    ...item,
    key: `order-${item.orderDetailId ?? index}`,
    supplierDeliveryId: null,
    supplierDeliveryDetailId: null,
    deliveryNo: null,
  }))
}

function processorDeliveryDetailIdOf(item = {}) {
  if (item.processorDeliveryDetailId != null) return item.processorDeliveryDetailId
  const match = /^processor-(\d+)$/.exec(String(item.key || ''))
  return match ? Number(match[1]) : null
}

function normalizeProcessorDelivery(item = {}) {
  return {
    id: item.id,
    deliveryNo: item.batchNo ?? item.batch_no ?? '',
    batchNo: item.batchNo ?? item.batch_no ?? '',
    partnerId: item.supplierId ?? item.supplier_id,
    partnerName: item.supplierName ?? item.supplier_name ?? '',
    outsourceScope: item.outsourceScope ?? item.outsource_scope,
    moldNo: item.moldNo ?? item.mold_no ?? '',
    itemCount: item.itemCount ?? item.item_count ?? 0,
    remainingQty: item.pendingInboundQty ?? item.pending_inbound_qty ?? 0,
    orderNo: item.orderNo ?? item.order_no ?? ''
  }
}

function normalizeProcessorInboundDetails(details = [], delivery = {}) {
  return (Array.isArray(details) ? details : [])
    .map((item, index) => {
      const remainingQuantity = num(item.quantity ?? item.totalQuantity ?? item.total_quantity)
      const processorDeliveryDetailId = item.id
      return {
        key: `processor-${processorDeliveryDetailId || index}`,
        orderId: null,
        orderNo: item.orderNo ?? item.order_no ?? delivery.orderNo ?? '',
        orderDetailId: null,
        supplierDeliveryId: null,
        supplierDeliveryDetailId: null,
        processorDeliveryId: item.batchId ?? item.batch_id ?? delivery.id,
        processorDeliveryDetailId,
        outsourceOrderId: item.outsourceOrderId ?? item.outsource_order_id,
        outsourceScope: item.outsourceScope ?? item.outsource_scope ?? delivery.outsourceScope,
        isLastOperation: item.isLastOperation ?? item.is_last_operation,
        processId: item.processId ?? item.process_id,
        processName: item.processName ?? item.process_name,
        operationId: item.operationId ?? item.operation_id,
        operationName: item.operationName ?? item.operation_name,
        deliveryNo: item.batchNo ?? item.batch_no ?? delivery.deliveryNo,
        batchNo: item.batchNo ?? item.batch_no ?? delivery.batchNo,
        materialId: item.materialId ?? item.material_id,
        materialNo: item.partNo ?? item.part_no ?? item.materialNo ?? item.material_no ?? '',
        materialName: item.partName ?? item.part_name ?? item.materialName ?? item.material_name ?? '',
        materialMark: item.material ?? item.materialMark ?? item.material_mark,
        specification: item.specification ?? '',
        unit: item.unit ?? '件',
        partnerId: delivery.partnerId,
        supplierName: delivery.partnerName,
        orderQuantity: remainingQuantity,
        receivedQuantity: 0,
        remainingQuantity,
        moldId: item.moldId ?? item.mold_id,
        moldNo: item.moldNo ?? item.mold_no ?? delivery.moldNo ?? '',
        partId: item.partId ?? item.part_id,
        partName: item.partName ?? item.part_name ?? '',
        quantityText: remainingQuantity > 0 ? numText(remainingQuantity, 3) : '',
        unitPriceText: numText(item.unitPrice ?? item.unit_price, 2),
        remark: item.remark ?? ''
      }
    })
    .filter((item) => item.processorDeliveryDetailId != null && (numInput(item.quantityText) || 0) > 0)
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
  if (partnerLocked.value) {
    toast.showToast('当前账号已绑定供应商')
    return
  }
  if (!partnerRows.value.length) {
    toast.showErrorToast(`暂无可选${partnerLabel.value}`)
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
}

async function openDeliveryPicker() {
  if (!isPurchaseOrderMode.value && !inboundForm.partnerId) {
    toast.showToast(`请先选择${partnerLabel.value}`)
    return
  }
  if (!deliveryRows.value.length) {
    await loadSupplierDeliveries(false)
  }
  if (!deliveryRows.value.length) {
    toast.showToast(isPurchaseOrderMode.value ? '暂无可入库采购订单' : `该${partnerLabel.value}暂无可入库发货单`)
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
  if (isPurchaseOrderMode.value) {
    inboundForm.orderId = delivery?.id ?? null
    inboundForm.orderNo = delivery?.orderNo || ''
    inboundForm.partnerId = delivery?.partnerId ?? null
    inboundForm.partnerName = delivery?.partnerName || ''
    inboundForm.deliveryId = null
    inboundForm.deliveryNo = ''
    clearInboundDetails()
    closeDeliveryPicker()
    await loadSupplierDeliveryDetails(true)
    return
  }
  inboundForm.deliveryId = delivery?.id ?? null
  inboundForm.deliveryNo = delivery?.deliveryNo || ''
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
  const res = isProcessorMode.value
    ? await materialIOApi.listProcessorPartners()
    : await materialIOApi.listProcureSuppliers(keyword, 1000)
  if (res.code !== API_CODE_SUCCESS) {
    if (showTips) toast.showErrorToast(res.message || `加载${partnerLabel.value}失败`)
    return
  }

  partnerRows.value = (Array.isArray(res.data) ? res.data : []).map((item) => normalizePartner(item))
  applyBoundPartner()
  if (isProcessorMode.value && !partnerLocked.value && !inboundForm.partnerId && partnerRows.value.length === 1) {
    inboundForm.partnerId = partnerRows.value[0].id
    inboundForm.partnerName = partnerRows.value[0].partnerName || ''
  }
}

async function loadSupplierDeliveries(showTips = false, keyword = '') {
  if (!isPurchaseOrderMode.value && !inboundForm.partnerId) {
    if (showTips) toast.showToast(`请先选择${partnerLabel.value}`)
    return
  }

  const res = isPurchaseOrderMode.value
    ? await materialIOApi.listPurchaseOrders({ query: keyword, limit: 1000 })
    : isProcessorMode.value
      ? await materialIOApi.listProcessorDeliveries(inboundForm.partnerId)
      : await materialIOApi.listSupplierDeliveries({
        query: keyword,
        partnerId: inboundForm.partnerId,
        limit: 200,
      })
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载发货单失败')
    return
  }

  const rows = Array.isArray(res.data) ? res.data : []
  deliveryRows.value = isPurchaseOrderMode.value
    ? rows.map(normalizePurchaseOrder).filter((item) => [1, 2, 3].includes(Number(item.status)))
    : isProcessorMode.value
      ? rows.map((item) => normalizeProcessorDelivery(item))
      : rows
  if (isPurchaseOrderMode.value) {
    if (inboundForm.orderId && !deliveryRows.value.some((item) => String(item.id) === String(inboundForm.orderId))) {
      inboundForm.orderId = null
      inboundForm.orderNo = ''
      inboundForm.partnerId = null
      inboundForm.partnerName = ''
      clearInboundDetails()
    }
    if (showTips) toast.showToast(deliveryRows.value.length ? `已加载 ${deliveryRows.value.length} 张可入库采购订单` : '暂无可入库采购订单')
    return
  }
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
      toast.showToast(`该${partnerLabel.value}暂无可入库发货单`)
    }
  }
}

async function loadSupplierDeliveryDetails(showTips = false) {
  if (!activeSourceId.value) {
    if (showTips) toast.showToast(`请先选择${deliveryLabel.value}`)
    return
  }

  loadingDetails.value = true
  try {
    const res = isPurchaseOrderMode.value
      ? await materialIOApi.getPurchaseOrderDetails(inboundForm.orderId)
      : isProcessorMode.value
        ? await materialIOApi.getProcessorDeliveryLines(inboundForm.deliveryId)
        : await materialIOApi.getSupplierDeliveryDetail(inboundForm.deliveryId)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载发货明细失败')
      return
    }

    const selectedDelivery = deliveryRows.value.find((item) => String(item.id) === String(activeSourceId.value)) || {}
    if (isPurchaseOrderMode.value) {
      inboundForm.orderNo = selectedDelivery.orderNo || inboundForm.orderNo
      inboundForm.partnerId = selectedDelivery.partnerId ?? inboundForm.partnerId
      inboundForm.partnerName = selectedDelivery.partnerName || inboundForm.partnerName
      const rows = normalizePurchaseOrderDetails(res.data || [])
      replaceInboundDetails(rows)
      completeDetailsView(rows)
      if (showTips) toast.showToast(rows.length ? `已带出 ${rows.length} 条采购订单明细` : '该采购订单暂无剩余可入库明细')
      return
    }
    const delivery = isProcessorMode.value ? selectedDelivery : (res.data || {})
    inboundForm.deliveryNo = delivery.deliveryNo || inboundForm.deliveryNo
    inboundForm.partnerId = delivery.partnerId ?? delivery.partner_id ?? delivery.supplierId ?? delivery.supplier_id ?? inboundForm.partnerId
    if (!inboundForm.partnerName) {
      inboundForm.partnerName = delivery.partnerName || delivery.supplierName || ''
    }
    const rows = isProcessorMode.value
      ? normalizeProcessorInboundDetails(res.data || [], delivery)
      : normalizeInboundDetails(delivery.detailList || delivery.detail_list || [])
    if (!isProcessorMode.value && rows.length) {
      inboundForm.orderId = rows[0].orderId ?? inboundForm.orderId
      inboundForm.orderNo = rows[0].orderNo || inboundForm.orderNo
    }
    if (isProcessorMode.value) {
      inboundForm.inboundType = 3
      inboundForm.processorInboundTarget = delivery.outsourceScope === 'operation' ? 'semi_finished' : 'finished'
      const expectedWarehouse = inboundForm.processorInboundTarget === 'semi_finished' ? '半成品库' : '成品库'
      const matchedWarehouse = warehouseRows.value.find((item) => item.warehouseName === expectedWarehouse)
      inboundForm.warehouse = matchedWarehouse?.warehouseName || expectedWarehouse
    }
    replaceInboundDetails(rows)
    completeDetailsView(rows)
    if (showTips) {
      if (rows.length) {
        toast.showSuccessToast(`已带出 ${rows.length} 条${isProcessorMode.value ? '加工商' : ''}发货明细`)
      } else {
        toast.showToast('该发货单暂无剩余可入库明细')
      }
    }
  } finally {
    loadingDetails.value = false
    completeDetailsView()
  }
}

function openQuantityDialog(item) {
  selectedDetail.value = item
  quantityText.value = item.quantityText || ''
  actualWeightText.value = item.actualWeight == null ? '' : numText(item.actualWeight, 3)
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
  actualWeightText.value = ''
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
  const actualWeight = optionalNumber(actualWeightText.value, 3)
  const invalidActualWeight = (
    (detail.weight != null && actualWeight == null)
    || (has(actualWeightText.value) && (actualWeight == null || actualWeight < 0))
  )
  if (quantity > 0 && isSupplierMode.value && invalidActualWeight) {
    toast.showToast('请输入正确的入库实际重量')
    return
  }

  if (quantity === 0) {
    replaceInboundDetails(inboundDetails.value.filter((item) => detailIdentity(item) !== detailIdentity(detail)))
  } else {
    replaceInboundDetails(
      inboundDetails.value.map((item) =>
        detailIdentity(item) === detailIdentity(detail)
          ? {
              ...item,
              quantityText: numText(quantity, 3),
              actualWeight,
              weightDifference: detail.weight == null || actualWeight == null
                ? null
                : Number((actualWeight - Number(detail.weight)).toFixed(3)),
              // The backend recalculates tolerances from the effective price rule on save.
              weightMismatch: null,
              remark: trim(detailRemark.value)
            }
          : item
      )
    )
  }
  completeDetailsView()
  closeQuantityDialog()
}

function resetInbound() {
  inboundForm.inboundType = isProcessorMode.value ? 3 : 1
  inboundForm.processorInboundTarget = ''
  inboundForm.warehouse = isProcessorMode.value ? '' : (warehouseRows.value[0]?.warehouseName || '')
  inboundForm.inboundDate = today()
  inboundForm.inspectResult = 0
  inboundForm.remark = ''
  inboundForm.orderId = null
  inboundForm.orderNo = ''
  inboundForm.deliveryId = null
  inboundForm.deliveryNo = ''
  deliveryRows.value = []
  if (!partnerLocked.value) {
    inboundForm.partnerId = null
    inboundForm.partnerName = ''
  } else {
    applyBoundPartner()
  }
  clearInboundDetails()
  reloadDetailsView()
}

function validInbound() {
  if (!isProcessorMode.value && ![1, 2, 3].includes(Number(inboundForm.inboundType))) {
    toast.showToast('请选择入库类型')
    return false
  }
  if (isPurchaseOrderMode.value && !inboundForm.orderId) {
    toast.showToast('请选择采购订单')
    return false
  }
  if (!inboundForm.partnerId) {
    toast.showToast(`请选择${partnerLabel.value}`)
    return false
  }
  if (!isPurchaseOrderMode.value && !inboundForm.deliveryId) {
    toast.showToast(`请选择${deliveryLabel.value}`)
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

  const missingSourceDetail = inboundDetails.value.find((item) => (
    isProcessorMode.value
      ? processorDeliveryDetailIdOf(item) == null
      : isPurchaseOrderMode.value
        ? item.orderDetailId == null
        : item.supplierDeliveryDetailId == null || item.orderDetailId == null
  ))
  if (missingSourceDetail) {
    toast.showErrorToast(`${textOf(missingSourceDetail.materialName)} 缺少发货明细来源，请重新选择${deliveryLabel.value}`)
    return false
  }

  const invalidQuantityDetail = inboundDetails.value.find((item) => {
    const quantity = numInput(item.quantityText)
    return quantity == null || quantity <= 0 || quantity > num(item.remainingQuantity)
  })
  if (invalidQuantityDetail) {
    toast.showToast(`请检查 ${textOf(invalidQuantityDetail.materialName)} 的入库数量`)
    return false
  }

  if (isSupplierMode.value) {
    const missingActualWeight = inboundDetails.value.find((item) => item.weight != null && item.actualWeight == null)
    if (missingActualWeight) {
      toast.showToast(`${textOf(missingActualWeight.materialName)} 请填写入库实际重量`)
      return false
    }
  }

  return true
}

async function submitInbound() {
  if (!validInbound()) return

  savingInbound.value = true
  try {
    const detailList = inboundDetails.value.map((item) => ({
      orderId: isProcessorMode.value ? null : item.orderId,
      orderNo: item.orderNo || null,
      orderDetailId: isProcessorMode.value ? null : item.orderDetailId,
      supplierDeliveryId: isProcessorMode.value ? null : item.supplierDeliveryId,
      supplierDeliveryDetailId: isProcessorMode.value ? null : item.supplierDeliveryDetailId,
      processorDeliveryId: item.processorDeliveryId ?? (isProcessorMode.value ? inboundForm.deliveryId : null),
      processorDeliveryDetailId: processorDeliveryDetailIdOf(item),
      outsourceOrderId: item.outsourceOrderId,
      outsourceScope: item.outsourceScope,
      isLastOperation: item.isLastOperation == null
        ? null
        : (item.isLastOperation === true || item.isLastOperation === 1 || String(item.isLastOperation) === '1' ? 1 : 0),
      processId: item.processId,
      processName: item.processName,
      operationId: item.operationId,
      operationName: item.operationName,
      deliveryNo: item.deliveryNo || null,
      batchNo: item.batchNo || null,
      materialId: item.materialId,
      materialNo: item.materialNo || null,
      materialName: item.materialName || null,
      materialMark: item.materialMark || null,
      specification: item.specification || null,
      unit: item.unit || null,
      length: optionalNumber(item.length, 3),
      width: optionalNumber(item.width, 3),
      height: optionalNumber(item.height, 3),
      moldId: item.moldId,
      moldNo: item.moldNo || null,
      partId: item.partId,
      partName: item.partName || null,
      orderQuantity: Number((num(item.orderQuantity) || 0).toFixed(3)),
      inboundQuantity: Number((numInput(item.quantityText) || 0).toFixed(3)),
      weight: optionalNumber(item.weight, 3),
      actualWeight: optionalNumber(item.actualWeight, 3),
      unitPrice: Number((numInput(item.unitPriceText) || 0).toFixed(2)),
      remark: trim(item.remark) || null,
    }))
    const payload = {
      inboundType: isProcessorMode.value ? 3 : inboundForm.inboundType,
      processorInboundTarget: isProcessorMode.value ? inboundForm.processorInboundTarget : null,
      warehouse: inboundForm.warehouse,
      inboundDate: inboundForm.inboundDate,
      inspectResult: 0,
      partnerId: inboundForm.partnerId,
      partnerName: trim(inboundForm.partnerName) || null,
      orderNo: isProcessorMode.value ? inboundForm.deliveryNo : inboundForm.orderNo || null,
      remark: trim(inboundForm.remark) || null,
      detailList,
    }
    // 供应商入库也使用 Web 端正式入库契约，确保实际重量能够落库。
    const res = await materialIOApi.saveInboundConfirmation(payload)

    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '入库单提交失败')
      return
    }

    const hasWeightMismatchPreview = isSupplierMode.value && inboundDetails.value.some((item) => weightComparison(item).status === 'preview_mismatch')
    if (hasWeightMismatchPreview) {
      toast.showToast('入库已提交；如服务端判定超差，将自动进入异常与品质分发')
    } else {
      toast.showSuccessToast(isProcessorMode.value ? '加工商入库已提交并进入待检' : isPurchaseOrderMode.value ? '采购订单入库已提交' : '供应商入库申请已提交')
    }
    resetInbound()
  } finally {
    savingInbound.value = false
  }
}

async function initPage(options = {}) {
  const requestedMode = routeText(options.mode)
  entryMode.value = ['processor', 'order'].includes(requestedMode) ? requestedMode : 'supplier'
  const requiredPermissions = isProcessorMode.value
    ? ['material:inbound:add']
    : ['material:inbound:add', 'material:inbound:list', 'supplier:purchaseOrder:list', 'supplier:inbound:list', 'system:warehouse:list']
  const passed = await authGuard(requiredPermissions)
  if (!passed) return
  inboundForm.inboundType = isProcessorMode.value ? 3 : 1
  applyRoutePreset(options)
  await userStore.getProfile()
  await Promise.all([loadWarehouses(), isPurchaseOrderMode.value ? loadSupplierDeliveries(false) : loadPartners()])
  applyBoundPartner()
  if (routePreset.value.deliveryId) {
    await loadSupplierDeliveryDetails(false)
    if (inboundForm.partnerId) {
      await loadSupplierDeliveries(false)
    }
  } else if (isPurchaseOrderMode.value) {
    if (routePreset.value.orderId) await loadSupplierDeliveryDetails(false)
  } else if (inboundForm.partnerId) {
    await loadSupplierDeliveries(false)
    if (isProcessorMode.value && routePreset.value.deliveryNo) {
      const matchedDelivery = deliveryRows.value.find((item) => trim(item.deliveryNo) === routePreset.value.deliveryNo)
      if (matchedDelivery) {
        await selectDelivery(matchedDelivery)
      }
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
.weight-grid {
  margin-top: 12rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.weight-item {
  min-height: 92rpx;
  padding: 12rpx 10rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
}
.weight-value,
.weight-result {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.35;
  font-weight: 700;
  color: #0f172a;
  word-break: break-all;
}
.weight-value.pending,
.weight-result {
  color: #94a3b8;
}
.weight-value.tolerance {
  font-size: 21rpx;
  line-height: 1.45;
}
.weight-result.mismatch {
  color: #ef4444;
}
.weight-result.match {
  color: #16a34a;
}
.weight-preview {
  margin-top: 22rpx;
  padding: 18rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18rpx;
}
.weight-tolerance-tip {
  display: block;
  margin-top: 10rpx;
  color: #64748b;
  font-size: 21rpx;
  line-height: 1.5;
  word-break: break-all;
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

.weight-grid,
.weight-preview {
  gap: 0;
}

.weight-grid > *:nth-child(even),
.weight-preview > * + * {
  margin-left: 10rpx;
}

.weight-grid > *:nth-child(n + 3) {
  margin-top: 10rpx;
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

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
