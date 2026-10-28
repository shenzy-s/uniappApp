# 工序报工手机端对齐 Web 端开发方案

## 0. 文档目的

手机端 `pages/work-report` 已实现报工主流程，但与 Web 端 `src/views/production/procedureWorkReport/index.vue` 相比存在能力缺口。本文列出必须同步的行为、不可违反的业务约束、接口契约和分阶段实施步骤，目标是在不修改 `management-system` 的前提下，让手机端报工与 Web 端读同一份数据、走同一套业务规则。

参照既有规范：`docs/entrust-web-parity-mobile-development-plan.md`。

## 1. 范围边界

### 1.1 本次必须同步

1. **NC 程序发送与预览**——`sendDashboardNc` / `previewDashboardNc`。
2. **换人候选查询**——`listDashboardWorkerReplacementCandidates`。
3. **紧急等级排序与重排**——`listDashboardUrgencyRanks` / `saveDashboardUrgencyRanks` / `startDashboardUrgencyReplan` / `getDashboardUrgencyReplanTask`。
4. **模具交期重排异步任务进度**——`startDashboardMoldDueReplan` / `getDashboardMoldDueReplanTask`（手机端目前只有同步版，后端重启或重排耗时长时无进度反馈）。
5. **车间现场报工接口族**——扫码数据源判定、工序加工备注、机台候选、排产前报工、工单报工、数采操作人回填。

### 1.2 明确不在本次实现

- **质检入口对齐**——原计划要求把手机端质检动作从 `/scheduling/api/dashboard/order-action/` 改到 `/production/procedureWorkReport/quality`。**本次取消该对齐。**

  原因：`management-system` 的质检功能虽然代码齐全（`quality_inspection_controller.py` 4 个接口、`quality:inspection:list/query/handle` 权限点），但数据库里 `quality_inspection_task`、`quality_inspection_detail`、`part_check_record`、`material_check_record` **全部 0 行**，`procedure_work_report` 整表为空——质检业务实际未投入使用。在此前提下强制手机端走质检专用入口，只会造成两端功能形态不一致，不产生业务价值。

  手机端质检行为维持现状（继续走 `order-action`），后续如需统一，应在 ERP 侧先明确质检业务是否启用，再两端一起调整。

- **PC 端报工记录管理**：`GET /production/procedureWorkReport/list`、`GET /production/procedureWorkReport/{id}`、`DELETE /production/procedureWorkReport/{ids}`。这三个是后台台账维护入口，需要 `production:procedureWorkReport:remove` 权限，移动端不提供删除能力。
- **Web 端布局复刻**：Web 端 3041 行单文件工作台含图纸目录树、设备状态订阅等 PC 交互，手机端按既有范式重组，不要求像素一致。
- **`management-system` 的任何修改**：包括后端接口、数据库、路由。

### 1.3 不可违反的业务约束

以下规则来自 `module_admin/service/procedure_work_report_service.py`，是服务端强校验，手机端只能展示不能绕过：

| # | 约束 | 违反后果 |
|---|---|---|
| C1 | `reference`（排产工序节点引用号）必填 | 请求被拒 `reference is required` |
| C2 | `action` 必须是 `start` / `sendback` / `finish` / `quality` / `cancel` / `pause` 之一 | `unsupported action` |
| C3 | `finish` 映射到服务端 `complete`，手机端不得直接传 `complete` | 动作不被识别 |
| C4 | `report_type = 'outsource'` 不得直接提交报工 | 必须走统一排产委外入口 `/scheduling/api/machine-schedule/outsource/` |
| C5 | 找不到对应排产工序节点时报错 | `未找到对应的排产工序节点` |
| C6 | 数采让位：已发 NC 到具备采集协议设备的 S/SS 工序，人工 `start`/`progress`/`complete` 一律让位 | 报工被拦截 |
| C7 | 工种门禁：工序属于 CNC / 线割 / 磨床 时，报工人部门必须与工序类别一致；部门未维护或不在名单内一律拦截 | `工种不匹配，禁止报工` |
| C8 | 开工排产保留：`future_schedule_state = 'reserved'` 且未到预计排产时间，不能开工 | 提示预计可开工时间 |
| C9 | 开工人员覆盖：计划加工区间必须被排班完整覆盖，跨班次工序要求每个涉及班次均有设备对应人员 | 未填写报工人时阻断；填写非系统账号报工人则放行并记到他名下 |
| C10 | 完工人员覆盖：优先要求计划时段被完整覆盖；提前完工由实际报工时刻仍在岗人员承接；跨 20:00 需先绑定下一班人员 | 同上 |
| C11 | 开工前需 NC 程序就绪 | `NCProgramStartError` |
| C12 | 排产重置待定时不能开工 | `已取消当前排产及后续排产，需重新排产` |
| C13 | 零件委外：工单存在已开工或生产中工序时不能发起 | `该工单存在已开工或生产中工序，不能发起零件委外` |
| C14 | 工序委外：同一工序已有面别开工或完成时不能执行 | `同一工序已有面别开工或完成，不能再执行工序委外` |
| C15 | 运行时接口用 HTTP 200 返回业务失败，必须同时判断 `success === false` 和 `code !== 200` | 失败报工被误提示为成功 |

