<template>
  <view class="page">
    <workbench-reminder />
        <z-paging
            ref="paging"
            v-model="groups"
            class="progress-paging"
            bg-color="#f4f7fb"
            :fixed="false"
            :auto="false"
            :auto-clean-list-when-reload="false"
            :show-refresher-when-reload="true"
            :show-loading-more-when-reload="false"
            :refresher-enabled="true"
            :empty-view-text="'暂无生产中的采购单'"
            :hide-empty-view="false"
            @query="queryProgressList"
            :loading-more-enabled="false"
        >
            <template #top>
                <view class="panel toolbar-panel">
                    <view class="toolbar">
                        <view class="toolbar-main">
                            <text class="section-title">生产进度</text>
                            <text class="selection-text"
                                >已选 {{ selectedParts.length }} 个零件</text
                            >
                        </view>
                        <view class="toolbar-actions">
                            <button
                                class="batch-btn"
                                :disabled="
                                    selectedParts.length === 0 || submitting
                                "
                                @click="openBatchReport"
                            >
                                批量上报
                            </button>
                        </view>
                    </view>
                </view>
            </template>

            <view class="panel list-panel">
                <uni-collapse
                    v-if="groups.length > 0"
                    v-model="expandedOrders"
                    class="order-collapse"
                >
                    <uni-collapse-item
                        v-for="group in groups"
                        :key="group.order_id"
                        :name="orderKey(group)"
                        :border="false"
                        title-border="none"
                    >
                        <template #title>
                            <view class="order-title">
                                <view class="order-main">
                                    <view class="order-line">
                                        <text class="order-no">{{
                                            displayText(group.order_no)
                                        }}</text>
                                        <text class="percent-pill"
                                            >{{
                                                groupProgressText(group)
                                            }}%</text
                                        >
                                    </view>
                                    <text class="order-subtitle">{{
                                        displayText(
                                            group.project_name ||
                                                group.project_no,
                                        )
                                    }}</text>
                                    <view class="order-meta">
                                        <uni-tag
                                            :text="orderStageText(group.stage)"
                                            size="small"
                                            type="primary"
                                            :circle="true"
                                        />
                                        <text class="meta-text"
                                            >{{
                                                formatNumberText(
                                                    group.completed_parts,
                                                    0,
                                                )
                                            }}/{{
                                                formatNumberText(
                                                    group.total_parts,
                                                    0,
                                                )
                                            }}
                                            已完成</text
                                        >
                                    </view>
                                    <view class="progress-track">
                                        <view
                                            class="progress-fill"
                                            :style="{
                                                width: progressWidth(
                                                    group.overall_pct,
                                                ),
                                            }"
                                        ></view>
                                    </view>
                                </view>
                            </view>
                        </template>

                        <view class="part-list">
                            <view
                                v-for="part in group.parts || []"
                                :key="partKey(part)"
                                :class="
                                    isSelected(part)
                                        ? 'part-card selected'
                                        : 'part-card'
                                "
                            >
                                <view class="part-head">
                                    <uni-data-checkbox
                                        class="part-checkbox"
                                        multiple
                                        :localdata="checkboxData(part)"
                                        :model-value="selectedValue(part)"
                                        selected-color="#2f7df6"
                                        @change="
                                            onPartSelectChange(
                                                group,
                                                part,
                                                $event,
                                            )
                                        "
                                    />
                                    <view class="part-main">
                                        <text class="part-no">{{
                                            displayText(part.part_no)
                                        }}</text>
                                        <text class="part-name">{{
                                            displayText(part.part_name)
                                        }}</text>
                                    </view>
                                    <text :class="statusClass(part.status)">{{
                                        partStatusText(part.status)
                                    }}</text>
                                </view>

                                <view class="part-progress">
                                    <view class="progress-track slim">
                                        <view
                                            class="progress-fill"
                                            :style="{
                                                width: progressWidth(
                                                    part.progress_pct,
                                                ),
                                            }"
                                        ></view>
                                    </view>
                                    <text class="part-percent"
                                        >{{
                                            formatNumberText(
                                                part.progress_pct,
                                                0,
                                            )
                                        }}%</text
                                    >
                                </view>

                                <view class="part-footer">
                                    <text class="time-text"
                                        >上报时间：{{
                                            formatDateText(
                                                part.reported_at,
                                                true,
                                            )
                                        }}</text
                                    >
                                    <button
                                        class="report-btn"
                                        @click="openReport(group, part)"
                                    >
                                        <uni-icons
                                            type="compose"
                                            size="16"
                                            color="#fff"
                                        />
                                        <text>上报</text>
                                    </button>
                                </view>
                                <text v-if="part.remark" class="remark-text">{{
                                    part.remark
                                }}</text>
                            </view>
                        </view>
                    </uni-collapse-item>
                </uni-collapse>
            </view>
        </z-paging>

        <uni-popup ref="reportPopup" type="bottom" background-color="#ffffff">
            <view class="sheet">
                <view class="sheet-head">
                    <view class="sheet-main">
                        <text class="sheet-title">上报进度</text>
                        <text class="sheet-subtitle"
                            >{{ displayText(reportForm.orderNo) }} ·
                            {{ displayText(reportForm.partNo) }}</text
                        >
                    </view>
                    <button class="sheet-close" @click="closeReport">
                        <uni-icons
                            type="closeempty"
                            size="24"
                            color="#6b7280"
                        />
                    </button>
                </view>

                <view class="field-block">
                    <text class="label">状态</text>
                    <uni-data-checkbox
                        v-model="reportForm.status"
                        mode="button"
                        :localdata="statusOptions"
                        selected-color="#2f7df6"
                        @change="onSingleStatusChange"
                    />
                </view>

                <view class="field-block">
                    <view class="progress-label-row">
                        <text class="label required">进度</text>
                        <text :class="formProgressClass(reportForm.status)"
                            >{{ reportForm.progressText }}%</text
                        >
                    </view>
                    <view :class="formProgressClass(reportForm.status, true)">
                        <slider
                            :value="Number(reportForm.progressText || 0)"
                            min="0"
                            max="100"
                            step="1"
                            block-size="22"
                            backgroundColor="#e5ebf3"
                            :activeColor="formProgressColor(reportForm.status)"
                            block-color="#ffffff"
                            @changing="onSingleProgressChange"
                            @change="onSingleProgressChange"
                        />
                    </view>
                </view>

                <view class="field-block">
                    <text class="label">备注</text>
                    <uni-easyinput
                        v-model="reportForm.remark"
                        type="textarea"
                        :input-border="true"
                        placeholder="选填"
                        :styles="easyInputStyles"
                    />
                </view>

                <button
                    class="primary-btn"
                    :disabled="submitting"
                    @click="submitReport"
                >
                    {{ submitting ? "提交中..." : "提交" }}
                </button>
            </view>
        </uni-popup>

        <uni-popup ref="batchPopup" type="bottom" background-color="#ffffff">
            <view class="sheet">
                <view class="sheet-head">
                    <view class="sheet-main">
                        <text class="sheet-title">批量上报</text>
                        <text class="sheet-subtitle"
                            >已选择 {{ selectedParts.length }} 个零件</text
                        >
                    </view>
                    <button class="sheet-close" @click="closeBatch">
                        <uni-icons
                            type="closeempty"
                            size="24"
                            color="#6b7280"
                        />
                    </button>
                </view>

                <scroll-view class="selected-scroll" scroll-x>
                    <view class="selected-row">
                        <text
                            v-for="item in selectedParts"
                            :key="item.key"
                            class="selected-chip"
                            >{{ item.partNo }}</text
                        >
                    </view>
                </scroll-view>

                <view class="field-block">
                    <text class="label">状态</text>
                    <uni-data-checkbox
                        v-model="batchForm.status"
                        mode="button"
                        :localdata="statusOptions"
                        selected-color="#2f7df6"
                        @change="onBatchStatusChange"
                    />
                </view>

                <view class="field-block">
                    <view class="progress-label-row">
                        <text class="label required">进度</text>
                        <text :class="formProgressClass(batchForm.status)"
                            >{{ batchForm.progressText }}%</text
                        >
                    </view>
                    <view :class="formProgressClass(batchForm.status, true)">
                        <slider
                            :value="Number(batchForm.progressText || 0)"
                            min="0"
                            max="100"
                            step="1"
                            block-size="22"
                            backgroundColor="#e5ebf3"
                            :activeColor="formProgressColor(batchForm.status)"
                            block-color="#ffffff"
                            @changing="onBatchProgressChange"
                            @change="onBatchProgressChange"
                        />
                    </view>
                </view>

                <view class="field-block">
                    <text class="label">备注</text>
                    <uni-easyinput
                        v-model="batchForm.remark"
                        type="textarea"
                        :input-border="true"
                        placeholder="批量备注，选填"
                        :styles="easyInputStyles"
                    />
                </view>

                <view class="sheet-actions">
                    <button
                        class="secondary-btn"
                        :disabled="submitting"
                        @click="clearSelectionAndCloseBatch"
                    >
                        清空选择
                    </button>
                    <button
                        class="primary-btn inline"
                        :disabled="submitting || selectedParts.length === 0"
                        @click="submitBatch"
                    >
                        {{ submitting ? "提交中..." : "确认上报" }}
                    </button>
                </view>
            </view>
        </uni-popup>
    </view>
