<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多数据了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">用户管理</text>
              <text class="page-subtitle">同步电脑端系统管理用户管理，维护账号、部门、角色、岗位和启停状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>人</text>
            </view>
          </view>

          <view class="dept-filter-card">
            <view class="dept-filter-head">
              <view class="dept-filter-title-wrap">
                <uni-icons type="staff" size="18" color="#2563eb" />
                <text class="dept-filter-title">青岛分公司</text>
              </view>
              <text class="dept-filter-current">{{ currentDeptLabel }}</text>
            </view>
            <scroll-view scroll-x class="dept-filter-scroll" :show-scrollbar="false">
              <view class="dept-filter-list">
                <button
                  v-for="dept in quickDeptOptions"
                  :key="String(dept.id ?? 'all')"
                  :class="isQuickDeptActive(dept.id) ? 'dept-chip active' : 'dept-chip'"
                  @click="selectQuickDept(dept.id)"
                >
                  <uni-icons v-if="isQuickDeptActive(dept.id)" type="checkmarkempty" size="14" color="#ffffff" />
                  <text>{{ dept.shortLabel || dept.label }}</text>
                </button>
              </view>
            </scroll-view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索用户名称/昵称/手机"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>{{ filterButtonText }}</text>
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">用户列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canRemove && selectableRows.length" class="select-all-btn" @click="toggleSelectAll">
              <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
              <text>{{ allSelected ? '取消全选' : '全选' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="personadd" size="32" color="#94a3b8" />
        <text class="empty-title">暂无用户</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="user-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="user-card" @click="openDetail(item)">
          <view class="user-head">
            <button v-if="canRemove && !isAdminUser(item)" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="avatar">
              <text>{{ avatarText(item) }}</text>
            </view>
            <view class="user-main">
              <text class="user-title">{{ displayText(item.nickName || item.userName, '未命名用户') }}</text>
              <text class="user-subtitle">{{ displayText(item.userName) }} · {{ displayText(item.phonenumber, '未维护手机') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.userId) }}</text>
              <text class="metric-label">用户编号</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ deptName(item) }}</text>
              <text class="metric-label">部门</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ sexText(item.sex) }}</text>
              <text class="metric-label">性别</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">角色</text>
              <text class="info-value">{{ displayText(item.roleGroup) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">岗位</text>
              <text class="info-value">{{ displayText(item.postGroup) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">绑定供应商</text>
              <text class="info-value">{{ displayText(item.partnerName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">创建时间</text>
              <text class="info-value">{{ dateTimeText(item.createTime) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.email || item.remark, '暂无邮箱/备注') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button v-if="canViewWorkTime" class="primary-soft-btn mini-btn" @click.stop="openWorkTime(item)">工时</button>
              <button v-if="canEdit && !isAdminUser(item)" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canEdit && !isAdminUser(item)" class="primary-soft-btn mini-btn" @click.stop="openAuthRole(item)">角色</button>
              <button v-if="canEdit && !isAdminUser(item)" class="primary-soft-btn mini-btn" @click.stop="confirmStatusChange(item)">{{ item.status === '0' ? '停用' : '启用' }}</button>
              <button v-if="canResetPwd && !isAdminUser(item)" class="warning-btn mini-btn" @click.stop="openResetPwd(item)">重置</button>
              <button v-if="canRemove && !isAdminUser(item)" class="danger-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd && !selectedIds.length" class="add-fab" @click="openForm()">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <view v-if="selectedIds.length" class="batch-bar">
      <text>已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选用户</text>
            <text class="popup-subtitle">按用户名称、手机号码、状态和部门筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block"><text class="label">用户名称</text><uni-easyinput v-model="queryForm.userName" placeholder="请输入用户名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">手机号码</text><uni-easyinput v-model="queryForm.phonenumber" placeholder="请输入手机号码" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">部门</text>
          <button class="picker-btn" @click="openDeptPicker('filter')">{{ selectedDeptName(queryForm.deptId, '全部部门') }}</button>
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ displayText(detail.nickName || detail.userName, '用户详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.userName) }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-main">
              <text class="overview-title">{{ displayText(detail.nickName || detail.userName) }}</text>
              <text class="overview-desc">{{ deptName(detail) }} · {{ displayText(detail.roleGroup, '未分配角色') }}</text>
            </view>
          </view>
          <view class="detail-grid">
            <view class="detail-item"><text>用户编号</text><text>{{ displayText(detail.userId) }}</text></view>
            <view class="detail-item"><text>用户名称</text><text>{{ displayText(detail.userName) }}</text></view>
            <view class="detail-item"><text>用户昵称</text><text>{{ displayText(detail.nickName) }}</text></view>
            <view class="detail-item"><text>部门</text><text>{{ deptName(detail) }}</text></view>
            <view class="detail-item"><text>手机号码</text><text>{{ displayText(detail.phonenumber) }}</text></view>
            <view class="detail-item"><text>邮箱</text><text>{{ displayText(detail.email) }}</text></view>
            <view class="detail-item"><text>性别</text><text>{{ sexText(detail.sex) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item wide"><text>角色</text><text>{{ displayText(detail.roleGroup) }}</text></view>
            <view class="detail-item wide"><text>岗位</text><text>{{ displayText(detail.postGroup) }}</text></view>
            <view class="detail-item wide"><text>绑定供应商</text><text>{{ displayText(detail.partnerName) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit && !isAdminUser(detail)" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">用户名称、昵称、部门和新增密码为必填</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-grid">
            <view class="field-block"><text class="label required">用户昵称</text><uni-easyinput v-model="form.nickName" placeholder="请输入用户昵称" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label required">用户名称</text><uni-easyinput v-model="form.userName" placeholder="请输入用户名称" :disabled="Boolean(editingId)" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view v-if="!editingId" class="field-block"><text class="label required">用户密码</text><uni-easyinput v-model="form.password" type="password" placeholder="请输入用户密码" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block">
            <text class="label required">归属部门</text>
            <button class="picker-btn" @click="openDeptPicker('form')">{{ selectedDeptName(form.deptId, '请选择归属部门') }}</button>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">手机号码</text><uni-easyinput v-model="form.phonenumber" placeholder="请输入手机号码" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">邮箱</text><uni-easyinput v-model="form.email" placeholder="请输入邮箱" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">用户性别</text><uni-data-checkbox v-model="form.sex" mode="button" :localdata="sexOptions" selected-color="#2f7df6" /></view>
            <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="form.status" mode="button" :localdata="formStatusOptions" selected-color="#2f7df6" /></view>
          </view>
          <view class="field-block">
            <text class="label">角色</text>
            <uni-data-checkbox v-model="form.roleIds" multiple mode="button" :localdata="roleCheckboxOptions" selected-color="#2f7df6" @change="handleRoleChange" />
          </view>
          <view class="field-block">
            <text class="label">岗位</text>
            <uni-data-checkbox v-model="form.postIds" multiple mode="button" :localdata="postCheckboxOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">绑定单位ID</text><uni-easyinput v-model="form.partnerId" type="number" placeholder="供应商/加工方ID" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">绑定单位名称</text><uni-easyinput v-model="form.partnerName" placeholder="供应商/加工方名称" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="deptPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel dept-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择部门</text>
            <text class="popup-subtitle">部门树已展开为移动端列表</text>
          </view>
          <button class="popup-close" @click="closeDeptPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="dept-scroll">
          <button class="dept-row dept-root-row" @click="selectDept(filterRootDeptId)">
            <text>{{ deptPickerTarget === 'form' ? '全部部门' : `${qingdaoDeptLabel}（全部）` }}</text>
          </button>
          <button v-for="dept in pickerDeptOptions" :key="dept.id" class="dept-row" :style="{ paddingLeft: `${24 + dept.level * 28}rpx` }" @click="selectDept(dept.id)">
            <text>{{ dept.label }}</text>
          </button>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="passwordPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">重置密码</text>
            <text class="popup-subtitle">{{ resetTarget.userName || '-' }}</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeResetPwd">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block"><text class="label required">新密码</text><uni-easyinput v-model="resetPassword" type="password" placeholder="5-20位，不能包含非法字符" :input-border="false" :styles="inputStyles" /></view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeResetPwd">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitResetPwd">确认重置</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="authRolePopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel auth-role-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">分配角色</text>
            <text class="popup-subtitle">{{ displayText(authRoleUser.nickName || authRoleUser.userName, '-') }} · {{ selectedAuthRoleText }}</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeAuthRole">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="auth-role-scroll">
          <view v-if="authRoleLoading" class="work-time-state">加载中...</view>
          <view v-else-if="!authRoleOptions.length" class="work-time-state">暂无可分配角色</view>
          <view v-else class="auth-role-list">
            <button
              v-for="role in authRoleOptions"
              :key="role.roleId"
              :class="authRoleItemClass(role)"
              :disabled="!isRoleSelectable(role)"
              @click="toggleAuthRole(role)"
            >
              <view class="auth-role-check">
                <uni-icons v-if="isAuthRoleSelected(role)" type="checkmarkempty" size="16" color="#ffffff" />
              </view>
              <view class="auth-role-copy">
                <text class="auth-role-name">{{ displayText(role.roleName, '未命名角色') }}</text>
                <text class="auth-role-key">{{ displayText(role.roleKey, '无权限字符') }}</text>
              </view>
              <text :class="String(role.status) === '0' ? 'role-status enabled' : 'role-status disabled'">{{ String(role.status) === '0' ? '正常' : '停用' }}</text>
            </button>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeAuthRole">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting || authRoleLoading" @click="submitAuthRole">{{ submitting ? '提交中...' : '提交' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="workTimePopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel work-time-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">工作时间维护</text>
            <text class="popup-subtitle">{{ displayText(currentWorkUser.nickName || currentWorkUser.userName, '-') }}</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeWorkTime">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="work-time-toolbar">
          <button v-if="canEdit" class="primary-btn work-time-add-btn" @click="openWorkTimeForm()">
            <uni-icons type="plusempty" size="16" color="#ffffff" />
            <text>新增</text>
          </button>
          <text class="work-time-count">共 {{ userWorkTimeList.length }} 条</text>
        </view>
        <scroll-view scroll-y class="work-time-scroll">
          <view v-if="workTimeLoading" class="work-time-state">加载中...</view>
          <view v-else-if="!userWorkTimeList.length" class="work-time-state">暂无工作时间</view>
          <view v-else class="work-time-list">
            <view v-for="item in userWorkTimeList" :key="item.id || workTimeKey(item)" class="work-time-card">
              <view class="work-time-card-head">
                <view>
                  <text class="work-time-title">{{ displayText(item.shiftType, '未设置班次') }}</text>
                  <text class="work-time-date">{{ displayDateRange(item) }}</text>
                </view>
                <view :class="statusClass(item.status)">
                  <text>{{ statusText(item.status) }}</text>
                </view>
              </view>
              <view class="work-time-range">
                <text>{{ displayText(item.startTime) }}</text>
                <text>至</text>
                <text>{{ displayText(item.endTime) }}</text>
              </view>
              <text class="work-time-remark">{{ displayText(item.remark, '暂无备注') }}</text>
              <view v-if="canEdit" class="work-time-actions">
                <button class="primary-soft-btn mini-btn" @click="openWorkTimeForm(item)">修改</button>
                <button class="danger-btn mini-btn" @click="confirmDeleteWorkTime(item)">删除</button>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="workTimeFormPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ workTimeFormTitle }}</text>
            <text class="popup-subtitle">维护工作日期、班次、开始结束时间和状态</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeWorkTimeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label required">班次类型</text>
            <uni-data-checkbox v-model="workTimeForm.shiftType" mode="button" :localdata="shiftTypeOptions" selected-color="#2f7df6" @change="onShiftTypeCheckboxChange" />
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label required">工作日期</text><uni-datetime-picker v-model="workTimeForm.workDate" type="date" :clear-icon="false" @change="handleWorkDateChange" /></view>
            <view class="field-block"><text class="label">结束日期</text><uni-datetime-picker v-model="workTimeForm.endDate" type="date" :clear-icon="true" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label required">开始时间</text>
              <picker mode="time" :value="timePickerValue(workTimeForm.startTime)" @change="handleStartTimeChange">
                <view class="picker-btn time-picker-btn">{{ displayText(workTimeForm.startTime, '请选择开始时间') }}</view>
              </picker>
            </view>
            <view class="field-block">
              <text class="label required">结束时间</text>
              <picker mode="time" :value="timePickerValue(workTimeForm.endTime)" @change="handleEndTimeChange">
                <view class="picker-btn time-picker-btn">{{ displayText(workTimeForm.endTime, '请选择结束时间') }}</view>
              </picker>
            </view>
          </view>
          <view class="field-block">
            <text class="label">状态</text>
            <uni-data-checkbox v-model="workTimeForm.status" mode="button" :localdata="formStatusOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="workTimeForm.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeWorkTimeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitWorkTimeForm">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="confirmPopup" type="center" background-color="transparent">
      <view class="confirm-dialog">
        <text class="confirm-title">{{ confirmState.title }}</text>
        <text class="confirm-desc">{{ confirmState.desc }}</text>
        <view class="confirm-actions">
          <button class="confirm-cancel-btn" @click="closeConfirm">取消</button>
          <button class="confirm-danger-btn" @click="submitConfirm">确认</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { userApi } from '../api/system/user'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['system:user:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const deptPopup = ref(null)
const passwordPopup = ref(null)
const authRolePopup = ref(null)
const workTimePopup = ref(null)
const workTimeFormPopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const submitting = ref(false)
const pagingRows = ref([])
const rows = ref([])
const selectedIds = ref([])
const total = ref(0)
const keyword = ref('')
const detail = ref({})
const editingId = ref(null)
const deptOptions = ref([])
const postOptions = ref([])
const roleOptions = ref([])
const deptPickerTarget = ref('filter')
const resetTarget = ref({})
const resetPassword = ref('')
const authRoleUser = ref({})
const authRoleOptions = ref([])
const authRoleIds = ref([])
const authRoleLoading = ref(false)
const currentWorkUser = ref({})
const userWorkTimeList = ref([])
const workTimeLoading = ref(false)
const confirmState = reactive({ title: '', desc: '', action: null })

const queryForm = reactive({ userName: '', phonenumber: '', status: '', deptId: undefined })
const form = reactive(defaultForm())
const workTimeForm = reactive(defaultWorkTimeForm())

const statusOptions = [
  { text: '全部', value: '' },
  { text: '正常', value: '0' },
  { text: '停用', value: '1' },
]
const formStatusOptions = statusOptions.filter((item) => item.value !== '')
const sexOptions = [
  { text: '男', value: '0' },
  { text: '女', value: '1' },
  { text: '未知', value: '2' },
]
const shiftTypeOptions = [
  { text: '白班', value: '白班' },
  { text: '夜班', value: '夜班' },
  { text: '加班', value: '加班' },
]
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }

const canAdd = computed(() => hasAnyPermission(['system:user:add']))
const canEdit = computed(() => hasAnyPermission(['system:user:edit']))
const canRemove = computed(() => hasAnyPermission(['system:user:remove']))
const canViewWorkTime = computed(() => hasAnyPermission(['system:user:query']))
const canResetPwd = computed(() => hasAnyPermission(['system:user:resetPwd']))
const formTitle = computed(() => editingId.value ? '编辑用户' : '新增用户')
const workTimeFormTitle = computed(() => workTimeForm.id ? '修改工作时间' : '新增工作时间')
const selectedAuthRoleText = computed(() => `已选 ${authRoleIds.value.length} 个角色`)
const selectableRows = computed(() => rows.value.filter((item) => item?.userId && !isAdminUser(item)))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(item.userId)))
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => {
    if (!hasText(queryForm[key])) return
    if (key === 'deptId' && String(queryForm.deptId) === String(qingdaoDeptId.value)) return
    count += 1
  })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `${currentDeptLabel.value} · 共 ${total.value || rows.value.length} 个用户`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const flatDeptOptions = computed(() => flattenDept(deptOptions.value))
const qingdaoDept = computed(() => findDeptByLabel(deptOptions.value, '青岛分公司'))
const qingdaoDeptId = computed(() => qingdaoDept.value?.id)
const qingdaoDeptLabel = computed(() => qingdaoDept.value?.label || '青岛分公司')
const qingdaoChildOptions = computed(() => flattenDept(qingdaoDept.value?.children || []))
const quickDeptOptions = computed(() => {
  if (!qingdaoDept.value) return [{ id: undefined, label: '全部部门', shortLabel: '全部' }]
  return [
    { id: qingdaoDeptId.value, label: qingdaoDeptLabel.value, shortLabel: '全部' },
    ...(qingdaoDept.value.children || []).map((item) => ({
      id: item.id,
      label: item.label || item.deptName || item.dept_name || '未命名部门',
    })),
  ]
})
const pickerDeptOptions = computed(() => deptPickerTarget.value === 'form' ? flatDeptOptions.value : qingdaoChildOptions.value)
const filterRootDeptId = computed(() => deptPickerTarget.value === 'form' ? undefined : qingdaoDeptId.value)
const currentDeptLabel = computed(() => selectedDeptName(queryForm.deptId, qingdaoDept.value ? qingdaoDeptLabel.value : '全部部门'))
const roleCheckboxOptions = computed(() => roleOptions.value.filter((item) => String(item.status ?? '0') !== '1').map((item) => ({ text: item.roleName, value: item.roleId })))
const postCheckboxOptions = computed(() => postOptions.value.filter((item) => String(item.status ?? '0') !== '1').map((item) => ({ text: item.postName, value: item.postId })))

function defaultForm() {
  return {
    userId: undefined,
    deptId: undefined,
    userName: '',
    nickName: '',
    password: '',
    phonenumber: '',
    email: '',
    partnerId: '',
    partnerName: '',
    sex: '2',
    status: '0',
    remark: '',
    postIds: [],
    roleIds: [],
  }
}

function defaultWorkTimeForm() {
  return {
    id: undefined,
    userId: undefined,
    workDate: '',
    endDate: '',
    startTime: '08:00:00',
    endTime: '18:00:00',
    shiftType: '白班',
    status: '0',
    remark: '',
  }
}

function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function dateTimeText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function statusText(value) { return String(value) === '0' ? '正常' : String(value) === '1' ? '停用' : displayText(value) }
function sexText(value) { return String(value) === '0' ? '男' : String(value) === '1' ? '女' : '未知' }
function statusClass(value) { return String(value) === '0' ? 'status-pill status-success' : 'status-pill status-warning' }
function overviewClass(value) { return String(value) === '0' ? 'overview-card status-success' : 'overview-card status-warning' }
function isAdminUser(item = {}) { return Number(item.userId) === 1 || item.admin === true }
function avatarText(item = {}) { return displayText(item.nickName || item.userName, '用').slice(0, 1) }
function deptName(item = {}) { return displayText(item.dept?.deptName || item.deptName) }
function rowKey(item, index) { return item.userId || item.userName || String(index) }
function workTimeKey(item = {}) { return [item.userId, item.workDate, item.endDate, item.startTime, item.endTime, item.shiftType].filter(Boolean).join('-') }
function displayDateRange(item = {}) {
  const start = displayText(item.workDate)
  const end = item.endDate || item.workDate
  return end && end !== item.workDate ? `${start} 至 ${end}` : start
}

function normalizeUser(row = {}) {
  return {
    ...row,
    userId: row.userId ?? row.user_id,
    deptId: row.deptId ?? row.dept_id,
    userName: row.userName ?? row.user_name,
    nickName: row.nickName ?? row.nick_name,
    partnerId: row.partnerId ?? row.partner_id,
    partnerName: row.partnerName ?? row.partner_name,
    phonenumber: row.phonenumber,
    email: row.email,
    sex: row.sex,
    status: String(row.status ?? '0'),
    createTime: row.createTime ?? row.create_time,
    remark: row.remark,
    roleGroup: row.roleGroup ?? row.role_group,
    postGroup: row.postGroup ?? row.post_group,
    dept: row.dept,
    admin: row.admin,
  }
}

function normalizeWorkTime(row = {}) {
  return {
    ...row,
    id: row.id ?? row.workTimeId ?? row.work_time_id,
    userId: row.userId ?? row.user_id,
    workDate: row.workDate ?? row.work_date,
    endDate: row.endDate ?? row.end_date,
    startTime: normalizeTimeText(row.startTime ?? row.start_time),
    endTime: normalizeTimeText(row.endTime ?? row.end_time),
    shiftType: row.shiftType ?? row.shift_type,
    status: String(row.status ?? '0'),
    remark: row.remark,
  }
}

function normalizeRole(row = {}) {
  const flag = row.flag ?? row.checked ?? row.selected ?? row.isSelected ?? row.is_selected
  return {
    ...row,
    roleId: row.roleId ?? row.role_id,
    roleName: row.roleName ?? row.role_name,
    roleKey: row.roleKey ?? row.role_key,
    status: String(row.status ?? '0'),
    createTime: row.createTime ?? row.create_time,
    flag: flag === true || flag === 1 || String(flag).toLowerCase() === 'true' || String(flag) === '1',
  }
}

function firstArray(...values) {
  return values.find((value) => Array.isArray(value)) || []
}

function authRolePayload(response = {}) {
  const data = response.data && typeof response.data === 'object' ? response.data : {}
  return {
    user: response.user || response.userInfo || response.user_info || data.user || data.userInfo || data.user_info || {},
    roles: firstArray(
      response.roles,
      response.roleList,
      response.role_list,
      data.roles,
      data.roleList,
      data.role_list,
      data.rows,
      data.list
    ),
  }
}

function normalizeTimeText(value) {
  const text = trimText(value)
  if (!text) return ''
  const time = text.includes('T') ? text.split('T').pop() : text.split(' ').pop()
  return time.length === 5 ? `${time}:00` : time.slice(0, 8)
}

function flattenDept(list = [], level = 0) {
  return (Array.isArray(list) ? list : []).flatMap((item) => [
    { id: item.id, label: item.label || item.deptName || item.dept_name, level },
    ...flattenDept(item.children || [], level + 1),
  ])
}

function findDeptByLabel(list = [], target = '') {
  for (const item of Array.isArray(list) ? list : []) {
    const label = item.label || item.deptName || item.dept_name || ''
    if (trimText(label) === target) return item
    const child = findDeptByLabel(item.children || [], target)
    if (child) return child
  }
  return null
}

function selectedDeptName(id, fallback) {
  if (!id) return fallback
  return flatDeptOptions.value.find((item) => String(item.id) === String(id))?.label || fallback
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^1[3-9]\d{2,}/.test(text)) query.phonenumber = text
    else query.userName = text
  }
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) query[key] = queryForm[key] })
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await userApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载用户列表失败')
      toast.showErrorToast(response.message || '加载用户列表失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeUser)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载用户列表失败')
    toast.showErrorToast(error?.message || '加载用户列表失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  selectedIds.value = selectedIds.value.filter((id) => list.some((item) => item.userId === id))
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(pageList, noMore); return }
  paging.value?.completeByTotal?.(pageList, totalCount)
}
function completePagingError(message) { rows.value = []; total.value = 0; pagingRows.value = []; paging.value?.completeByError?.(message) }
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() { keyword.value = ''; Object.assign(queryForm, { userName: '', phonenumber: '', status: '', deptId: qingdaoDeptId.value }); closeFilter(); refreshList() }
function isQuickDeptActive(id) { return String(queryForm.deptId ?? '') === String(id ?? '') }
function selectQuickDept(id) {
  if (isQuickDeptActive(id) || loading.value) return
  queryForm.deptId = id
  selectedIds.value = []
  refreshList()
}
function isSelected(item = {}) { return selectedIds.value.includes(item.userId) }
function toggleSelection(item = {}) { if (!item.userId || isAdminUser(item)) return; selectedIds.value = isSelected(item) ? selectedIds.value.filter((id) => id !== item.userId) : [...selectedIds.value, item.userId] }
function toggleSelectAll() { const ids = selectableRows.value.map((item) => item.userId); selectedIds.value = allSelected.value ? selectedIds.value.filter((id) => !ids.includes(id)) : Array.from(new Set([...selectedIds.value, ...ids])) }
function clearSelection() { selectedIds.value = [] }

function openDetail(row = {}) { detail.value = normalizeUser(row); detailPopup.value?.open?.('bottom') }
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
function editFromDetail() { const row = detail.value; closeDetail(); openForm(row) }

async function loadOptions(userId = '') {
  const response = await userApi.detail(userId)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载用户选项失败')
    return null
  }
  postOptions.value = response.posts || []
  roleOptions.value = response.roles || []
  return response
}

function resetForm() { Object.assign(form, defaultForm()) }
async function openForm(row) {
  resetForm()
  editingId.value = row?.userId || null
  const response = await loadOptions(editingId.value || '')
  if (!response) return
  if (editingId.value) {
    Object.assign(form, { ...defaultForm(), ...normalizeUser(response.data || row), password: '', postIds: response.postIds || [], roleIds: response.roleIds || [] })
  }
  formPopup.value?.open?.('bottom')
}
function closeForm() { if (!submitting.value) formPopup.value?.close?.() }
function handleRoleChange() {}

function buildPayload() {
  const payload = {
    ...form,
    partnerId: hasText(form.partnerId) ? Number(form.partnerId) : undefined,
    roleIds: Array.isArray(form.roleIds) ? form.roleIds.map(Number).filter(Boolean) : [],
    postIds: Array.isArray(form.postIds) ? form.postIds.map(Number).filter(Boolean) : [],
  }
  if (editingId.value) {
    payload.userId = editingId.value
    delete payload.password
  }
  return payload
}

function validPassword(value) { return /^.{5,20}$/.test(value) && !/[<>"'|\\]/.test(value) }
async function submitForm() {
  if (!hasText(form.userName) || !hasText(form.nickName) || !form.deptId || (!editingId.value && !validPassword(form.password))) {
    toast.showToast('请填写用户名称、昵称、部门和有效密码')
    return
  }
  submitting.value = true
  try {
    const response = editingId.value ? await userApi.update(buildPayload()) : await userApi.add(buildPayload())
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存用户失败')
      return
    }
    toast.showSuccessToast(editingId.value ? '用户已修改' : '用户已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}

function openDeptPicker(target) { deptPickerTarget.value = target; deptPopup.value?.open?.('bottom') }
function closeDeptPicker() { deptPopup.value?.close?.() }
function selectDept(id) {
  if (deptPickerTarget.value === 'form') form.deptId = id
  else queryForm.deptId = id
  closeDeptPicker()
}

function openResetPwd(row = {}) { resetTarget.value = normalizeUser(row); resetPassword.value = ''; passwordPopup.value?.open?.('bottom') }
function closeResetPwd() { if (!submitting.value) passwordPopup.value?.close?.() }
async function submitResetPwd() {
  if (!resetTarget.value?.userId || !validPassword(resetPassword.value)) {
    toast.showToast('请输入5-20位有效密码')
    return
  }
  submitting.value = true
  try {
    const response = await userApi.resetPassword(resetTarget.value.userId, resetPassword.value)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '重置密码失败')
      return
    }
    toast.showSuccessToast('密码已重置')
    passwordPopup.value?.close?.()
  } finally {
    submitting.value = false
  }
}

function isRoleSelectable(role = {}) { return String(role.status ?? '0') === '0' }
function isAuthRoleSelected(role = {}) { return authRoleIds.value.includes(Number(role.roleId)) }
function authRoleItemClass(role = {}) {
  return [
    'auth-role-item',
    isAuthRoleSelected(role) ? 'selected' : '',
    isRoleSelectable(role) ? '' : 'disabled',
  ].filter(Boolean).join(' ')
}

async function openAuthRole(row = {}) {
  const user = normalizeUser(row)
  if (!user.userId || isAdminUser(user)) return
  authRoleUser.value = user
  authRoleOptions.value = []
  authRoleIds.value = []
  authRoleLoading.value = true
  authRolePopup.value?.open?.('bottom')
  try {
    const response = await userApi.authRole(user.userId)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载授权角色失败')
      return
    }
    const payload = authRolePayload(response)
    authRoleUser.value = normalizeUser(payload.user || user)
    authRoleOptions.value = payload.roles.map(normalizeRole)
    authRoleIds.value = authRoleOptions.value
      .filter((role) => role.flag && isRoleSelectable(role))
      .map((role) => Number(role.roleId))
      .filter(Boolean)
  } finally {
    authRoleLoading.value = false
  }
}

function closeAuthRole() {
  if (!submitting.value) authRolePopup.value?.close?.()
}

function toggleAuthRole(role = {}) {
  if (!isRoleSelectable(role)) return
  const roleId = Number(role.roleId)
  if (!roleId) return
  authRoleIds.value = isAuthRoleSelected(role)
    ? authRoleIds.value.filter((id) => id !== roleId)
    : [...authRoleIds.value, roleId]
}

async function submitAuthRole() {
  if (!authRoleUser.value?.userId) {
    toast.showToast('缺少用户信息')
    return
  }
  submitting.value = true
  try {
    const roleIds = authRoleIds.value.join(',')
    const response = await userApi.updateAuthRole({ userId: authRoleUser.value.userId, roleIds })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '授权角色失败')
      return
    }
    toast.showSuccessToast('授权成功')
    authRolePopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}

function resetWorkTimeForm() { Object.assign(workTimeForm, defaultWorkTimeForm()) }

async function loadUserWorkTime(userId) {
  if (!userId) return
  workTimeLoading.value = true
  try {
    const response = await userApi.listWorkTime(userId)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载工作时间失败')
      userWorkTimeList.value = []
      return
    }
    userWorkTimeList.value = (Array.isArray(response.data) ? response.data : []).map(normalizeWorkTime)
  } finally {
    workTimeLoading.value = false
  }
}

function openWorkTime(row = {}) {
  currentWorkUser.value = normalizeUser(row)
  userWorkTimeList.value = []
  workTimePopup.value?.open?.('bottom')
  loadUserWorkTime(currentWorkUser.value.userId)
}

function closeWorkTime() {
  if (submitting.value) return
  workTimePopup.value?.close?.()
}

function openWorkTimeForm(row) {
  if (!currentWorkUser.value?.userId) {
    toast.showToast('请先选择用户')
    return
  }
  resetWorkTimeForm()
  if (row?.id) {
    Object.assign(workTimeForm, { ...defaultWorkTimeForm(), ...normalizeWorkTime(row) })
  } else {
    workTimeForm.userId = currentWorkUser.value.userId
    handleShiftTypeChange(workTimeForm.shiftType)
  }
  workTimeFormPopup.value?.open?.('bottom')
}

function closeWorkTimeForm() {
  if (!submitting.value) workTimeFormPopup.value?.close?.()
}

function getNextDateText(dateText) {
  if (!dateText) return ''
  const date = new Date(`${dateText}T00:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  date.setDate(date.getDate() + 1)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function onShiftTypeCheckboxChange(event = {}) {
  handleShiftTypeChange(event.detail?.value ?? workTimeForm.shiftType)
}

function handleShiftTypeChange(shiftType) {
  if (shiftType === '夜班') {
    workTimeForm.startTime = '20:00:00'
    workTimeForm.endTime = '08:00:00'
    workTimeForm.endDate = getNextDateText(workTimeForm.workDate)
    return
  }
  if (shiftType === '加班') {
    workTimeForm.startTime = '18:00:00'
    workTimeForm.endTime = '21:00:00'
    workTimeForm.endDate = workTimeForm.workDate
    return
  }
  workTimeForm.startTime = '08:00:00'
  workTimeForm.endTime = '18:00:00'
  workTimeForm.endDate = workTimeForm.workDate
}

function timePickerValue(value) {
  const time = normalizeTimeText(value)
  return time ? time.slice(0, 5) : ''
}

function timePickerResult(event = {}) {
  const value = trimText(event.detail?.value)
  return value ? `${value}:00` : ''
}

function handleStartTimeChange(event) {
  workTimeForm.startTime = timePickerResult(event)
}

function handleEndTimeChange(event) {
  workTimeForm.endTime = timePickerResult(event)
}

function handleWorkDateChange(workDate) {
  if (workTimeForm.shiftType === '夜班') {
    workTimeForm.endDate = getNextDateText(workDate)
    return
  }
  if (!workTimeForm.endDate || workTimeForm.endDate < workDate) {
    workTimeForm.endDate = workDate
  }
}

function buildWorkTimePayload() {
  return {
    ...workTimeForm,
    userId: workTimeForm.userId || currentWorkUser.value.userId,
    startTime: normalizeTimeText(workTimeForm.startTime),
    endTime: normalizeTimeText(workTimeForm.endTime),
    endDate: workTimeForm.endDate || workTimeForm.workDate,
  }
}

function validateWorkTimeForm() {
  if (!workTimeForm.userId && !currentWorkUser.value?.userId) return '缺少用户信息'
  if (!hasText(workTimeForm.shiftType)) return '请选择班次类型'
  if (!hasText(workTimeForm.workDate)) return '请选择工作日期'
  if (!hasText(workTimeForm.startTime) || !hasText(workTimeForm.endTime)) return '请选择开始和结束时间'
  if (workTimeForm.endDate && workTimeForm.endDate < workTimeForm.workDate) return '结束日期不能早于工作日期'
  return ''
}

async function submitWorkTimeForm() {
  const message = validateWorkTimeForm()
  if (message) {
    toast.showToast(message)
    return
  }
  submitting.value = true
  try {
    const payload = buildWorkTimePayload()
    const response = payload.id ? await userApi.updateWorkTime(payload) : await userApi.addWorkTime(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存工作时间失败')
      return
    }
    toast.showSuccessToast(payload.id ? '工作时间已修改' : '工作时间已新增')
    workTimeFormPopup.value?.close?.()
    loadUserWorkTime(currentWorkUser.value.userId)
  } finally {
    submitting.value = false
  }
}

function confirmDeleteWorkTime(row = {}) {
  if (!row.id) return
  openConfirm('删除工作时间', '确认删除这条工作时间记录吗？', async () => {
    const response = await userApi.removeWorkTime(row.id)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '删除工作时间失败')
      return
    }
    toast.showSuccessToast('工作时间已删除')
    loadUserWorkTime(currentWorkUser.value.userId)
  })
}

function openConfirm(title, desc, action) { confirmState.title = title; confirmState.desc = desc; confirmState.action = action; confirmPopup.value?.open?.('center') }
function closeConfirm() { confirmPopup.value?.close?.(); confirmState.action = null }
async function submitConfirm() { const action = confirmState.action; if (!action || submitting.value) return; submitting.value = true; try { await action(); closeConfirm() } finally { submitting.value = false } }
function confirmDelete(item = {}) {
  if (!item.userId || isAdminUser(item)) return
  openConfirm('删除用户', `确认删除“${displayText(item.userName)}”吗？删除后不可恢复。`, async () => {
    const response = await userApi.remove(String(item.userId))
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '删除用户失败'); return }
    toast.showSuccessToast('用户已删除')
    selectedIds.value = selectedIds.value.filter((id) => id !== item.userId)
    refreshList()
  })
}

function confirmStatusChange(item = {}) {
  if (!item.userId || isAdminUser(item)) return
  const nextStatus = item.status === '0' ? '1' : '0'
  const actionText = nextStatus === '0' ? '启用' : '停用'
  openConfirm(`${actionText}用户`, `确认要${actionText}“${displayText(item.userName)}”吗？`, async () => {
    const response = await userApi.changeStatus(item.userId, nextStatus)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || `${actionText}用户失败`)
      return
    }
    toast.showSuccessToast(`${actionText}成功`)
    item.status = nextStatus
  })
}

function confirmBatchDelete() {
  if (!selectedIds.value.length) { toast.showToast('请先选择用户'); return }
  const ids = selectedIds.value.slice()
  openConfirm('批量删除用户', `确认删除已选 ${ids.length} 个用户吗？删除后不可恢复。`, async () => {
    const response = await userApi.remove(ids.join(','))
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '批量删除失败'); return }
    toast.showSuccessToast('已批量删除')
    clearSelection()
    refreshList()
  })
}

async function loadDeptTree() {
  const response = await userApi.deptTree()
  if (response.code === API_CODE_SUCCESS) {
    deptOptions.value = response.data || []
    if (qingdaoDeptId.value != null && queryForm.deptId == null) queryForm.deptId = qingdaoDeptId.value
  }
}

async function initPage() {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  initialized.value = true
  await loadDeptTree()
  refreshList()
}

onLoad(initPage)
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.user-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.user-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.dept-filter-card { margin-top:18rpx; padding:20rpx 0; background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); overflow:hidden; }
.dept-filter-head { padding:0 20rpx 16rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.dept-filter-title-wrap { min-width:0; display:flex; align-items:center; gap:10rpx; }
.dept-filter-title { color:#0f172a; font-size:27rpx; line-height:1.3; font-weight:900; }
.dept-filter-current { max-width:300rpx; color:#64748b; font-size:22rpx; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.dept-filter-scroll { width:100%; white-space:nowrap; }
.dept-filter-list { width:max-content; min-width:100%; padding:0 20rpx; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.dept-chip { flex-shrink:0; min-width:104rpx; height:62rpx; margin:0; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; color:#475569; font-size:24rpx; line-height:1; font-weight:800; display:flex; align-items:center; justify-content:center; gap:6rpx; box-sizing:border-box; }
.dept-chip::after { border:0; }
.dept-chip.active { border-color:#2563eb; background:#2563eb; color:#fff; box-shadow:0 8rpx 18rpx rgba(37,99,235,.2); }
.query-toolbar,.list-head,.user-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card,.batch-bar,.confirm-actions { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.danger-btn,.select-all-btn,.select-dot,.batch-btn,.confirm-cancel-btn,.confirm-danger-btn,.picker-btn,.dept-row,.add-fab { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.user-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.user-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.user-card { padding:22rpx; }
.user-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.avatar { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:27rpx; font-weight:900; }
.user-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.select-dot { flex-shrink:0; width:42rpx; height:42rpx; min-height:0; margin-top:8rpx; border-radius:50%; background:#fff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.status-pill { flex-shrink:0; max-width:140rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.warning-btn { background:#fff7ed; color:#f97316; border:2rpx solid #fed7aa; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 34rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; align-items:center; gap:14rpx; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); box-sizing:border-box; }
.batch-bar text { flex:1; min-width:0; font-size:25rpx; font-weight:900; }
.batch-btn { min-width:112rpx; height:58rpx; border-radius:16rpx; font-size:23rpx; font-weight:900; color:#fff; }
.batch-btn.ghost { background:rgba(255,255,255,.14); }
.batch-btn.danger { background:#dc2626; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.picker-btn { width:100%; min-height:72rpx; padding:0 20rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#0f172a; font-size:25rpx; text-align:left; box-sizing:border-box; display:flex; align-items:center; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.form-panel,.dept-panel { min-height:72vh; }
.detail-scroll,.form-scroll,.dept-scroll { max-height:66vh; }
.auth-role-panel { min-height:72vh; }
.auth-role-scroll { max-height:62vh; }
.auth-role-list { display:flex; flex-direction:column; gap:14rpx; }
.auth-role-item { width:100%; min-height:102rpx; padding:18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #e2e8f0; display:flex; align-items:center; gap:16rpx; text-align:left; box-sizing:border-box; }
.auth-role-item.selected { background:#eff6ff; border-color:#93c5fd; }
.auth-role-item.disabled { opacity:.56; }
.auth-role-check { flex-shrink:0; width:42rpx; height:42rpx; border-radius:50%; background:#fff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.auth-role-item.selected .auth-role-check { background:#2563eb; border-color:#2563eb; }
.auth-role-copy { flex:1; min-width:0; display:flex; flex-direction:column; }
.auth-role-name { color:#0f172a; font-size:27rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.auth-role-key { margin-top:8rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.role-status { flex-shrink:0; min-width:72rpx; height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; font-size:21rpx; font-weight:900; box-sizing:border-box; }
.role-status.enabled { background:#ecfdf5; color:#16a34a; border:2rpx solid #bbf7d0; }
.role-status.disabled { background:#f1f5f9; color:#64748b; border:2rpx solid #e2e8f0; }
.work-time-panel { min-height:72vh; }
.work-time-toolbar { display:flex; align-items:center; justify-content:space-between; gap:16rpx; margin-bottom:18rpx; }
.work-time-add-btn { min-width:132rpx; height:64rpx; padding:0 20rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:900; }
.work-time-count { color:#64748b; font-size:23rpx; font-weight:800; }
.work-time-scroll { max-height:62vh; }
.work-time-state { min-height:240rpx; display:flex; align-items:center; justify-content:center; color:#64748b; font-size:25rpx; }
.work-time-list { display:flex; flex-direction:column; gap:14rpx; }
.work-time-card { padding:20rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #e2e8f0; }
.work-time-card-head,.work-time-range,.work-time-actions { display:flex; align-items:center; }
.work-time-card-head { justify-content:space-between; gap:14rpx; }
.work-time-title { display:block; color:#0f172a; font-size:29rpx; line-height:1.3; font-weight:900; }
.work-time-date { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.35; }
.work-time-range { margin-top:18rpx; min-height:66rpx; padding:0 18rpx; border-radius:16rpx; background:#fff; border:2rpx solid #edf2f7; justify-content:center; gap:16rpx; color:#0f172a; font-size:28rpx; font-weight:900; }
.work-time-range text:nth-child(2) { color:#94a3b8; font-size:22rpx; font-weight:800; }
.work-time-remark { display:block; margin-top:14rpx; color:#64748b; font-size:23rpx; line-height:1.45; word-break:break-all; }
.work-time-actions { justify-content:flex-end; gap:10rpx; margin-top:16rpx; }
.overview-card { padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; align-items:center; }
.overview-title { display:block; font-size:31rpx; line-height:1.25; font-weight:900; color:#0f172a; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item.wide { grid-column:1 / -1; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.dept-row { width:100%; min-height:76rpx; padding:0 24rpx; background:#fff; border-bottom:2rpx solid #eef2f7; color:#0f172a; font-size:26rpx; font-weight:800; text-align:left; display:flex; align-items:center; box-sizing:border-box; }
.dept-root-row { color:#2563eb; background:#eff6ff; }
.confirm-dialog { width:620rpx; padding:34rpx 30rpx 26rpx; border-radius:24rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; font-weight:900; color:#0f172a; text-align:center; }
.confirm-desc { display:block; margin-top:18rpx; font-size:25rpx; line-height:1.5; color:#475569; text-align:center; }
.confirm-actions { gap:16rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; font-size:26rpx; font-weight:900; }
.confirm-cancel-btn { background:#f8fafc; color:#334155; }
.confirm-danger-btn { background:#dc2626; color:#fff; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