C15 是 Web 端 `index.vue` 第 2072-2078 行显式处理的陷阱，手机端 `runDashboardOrderAction` 已做 `code` 判断，但新增方法必须沿用同一模式。

## 2. Web 端同步基线

| 项 | 位置 |
|---|---|
| 页面 | `ruoyi-fastapi-frontend/src/views/production/procedureWorkReport/index.vue`（3041 行） |
| 接口封装 | `ruoyi-fastapi-frontend/src/api/production/procedureWorkReport.js`（322 行，25 个端点） |
| PC 控制器 | `ruoyi-fastapi-backend/module_admin/controller/procedure_work_report_controller.py`，前缀 `/production/procedureWorkReport` |
| 移动端兼容控制器 | `ruoyi-fastapi-backend/module_admin/controller/procedure_work_report_mobile_controller.py`，前缀 `/production/workReport/mobile` |
| 业务服务 | `ruoyi-fastapi-backend/module_admin/service/procedure_work_report_service.py` |
| 表单模型 | `ruoyi-fastapi-backend/module_admin/entity/vo/procedure_work_report_vo.py` → `ProcedureWorkReportSaveModel` |

**移动端兼容接口的定位**：`/production/workReport/mobile/*` 的三个端点 summary 均标注"兼容旧移动端"，与 PC 端调用**同一个 Service**（`ProcedureWorkReportService`），因此数据一致；差异仅在于无 `UserInterfaceAuthDependency` 细粒度权限校验、`save` 失败返回 error 而不抛异常。手机端继续使用它是可接受的，不需要改成 PC 路径。

## 3. 手机端现状与缺口分析

### 3.1 已有资产

| 文件 | 行数 | 职责 |
|---|---|---|
| `pages/work-report/index.vue` | 2077 | 工单进度报表：按模具分组、筛选、详情弹窗、报工动作、模具交期修改重排 |
| `pages/work-report/order-detail.vue` | 1488 | 工单详情 + 六种动作 + 质检表单（维持现状，不改入口） |
| `pages/work-report/quick.vue` | 439 | 快速报工 + 图片上传 |
| `pages/work-report/recent.vue` | 176 | 最近报工记录 |
| `pages/work-report/detail.vue` | 184 | 报工记录详情 |
| `pages/work-report/api/work/workReport.js` | 177 | 8 个接口方法 |

已封装接口：`list`、`listOrders`、`listDashboardOrders`、`runDashboardOrderAction`、`changeDashboardMoldDueAndReplan`、`outsourceDashboardOrder`、`save`、`uploadImage`。

### 3.2 已实现动作

`index.vue` 与 `order-detail.vue` 均已支持 `start` / `sendback` / `finish` / `quality` / `cancel` / `pause`，与 C2、C3 一致。

### 3.3 缺口清单

| 编号 | 缺口 | 对应 Web 能力 | 优先级 |
|---|---|---|---|
| G1 | 无 NC 发送 / 预览 | `sendDashboardNc` / `previewDashboardNc` | **P0** |
| G2 | 无换人候选查询 | `listDashboardWorkerReplacementCandidates` | **P0** |
| G3 | 模具交期重排只有同步版，无异步任务进度 | `startDashboardMoldDueReplan` / `getDashboardMoldDueReplanTask` | P1 |
| G4 | 无紧急等级排序与重排 | `listDashboardUrgencyRanks` / `saveDashboardUrgencyRanks` / `startDashboardUrgencyReplan` / `getDashboardUrgencyReplanTask` | P1 |
| G5 | 无扫码数据源判定 | `fetchWorkReportScanContext` | P1 |
| G6 | 无工序加工备注读写 | `fetchOperationRemark` / `updateOperationRemark` | P1 |
| G7 | 无机台编号候选 | `listWorkReportMachineOptions` | P1 |
| G8 | 无排产前报工与待回填清单 | `createPreScheduleWorkReport` / `listPendingPreScheduleReports` | P1 |
| G9 | 无工单报工提交与清单 | `createSchedulingWorkOrderReport` / `listSchedulingWorkOrderReports` | P1 |
| G10 | 无数采报工操作人回填 | `updateDataAcquisitionReportOperator` | P2 |
| G11 | 无车间报工清单与提交 | `listSchedulingWorkReports` / `createSchedulingWorkReport` | P2 |

