# 设计模块需求核对

## 对比范围

- 需求基准：`D:\Code\yanchuang\uniappApp\test.md` 中“设计模块”4项。
- 核对项目：`D:\Code\yanchuang\management-system`。
- 分支：`zhangwenjin`。
- 核对版本：`0b33da244`。
- 方法：静态核对当前分支源码、提交记录和已有测试；未运行前端构建、浏览器验证或数据库迁移。

## 结论汇总

| 序号 | 需求 | 状态 | 结论 |
| --- | --- | --- | --- |
| 1 | 设计公网不可访问时自动切换局域网 | 未实现 | 设计端仍使用固定的 `VITE_APP_BASE_API`，未发现公网探测、失败重试和局域网地址切换。 |
| 2 | 设计清单标题和字段同步最新格式 | 已实现，待最新样表验收 | 当前代码已更新字段映射、CSV/Excel解析、无表头五金文件和前端预览列；`test.md` 未提供最新格式样表，因此无法确认外部样表是否还有未覆盖字段。 |
| 3 | 修模上传选择请购原因 | 已实现 | 改模页面要求选择请购原因，后端校验并转换原因编码，已有对应测试。 |
| 4 | 图纸数量、核算清单数量、实际购买订单数量比对 | 部分实现 | 移动端修图改图结果已增加三类数量对比区，读取图纸新数量、明确的核算清单数量字段和实际采购订单数量；接口未返回独立核算清单数量时显示“待同步”，后端独立口径仍待补齐。 |

## 逐项证据

### 1. 公网失败自动切换局域网

当前设计端的请求基址是静态配置：

- `ruoyi-fastapi-frontend/vite.config.js:32-47` 从 `VITE_APP_BASE_API` 生成构建时的 `import.meta.env.VITE_APP_BASE_API`。
- `ruoyi-fastapi-frontend/src/utils/request.js:119` 直接将该值作为 Axios `baseURL`。
- `ruoyi-fastapi-frontend/src/api/design/upload.js:3-8`、`:14-19`、`:28-33` 等设计上传接口只声明固定相对路径，没有设计模块自己的可达性探测或备用地址选择。

因此当前缺少：

- 公网设计服务的健康检查或请求失败判定；
- 公网地址与局域网地址的配置及运行时切换；
- 切换后的上传、图纸预览、下载和轮询请求重试策略。

提交 `a2e30b399`“修复 Agent 局域网访问串库问题”修改的是 Agent 访问链路和采购相关服务，不能等同于设计前端自动切换局域网。

### 2. 设计清单格式

当前代码已覆盖主要格式变化：

- `ruoyi-fastapi-backend/module_admin/service/design_upload_parse_service.py:143-176` 定义了设计清单字段别名和无表头五金列顺序，包含材质、料型、尺寸、数量、研磨、倒角、热处理、加工工艺等字段。
- `ruoyi-fastapi-backend/module_admin/service/design_upload_parse_service.py:1839-1905` 处理 CSV/Excel、编码识别和无表头五金明细。
- `ruoyi-fastapi-backend/module_admin/service/design_upload_parse_service.py:2008-2040` 读取 CSV、XLS/XLSX，并兼容扩展名为 CSV 的 OOXML 文件。
- `ruoyi-fastapi-frontend/src/views/design/upload/components/UploadPreviewTable.vue` 已有钢料和五金最新预览列；`ruoyi-fastapi-frontend/tests/design-upload-page.test.mjs:75-88` 对主要字段和预览列进行静态断言。
- 提交 `5e1c863cd`“修改设计上传格式”同步了后端解析、VO、设计订单和前端预览；提交 `1d62fd25c`“增加redis与worker处理图纸+增加并发解析+可无表头上传+修正字段”补充无表头上传和字段修正；提交 `3115ced30`“钢料文件可以csv上传”补充钢料 CSV。

需要保留的待确认项：`test.md` 只有需求描述，没有最新清单文件或明确的标题/字段清单。若业务方还有未提交的新版样表，仍需用样表核对字段别名、列顺序、必填校验和预览显示；目前不能据此认定代码已经覆盖所有未来字段。