</template>

<script setup>
import { reactive, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import ZPaging from "../../../uni_modules/z-paging/components/z-paging/z-paging.vue";
import { API_CODE_SUCCESS } from "../constants/app";
import { authGuard } from "../router/guard";
import { processorApi } from "../api/processor/processor";
import { useToast } from "../hooks/useToast";
import {
    displayText,
    formatDateText,
    formatNumberText,
    normalizeProgress,
    orderStageText,
    parseNumberInput,
    partStatusText,
} from "../shared";

const toast = useToast();
const submitting = ref(false);
const pageReady = ref(false);
const groups = ref([]);
const expandedOrders = ref([]);
const selectedParts = ref([]);
const paging = ref(null);
const reportPopup = ref(null);
const batchPopup = ref(null);
const routeTarget = ref({ orderId: "", orderNo: "", projectNo: "", moldCode: "", partNo: "", autoOpen: false, attempted: false });
const routeKeyword = ref("");

const reportForm = reactive({
    orderId: "",
    orderPartId: "",
    orderNo: "",
    partNo: "",
    status: "in_progress",
    progressText: "50",
    remark: "",
});

const batchForm = reactive({
    status: "in_progress",
    progressText: "50",
    remark: "",
});

const statusOptions = [
    { text: "待开始", value: "pending" },
    { text: "进行中", value: "in_progress" },
    { text: "已完成", value: "completed" },
];

const easyInputStyles = {
    color: "#111827",
    backgroundColor: "#f8fafc",
    borderColor: "#dce4ef",
};

async function queryProgressList() {
    try {
        const res = await processorApi.listProgress();
        if (res.code !== API_CODE_SUCCESS) {
            toast.showErrorToast(res.message || "加载进度失败");
            completePagingError(res.message || "加载进度失败");
            return;
        }
        const source = Array.isArray(res.data) ? res.data : [];
        const word = routeKeyword.value.toLowerCase();
        const list = word ? source.filter((group) => [group.order_id, group.order_no, group.project_no, group.mold_code, ...(group.parts || []).flatMap((part) => [part.part_no, part.part_name])].join(" ").toLowerCase().includes(word)) : source;
        expandedOrders.value = list.map((group) => orderKey(group));
        syncSelectedParts(list);
        completePaging(list);
        applyRouteTarget(list);
    } catch (error) {
        const message = error && error.message ? error.message : "加载进度失败";
        toast.showErrorToast(message);
        completePagingError(message);
    }
}

function applyRouteTarget(list = []) {
    const target = routeTarget.value;
    if (!target.autoOpen || target.attempted) return;
    target.attempted = true;
    const group = list.find((item) =>
        (target.orderId && String(item.order_id) === target.orderId) ||
        (target.orderNo && String(item.order_no) === target.orderNo) ||
        (target.projectNo && String(item.project_no) === target.projectNo) ||
        (target.moldCode && String(item.mold_code || item.mold_no) === target.moldCode)
    );
    if (!group) { toast.showToast("未找到指定加工进度记录，请检查订单状态"); return; }
    const part = (group.parts || []).find((item) => target.partNo && String(item.part_no || item.partNo) === target.partNo);
    expandedOrders.value = Array.from(new Set([...expandedOrders.value, orderKey(group)]));
    if (part) openReport(group, part);
    else toast.showToast("已定位到指定订单，请选择需要上报的零件");
}

function refreshList() {
    if (paging.value && typeof paging.value.reload === "function") {
        paging.value.reload(true);
        return;
    }
    queryProgressList();
}

function completePaging(list) {
    if (paging.value && typeof paging.value.completeByNoMore === "function") {
        paging.value.completeByNoMore(list, true);
    } else {
        groups.value = list;
    }
}

function completePagingError(message) {
    if (paging.value && paging.value.completeByError) {
        paging.value.completeByError(message);
    } else if (paging.value) {
        paging.value.complete(false);
    }
}

function orderKey(group) {
    return String(group.order_id);
}

function partKey(part) {
    return String(part.order_part_id || part.id);
}

function checkboxData(part) {
    return [{ text: "", value: partKey(part) }];
}

function selectedValue(part) {
    return isSelected(part) ? [partKey(part)] : [];
}

function isSelected(part) {
    const key = partKey(part);
    return selectedParts.value.some((item) => item.key === key);
}

function onPartSelectChange(group, part, event) {
    const value = event && event.detail ? event.detail.value || [] : [];
    const checked = Array.isArray(value) && value.includes(partKey(part));
    setSelectedPart(group, part, checked);
}

function setSelectedPart(group, part, checked) {
    const key = partKey(part);
    selectedParts.value = selectedParts.value.filter(
        (item) => item.key !== key,
    );
    if (!checked) return;
    selectedParts.value.push({
        key,
        orderId: group.order_id,
        orderNo: group.order_no,
        orderPartId: part.order_part_id || part.id,
        partNo: displayText(part.part_no),
        partName: displayText(part.part_name),
    });
}

function syncSelectedParts(nextGroups = groups.value) {
    const validKeys = new Set();
    nextGroups.forEach((group) => {
        (group.parts || []).forEach((part) => validKeys.add(partKey(part)));
    });
    selectedParts.value = selectedParts.value.filter((item) =>
        validKeys.has(item.key),
    );
}

function clearSelection() {
    selectedParts.value = [];
}

function clearSelectionAndCloseBatch() {
    clearSelection();
    closeBatch();
}

function progressWidth(value) {
    const pct = Math.min(Math.max(Number(value || 0), 0), 100);
    return `${pct}%`;
}

function groupProgressText(group) {
    return formatNumberText(group.overall_pct, 0);
}

function statusClass(status) {
    return `part-status ${status === "completed" ? "done" : status === "pending" ? "pending" : "active"}`;
}

function statusFromProgress(value) {
    const pct = Math.min(Math.max(Number(value || 0), 0), 100);
    if (pct === 0) return "pending";
    if (pct === 100) return "completed";
    return "in_progress";
}

function applyProgressToForm(form, value) {
    const pct = Math.min(Math.max(Math.round(Number(value || 0)), 0), 100);
    form.progressText = String(pct);
    form.status = statusFromProgress(pct);
}

function applyStatusToForm(form, status) {
    form.status = status;
    if (status === "pending") form.progressText = "0";
    if (status === "completed") form.progressText = "100";
    if (status === "in_progress" && Number(form.progressText || 0) === 0)
        form.progressText = "50";
}

function formProgressColor(status) {
    if (status === "completed") return "#16a34a";
    if (status === "pending") return "#94a3b8";
    return "#2f7df6";
}

function formProgressClass(status, track = false) {
    const type =
        status === "completed"
            ? "done"
            : status === "pending"
              ? "pending"
              : "active";
    return track ? `form-progress ${type}` : `progress-value ${type}`;
}

function onSingleStatusChange(event) {
    const value =
        event && event.detail ? event.detail.value : reportForm.status;
    applyStatusToForm(reportForm, value);
}

function onBatchStatusChange(event) {
    const value = event && event.detail ? event.detail.value : batchForm.status;
    applyStatusToForm(batchForm, value);
}

function onSingleProgressChange(event) {
    const value =
        event && event.detail ? event.detail.value : reportForm.progressText;
    applyProgressToForm(reportForm, value);
}

function onBatchProgressChange(event) {
    const value =
        event && event.detail ? event.detail.value : batchForm.progressText;
    applyProgressToForm(batchForm, value);
}

function openReport(group, part) {
    const norm = normalizeProgress(part.status, part.progress_pct);
    reportForm.orderId = group.order_id;
    reportForm.orderPartId = part.order_part_id || part.id;
    reportForm.orderNo = group.order_no;
    reportForm.partNo = part.part_no;
    reportForm.status = norm.status;
    reportForm.progressText = String(norm.progressPct);
    reportForm.remark = part.remark || "";
    if (reportPopup.value) reportPopup.value.open("bottom");
}

function closeReport() {
    if (reportPopup.value) reportPopup.value.close();
}

function openBatchReport() {
    if (selectedParts.value.length === 0) {
        toast.showToast("请先选择零件");
        return;
    }
    batchForm.status = "in_progress";
    batchForm.progressText = "50";
    batchForm.remark = "";
    if (batchPopup.value) batchPopup.value.open("bottom");
}

function closeBatch() {
    if (batchPopup.value) batchPopup.value.close();
}

function validateProgress(value) {
    const pct = parseNumberInput(value);
    if (pct == null || pct < 0 || pct > 100) {
        toast.showToast("进度请输入 0 到 100");
        return null;
    }
    return pct;
}

async function submitReport() {
    const pct = validateProgress(reportForm.progressText);
    if (pct == null) return;

    const norm = normalizeProgress(reportForm.status, pct);
    submitting.value = true;
    try {
        const res = await processorApi.reportProgress({
            order_id: reportForm.orderId,
            order_part_id: reportForm.orderPartId,
            status: norm.status,
            progress_pct: norm.progressPct,
            remark: reportForm.remark || "",
        });
        if (res.code !== API_CODE_SUCCESS) {
            toast.showErrorToast(res.message || "上报失败");
            return;
        }
        toast.showSuccessToast("进度已更新");
        closeReport();
        refreshList();
    } finally {
        submitting.value = false;
    }
}

async function submitBatch() {
    const pct = validateProgress(batchForm.progressText);
    if (pct == null) return;

    const norm = normalizeProgress(batchForm.status, pct);
    const groupMap = selectedParts.value.reduce((map, item) => {
        const key = String(item.orderId);
        if (!map[key]) map[key] = [];
        map[key].push({
            order_id: item.orderId,
            order_part_id: item.orderPartId,
            status: norm.status,
            progress_pct: norm.progressPct,
            remark: batchForm.remark || "",
        });
        return map;
    }, {});

    submitting.value = true;
    try {
        for (const items of Object.values(groupMap)) {
            const res =
                items.length === 1
                    ? await processorApi.reportProgress(items[0])
                    : await processorApi.batchReportProgress({ items });
            if (res.code !== API_CODE_SUCCESS) {
                toast.showErrorToast(res.message || "批量上报失败");
                return;
            }
        }
        toast.showSuccessToast("批量上报成功");
        clearSelection();
        closeBatch();
        refreshList();
    } finally {
        submitting.value = false;
    }
}

async function initPage(options = {}) {
    const passed = await authGuard(["entrust:progress:list"], ["processor"]);
    pageReady.value = passed;
    routeTarget.value = {
        orderId: String(options.orderId || options.order_id || ""),
        orderNo: String(options.orderNo || options.order_no || ""),
        projectNo: String(options.projectNo || options.project_no || ""),
        moldCode: String(options.moldCode || options.mold_code || ""),
        partNo: String(options.partNo || options.part_no || ""),
        autoOpen: String(options.autoOpen || options.auto_open) === "1",
        attempted: false,
    };
    routeKeyword.value = String(options.keyword || "").trim();
    if (passed) refreshList();
}

onLoad(initPage);
onShow(() => {
    if (pageReady.value) refreshList();
});
</script>

<style scoped>
.page {
    height: calc(100vh - var(--window-top));
    box-sizing: border-box;
    background: #f4f7fb;
}

.progress-paging {
    height: 100%;
}

.panel {
    margin: 0 24rpx;
}

.panel {
    padding: 0;
    border: 0;
    background: transparent;
}

.toolbar-panel {
    padding-top: 20rpx;
    padding-bottom: 14rpx;
    background: #f4f7fb;
}

.list-panel {
    padding-top: 14rpx;
    padding-bottom: 20rpx;
}

.toolbar,
.toolbar-actions,
.order-line,
.order-meta,
.part-head,
.part-progress,
.part-footer,
.sheet-head,
.sheet-actions,
.selected-row {
    display: flex;
    align-items: center;
}

.toolbar {
    justify-content: space-between;
    gap: 16rpx;
    padding: 4rpx 2rpx;
}

.toolbar-main,
.order-main,
.part-main,
.sheet-main {
    flex: 1;
    min-width: 0;
}

.section-title {
    display: block;
    font-size: 30rpx;
    font-weight: 700;
    color: #111827;
}

.selection-text,
.meta-text,
.time-text,
.sheet-subtitle {
    display: block;
    margin-top: 6rpx;
    font-size: 23rpx;
    color: #64748b;
}

.toolbar-actions {
    gap: 12rpx;
}

.batch-btn,
.report-btn,
.sheet-close,
.primary-btn,
.secondary-btn {
    border: 0;
    margin: 0;
    padding: 0;
    border-radius: 16rpx;
}

.batch-btn {
    min-width: 150rpx;
    height: 72rpx;
    padding: 0 22rpx;
    background: #2f7df6;
    color: #ffffff;
    font-size: 24rpx;
    font-weight: 700;
    line-height: 72rpx;
}

.batch-btn[disabled],
.primary-btn[disabled],
.secondary-btn[disabled] {
    opacity: 0.48;
}

.order-collapse {
    overflow: hidden;
    border-radius: 20rpx;
    background: transparent;
}

.order-collapse :deep(.uni-collapse) {
    gap: 16rpx;
    background: transparent;
}

.order-collapse :deep(.uni-collapse-item) {
    overflow: hidden;
    border: 2rpx solid #e2e8f0;
    border-radius: 20rpx;
    background: #f8fafc;
}

.order-collapse :deep(.uni-collapse-item__title) {
    min-height: auto;
    padding: 18rpx 16rpx;
    background: #f8fafc;
}

.order-title {
    width: 100%;
    box-sizing: border-box;
}

.order-line {
    justify-content: space-between;
    gap: 12rpx;
}

.order-no,
.part-no {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
    color: #111827;
}

.order-subtitle,
.part-name,
.remark-text {
    display: block;
    margin-top: 6rpx;
    font-size: 23rpx;
    line-height: 1.45;
    color: #64748b;
}

.percent-pill {
    flex-shrink: 0;
    min-width: 86rpx;
    padding: 8rpx 14rpx;
    border-radius: 999rpx;
    background: #eaf2ff;
    color: #2f7df6;
    font-size: 22rpx;
    font-weight: 800;
    text-align: center;
}

.order-meta {
    gap: 12rpx;
    margin-top: 12rpx;
}

.progress-track {
    height: 14rpx;
    margin-top: 14rpx;
    overflow: hidden;
    border-radius: 999rpx;
    background: #e5ebf3;
}

.progress-track.slim {
    flex: 1;
    height: 12rpx;
    margin-top: 0;
}

.progress-fill {
    height: 100%;
    border-radius: 999rpx;
    background: #2f7df6;
}

.part-list {
    padding: 0 16rpx 30rpx;
}

.part-card {
    margin-top: 14rpx;
    padding: 18rpx;
    border: 2rpx solid #e1e8f0;
    border-radius: 18rpx;
    background: #ffffff;
}

.part-card:last-child {
    /* margin-bottom: 6rpx; */
}

.part-card.selected {
    border-color: #2f7df6;
    background: #f4f8ff;
}

.part-head {
    gap: 12rpx;
}

.part-checkbox {
    width: 48rpx;
    flex-shrink: 0;
}

.part-checkbox :deep(.checklist-group) {
    min-width: 44rpx;
}

.part-checkbox :deep(.checklist-content) {
    display: none;
}

.part-status {
    flex-shrink: 0;
    padding: 7rpx 14rpx;
    border-radius: 999rpx;
    font-size: 22rpx;
    font-weight: 700;
}

.part-status.active {
    background: #fff7ed;
    color: #d97706;
}

.part-status.done {
    background: #eaf7ef;
    color: #159947;
}

.part-status.pending {
    background: #eef2f7;
    color: #64748b;
}

.part-progress {
    gap: 14rpx;
    margin-top: 18rpx;
}

.part-percent {
    width: 72rpx;
    text-align: right;
    font-size: 23rpx;
    font-weight: 700;
    color: #2f7df6;
}

.part-footer {
    justify-content: space-between;
    gap: 12rpx;
    margin-top: 16rpx;
}

.time-text {
    flex: 1;
    min-width: 0;
    margin-top: 0;
}

.report-btn {
    min-width: 128rpx;
    height: 64rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8rpx;
    background: #2f7df6;
    color: #ffffff;
    font-size: 24rpx;
    font-weight: 700;
    line-height: 64rpx;
}

.remark-text {
    margin-top: 14rpx;
    padding: 14rpx;
    border-radius: 14rpx;
    background: #f1f5f9;
}

.sheet {
    max-height: 86vh;
    box-sizing: border-box;
    padding: 28rpx 24rpx calc(26rpx + env(safe-area-inset-bottom));
    border-radius: 28rpx 28rpx 0 0;
    background: #ffffff;
}

.sheet-head {
    justify-content: space-between;
    gap: 16rpx;
}

.sheet-title {
    display: block;
    font-size: 32rpx;
    font-weight: 800;
    color: #111827;
}

.sheet-close {
    width: 64rpx;
    height: 64rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f1f5f9;
}

.field-block {
    margin-top: 22rpx;
}

.label {
    display: block;
    margin-bottom: 12rpx;
    font-size: 24rpx;
    font-weight: 600;
    color: #334155;
}

.required::before {
    content: "* ";
    color: #ef4444;
}

.progress-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
    margin-bottom: 8rpx;
}