## 4. 接口契约

基址 `BASE_URL`（`constants/app.js` 导出，当前 `http://192.168.10.110:9099`）。所有路径与 Web 端 `src/api/production/procedureWorkReport.js` 逐字一致。

### 4.1 NC 程序（G1）

```
POST /scheduling/api/dashboard/send-nc/          超时 30s
POST /scheduling/api/dashboard/send-nc/preview/   超时 30s，失败退避重试 2 次（600ms / 1500ms）
```

`previewDashboardNc` 必须保留 Web 端的重试逻辑：仅当 `error.response` 与 `error.responseData` 均为空（传输层错误，后端重启/代理重置/网络抖动）时重试，业务错误不重试。

### 4.2 换人候选（G2）

```
GET /scheduling/api/dashboard/worker-replacement-candidates/?reference={reference}
```

`showError: false`，返回空列表时页面展示空态而非报错。

### 4.3 模具交期异步重排（G3）

```
POST /scheduling/api/dashboard/mold-due-replan/async/   启动，超时 30s
GET  /scheduling/api/dashboard/mold-due-replan/task/{taskId}/   轮询进度，超时 30s
```

启动与轮询均需判断 `response.success === false` 并抛出 `response.message`。手机端保留现有同步版 `/mold-due-replan/`，由用户选择"立即重排"或"后台重排"。

### 4.4 紧急等级（G4）

```
GET  /scheduling/api/dashboard/urgency-ranks/                    读取
POST /scheduling/api/dashboard/urgency-ranks/                    保存
POST /scheduling/api/dashboard/urgency-ranks/replan/async/       启动重排
GET  /scheduling/api/dashboard/mold-due-replan/task/{taskId}/    查询进度（与 4.3 共用）
```

业务规则：序号 1 最急，交期相同才比较序号。读取接口需做 `response?.data || response || {}` 兜底。

### 4.5 车间现场报工（G5-G11）

```
GET  /scheduling/api/work-reports/scan-context       扫码数据源阶段：work_order / cost_sheet / drawing
GET  /scheduling/api/work-reports/operation-remark   读工序加工备注，返回 editable 标记
POST /scheduling/api/work-reports/operation-remark   更新备注（仅模具主管/班组长/管理员）
GET  /scheduling/api/work-reports/machine-options?processCode=   机台编号候选
GET  /scheduling/api/work-reports/                  报工清单
POST /scheduling/api/work-reports/                  提交报工，同步 operationplan 实际状态与进度，超时 60s
POST /scheduling/api/work-reports/pre-schedule/     排产前报工（核算清单未转正式工单），超时 60s
GET  /scheduling/api/work-reports/pre-schedule/pending   未回填的排产前报工清单
GET  /scheduling/api/work-order-reports/            工单报工清单
POST /scheduling/api/work-order-reports/            工单报工，超时 60s
POST /scheduling/api/work-reports/operator/         数采报工操作人回填
```

`operation-remark` 的 `editable` 标记由服务端返回，手机端只按标记控制只读/可编辑，不在前端另做角色判断。

## 5. 文件改造清单

### 5.1 必须修改

| 文件 | 改动 |
|---|---|
| `pages/work-report/api/work/workReport.js` | 新增 `sendDashboardNc`、`previewDashboardNc`、`listDashboardWorkerReplacementCandidates`、`startDashboardMoldDueReplan`、`getDashboardMoldDueReplanTask`、`listDashboardUrgencyRanks`、`saveDashboardUrgencyRanks`、`startDashboardUrgencyReplan`、`fetchWorkReportScanContext`、`fetchOperationRemark`、`updateOperationRemark`、`listWorkReportMachineOptions`、`createPreScheduleWorkReport`、`listPendingPreScheduleReports`、`createSchedulingWorkOrderReport`、`listSchedulingWorkOrderReports`、`updateDataAcquisitionReportOperator` |

`order-detail.vue` 与 `index.vue` 的质检提交逻辑**不改动**，继续走 `runDashboardOrderAction`。

### 5.2 建议新增

| 文件 | 用途 |
|---|---|
| `pages/work-report/urgency-rank.vue` | 紧急等级排序抽屉/页（G4） |
| `pages/work-report/nc-send.vue` | NC 发送与预览（G1） |
| `tests/procedure-work-report-web-alignment.test.mjs` | 契约与业务约束自动化测试 |