### 3. 修模上传选择原因

该项已形成前后端闭环：

- `ruoyi-fastapi-frontend/src/views/design/upload/components/UploadResultCard.vue:42-44` 在 `repair_other` 改模类型下显示必填“请购原因”选择框。
- 同文件 `:223-231` 提供客户设变、设计异常、加工异常、组立异常、试模异常、外协异常、制程改善、其他异常8个选项；`:577-584` 在确认前阻止未选择原因的提交。
- `ruoyi-fastapi-backend/module_admin/service/design_upload_import_service.py:52-71` 定义原因编码映射；`:509-530` 解析、校验并将原因转换为审批流程使用的原因类型，缺失时抛出“改模请先选择请购原因”。
- `ruoyi-fastapi-backend/module_admin/controller/design_upload_controller.py:272` 将请求中的 `purchase_reason` 传入导入流程，`module_admin/entity/vo/design_upload_vo.py:64` 定义了请求字段。
- `ruoyi-fastapi-backend/agent/tests/2026-07-31/test_design_import_workflow_type.py:28-57` 覆盖改模必传、缺失拒绝和新模不发送该字段；`ruoyi-fastapi-frontend/tests/design-upload-page.test.mjs:36-50` 覆盖页面字段和原因选项。

未发现该项仍缺少的代码环节。

### 4. 三种数量比对

当前已实现的是“图纸数量 + 实际采购订单数量”的修模数量闭环：

- `ruoyi-fastapi-frontend/src/views/design/upload/components/MoldRepairResultCard.vue:65-90` 显示旧图数量、新图数量、已下单数量和缺少数量。
- `ruoyi-fastapi-backend/module_admin/entity/do/design_mold_repair_quantity_do.py:20-37` 的权威数量记录只有 `old_qty`、`new_qty`、`ordered_qty`、`shortage_qty` 以及订单引用等字段。
- `ruoyi-fastapi-backend/module_admin/service/design_mold_repair_quantity_service.py:112-241` 按有效采购订单分组，计算 `requiredQty`、`orderedQty` 和 `shortageQty`；`:236-241` 将结果序列化为前端的 `quantityComparison`。
- `ruoyi-fastapi-backend/module_admin/service/design_mold_repair_quantity_service.py:586-737` 通过 `PurchaseOrderDetail` 聚合实际采购订单明细数量。
- `ruoyi-fastapi-backend/agent/tests/2026-07-21/test_mold_repair_revision_presentation.py` 和 `agent/tests/2026-07-20/test_design_import_mold_repair_presentation.py` 验证了旧图/新图/已下单/缺少数量展示。
- `pages/design/upload/index.vue` 已增加“数量对比”区，兼容明确的 `costSheetQty`/`cost_sheet_qty`/`costSheetQuantity`/`cost_sheet_quantity` 等字段；缺失时不使用 `requiredQty`，而是显示“待同步”。
- `tests/design-mold-repair-quantity-comparison.test.mjs` 覆盖三类数量字段、缺失状态和确认后结果合并。

当前缺少：

- 将核算清单明细与修模零件建立权威关联，并读取独立的核算清单数量；
- 在同一比对结果中同时返回图纸数量、核算清单数量、实际采购订单数量及各自差异；
- 后端接入独立数量后，在核算清单、图纸或采购订单变化后统一重算；移动端已具备核算清单数量展示和缺失时的“待同步”状态。

`ruoyi-fastapi-backend/module_admin/entity/vo/design_order_vo.py:83` 的设计订单明细仅提供 `quantity`，没有 `cost_sheet_quantity` 或同等独立字段；因此不能把现有 `quantity` 或 `requiredQty` 直接视为已完成的“核算清单数量比对”。

## 待补实现优先级

1. 先补设计端公网不可达检测、局域网备用地址和请求重试。
2. 在设计修模数量链路接入核算清单明细数量并统一后端口径；接入后将移动端当前“待同步”状态验收为实际数量并补充端到端回归。
3. 向业务方取得最新版清单样表，针对第2项补充格式契约测试，确认字段和标题完全一致。