.progress-label-row .label {
    margin-bottom: 0;
}

.progress-value {
    flex-shrink: 0;
    min-width: 82rpx;
    padding: 6rpx 14rpx;
    border-radius: 999rpx;
    font-size: 23rpx;
    font-weight: 800;
    text-align: center;
}

.progress-value.active {
    background: #eaf2ff;
    color: #2f7df6;
}

.progress-value.done {
    background: #eaf7ef;
    color: #159947;
}

.progress-value.pending {
    background: #eef2f7;
    color: #64748b;
}

.form-progress {
    padding-top: 2rpx;
}

.form-progress :deep(slider) {
    margin: 0;
}

.selected-scroll {
    width: 100%;
    margin-top: 20rpx;
    white-space: nowrap;
}

.selected-row {
    display: block;
    white-space: nowrap;
}

.selected-chip {
    display: inline-block;
    margin-right: 10rpx;
    padding: 10rpx 16rpx;
    border-radius: 999rpx;
    background: #eef5ff;
    color: #2f7df6;
    font-size: 23rpx;
    font-weight: 700;
}

.primary-btn,
.secondary-btn {
    width: 100%;
    height: 82rpx;
    margin-top: 28rpx;
    font-size: 28rpx;
    font-weight: 800;
    line-height: 82rpx;
}