### 5.3 布局约束（必须遵守）

沿用 `pages/work-report` 既有范式，不引入 Web 端组件：

1. 容器 `<view>`、文本 `<text>`，不用 div/span。
2. 列表用 `z-paging`，配 `:fixed` + `refresher-enabled` + `safe-area-inset-bottom`。
3. 页面骨架：`z-paging` → `top-panel`（`summary-card` + `stats-grid`）→ 筛选区 → 列表项。
4. 弹窗用 `uni-popup` 或项目已有 `xxx-dialog` 组件，不用 el-dialog。
5. 单位 rpx，全局变量在 `uni.scss`。
6. 新页面必须注册进 `pages.json` 的 `pages/work-report` 分包，漏注册会 404。

## 6. 分阶段实施步骤

### 阶段 0：建立契约测试基线

- 新增 `tests/procedure-work-report-web-alignment.test.mjs`，先写失败用例锁定契约：
  - `finish` 不被写成 `complete`
  - NC 预览仅在传输层错误时重试
  - 异步重排轮询在终态停止
  - `operation-remark` 的 `editable` 控制只读
- **验收**：`node --test tests/procedure-work-report-web-alignment.test.mjs` 报预期的失败。

### 阶段 1：补齐看板类接口（G1、G2、G3）

- 新增 NC 发送/预览、换人候选、异步重排启动与轮询。
- 异步任务轮询间隔 2s，任务终态（成功/失败）停止轮询，失败展示 `message`。
- **验收**：NC 预览在后端重启窗口内自动重试并成功；换人候选为空时展示空态；后台重排启动后轮询到完成。

### 阶段 2：紧急等级排序（G4）

- 新增紧急等级读取、保存、重排启动与进度查询。
- 排序规则严格按服务端：序号 1 最急，交期相同才比较序号；手机端不做本地重排。
- **验收**：保存后刷新，序号与 Web 端一致；重排完成后计划时间与 Web 端一致。

### 阶段 3：车间现场报工（G5-G11）

- 按 4.5 逐个封装，先做 `scan-context` + `operation-remark` + `machine-options`（只读类，风险低）。
- 再做 `pre-schedule` / `work-order-reports` / `work-reports` 提交类。
- 最后做 `operator` 回填。
- 每完成一组跑一次 `node --test tests/`。
- **验收**：扫码后数据源阶段与 Web 端一致；备注 `editable=false` 时输入框禁用；排产前报工提交后出现在 pending 清单，转正式工单后回填。

### 阶段 4：自动化测试与文档

- 补全 `tests/procedure-work-report-web-alignment.test.mjs` 至阶段 0 列出的全部用例。
- 输出 `docs/procedure-work-report-web-alignment-verification.md`，格式参照 `docs/purchase-manager-supplier-exception-web-alignment-verification.md`。

## 7. 验收标准

1. **入口一致**：NC、换人、紧急度、重排四类操作的请求路径与 Web 端 `src/api/production/procedureWorkReport.js` 逐字相同。
2. **数据一致**：同一 `reference` 在手机端与管理后台的状态、报工记录一致（同一后端、同一 `erp` 库）。
3. **约束不被绕过**：C1-C15 全部由服务端校验，手机端在 UI 上预提示（如工种不匹配时提交前警示），但不替代服务端判断。
4. **失败可见**：所有 HTTP 200 但业务失败的响应都按失败处理并展示 `message`。
5. **布局合规**：新页面通过第 5.3 节六条约束，`pages.json` 注册完整，H5 与微信小程序两端可运行。
6. **`management-system` 零修改**：`git -C D:/management-system status` 保持干净。
7. **质检不做对齐**：`order-detail.vue`、`index.vue` 的质检提交路径保持 `order-action` 不变。

## 8. 附：当前数据联通性基线

- 手机端 `BASE_URL` → `http://192.168.10.110:9099`（`constants/app.js`，`ACTIVE_ENV = 'test'`）
- 管理前端 `vite.config.js` proxy → `http://127.0.0.1:9099`
- 9099 进程：`python app.py --env=dev`，数据库应用名 `ruoyi-erp:小沈:<pid>`
- 数据库：PostgreSQL `127.0.0.1:5432`，库 `erp`，396 张表
- 排产数据表：`scheduling_plan_snapshot`（10423 行）、`scheduling_plan_diff`（66010 行）、`operation_p`（6925 行）

自检样本：模具号 `M260063`，工序 `4.M`，计划开始 `2026-10-29`，状态 `approved`。手机端与管理后台同时搜索，结果一致即说明链路正常。