.primary-btn {
    background: #2f7df6;
    color: #ffffff;
}

.primary-btn.inline,
.secondary-btn {
    flex: 1;
    margin-top: 0;
}

.secondary-btn {
    background: #f1f5f9;
    color: #475569;
}

.sheet-actions {
    gap: 14rpx;
    margin-top: 28rpx;
}

button::after {
    border: none;
}


/* #ifdef APP-PLUS */
.toolbar {
  gap: 0;
}

.toolbar > * + * {
  margin-left: 16rpx;
}

.toolbar-actions {
  gap: 0;
}

.toolbar-actions > * + * {
  margin-left: 12rpx;
}

.order-collapse :deep(.uni-collapse) {
  gap: 0;
}

.order-collapse :deep(.uni-collapse-item + .uni-collapse-item) {
  margin-left: 16rpx;
}

.order-line {
  gap: 0;
}

.order-line > * + * {
  margin-left: 12rpx;
}

.order-meta {
  gap: 0;
}

.order-meta > * + * {
  margin-left: 12rpx;
}

.part-head {
  gap: 0;
}

.part-head > * + * {
  margin-left: 12rpx;
}

.part-progress {
  gap: 0;
}

.part-progress > * + * {
  margin-left: 14rpx;
}

.part-footer {
  gap: 0;
}

.part-footer > * + * {
  margin-left: 12rpx;
}

.report-btn {
  gap: 0;
}

.report-btn > * + * {
  margin-left: 8rpx;
}

.sheet-head {
  gap: 0;
}

.sheet-head > * + * {
  margin-left: 16rpx;
}

.progress-label-row {
  gap: 0;
}

.progress-label-row > * + * {
  margin-left: 16rpx;
}

.sheet-actions {
  gap: 0;
}

.sheet-actions > * + * {
  margin-left: 14rpx;
}
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
