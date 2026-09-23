# 设计上传、备料及设计工作台 Web/移动端对齐测试报告

## 1. 测试信息

- 测试日期：2026-09-21
- 移动端仓库：`D:\Code\yanchuang\uniappApp`
- 移动端提交：`bc5c546e66506ac86cfd6beb94a553b1a33e07a3`
- Web 仓库：`D:\Code\yanchuang\management-system`
- Web 提交：`36098fe7687617ae51b4f562b6835f257979b5c4`
- 测试方式：源码静态对照、移动端专项 Node 测试、Web 后端设计上传相关 pytest 收集验证。

移动端工作区在测试时存在用户已有的未提交改动。本次仅修改设计主管备料对齐涉及的业务文件和本报告，未覆盖或回退其他已有改动；Web 仓库仅作为对照读取。

## 2. 测试范围

本次对照覆盖以下流程和契约：

1. 设计上传页面的五金、钢料、备料和修改图纸文件类型、文件名校验、预览和提交参数。
2. 设计员工作台的文件选择、备料识别、预览编辑、异步图纸处理、结果轮询和审批参数。
3. 设计主管工作台的文件选择、上传接口、预览、钢料核价、审批确认和工作台待办展示。
4. Web Agent 工作台与后端对 `stock_prepare`、`design_stock_prepare_approval` 等类型和流程编码的支持。

## 3. Web 与移动端对照结果

### 已对齐部分

- Web Agent 工作台支持五金、钢料、备料三种料单类型；Web 页面在 `ruoyi-fastapi-backend/agent/frontend/src/app/chat/page.tsx:99-102`、`:541-545`、`:1417` 有对应类型、状态和选择控件。
- 移动端独立设计上传页已提供备料选项（`pages/design/upload/index.vue:1134-1137`），并使用 `design_stock_prepare_approval` 流程（`:2551`）。
- 移动端设计员工作台已提供备料入口（`pages/design/aiConversation/index.vue:452-455`），并在提交时传递 `stock_prepare`、空模号、`repair_other` 和备料审批流程（`:5309-5353`）。
- 文件规则、钢料/备料预览列、异步处理状态、结果轮询和上传原文件名等专项契约均有对应实现和测试覆盖。
- Web 后端校验和解析服务支持备料：`module_admin/service/design_upload_validation_service.py:9-11`、`module_admin/service/design_upload_parse_service.py:57-61`。

### 原功能缺口及修复结果

初始对照发现设计主管工作台缺少备料入口，并且类型识别、核价和审批流程没有完整分支。本次已补齐并复测：

1. 两个上传区域均增加“备料”按钮（`pages/design/managerAiConversation/index.vue:525`、`:826`），切换备料时强制业务类型为 `repair_other`。
2. 主管工作台显示映射、解析归一化和备料文件上传契约已补齐（`:2110`、`:6593-6602`；两个主管 API 的 `normalizeDesignUploadOptions` 同步更新）。
3. 备料预览复用钢料明细编辑器和 ERP 核价能力，但提交核价时使用 `sheetType: 'stock_prepare'` 且不传模号（`:6222-6226`）；备料不展示图纸预览和闲置料列。
4. 审批确认固定提交 `sheetType: 'stock_prepare'`、`designOrderType: 'repair_other'`、空模号和 `design_stock_prepare_approval`（`:7419-7463`），流程配置读取同步支持备料。

修复后，设计主管工作台的备料上传、预览编辑、核价和设计备料审批参数已与 Web/设计员工作台对齐。仍需通过 HBuilderX 在目标平台完成真实文件上传和后端联调验收。

## 4. 移动端专项测试结果

按相关测试文件逐个执行 `node tests/<file>.test.mjs`，避开当前 Windows 环境下 Node 测试运行器的子进程限制：

- 执行相关测试文件：46 个
- 通过：287 个
- 失败：0 个

覆盖文件族包括 `design-upload-*`、`design-ai-*`、`design-manager-*`，以及 `ai-workbench-display-mobile.test.mjs`、`all-ai-role-access-contract.test.mjs`、`workflow-todo-design-order-routing.test.mjs` 等。

专项测试证明修复后的移动端实现的上传文件规则、备料参数、审批映射、图纸预览、异步处理和工作台展示契约通过静态回归检查；它不能替代 HBuilderX 真机或小程序运行验证。

## 5. 全量测试和后端测试限制

### 移动端全量 `npm test`

尝试执行 `npm.cmd test`。一次运行得到 `1106 tests / 1060 pass / 46 fail`，后续运行因当前环境无法创建 Node 子进程而全部报告 `spawn EPERM`。失败集中在测试运行器/Windows 进程创建限制，不能据此判定本次业务流程失败；本报告以逐文件专项测试结果作为移动端静态验收依据。

### Web 后端 pytest

尝试收集 27 个设计上传相关 Python 测试，但未进入测试体执行阶段。收集被环境依赖阻塞，已观察到缺少：`redis`、`ezdxf`、`structlog`，并且 Agent 测试路径未配置可导入的 `backend` 模块。本次未安装依赖、未修改 Web 仓库，因此后端 pytest 结果记为“未执行到测试体”。

## 6. 后续验收条件

代码缺口已补齐，后续发布前建议在 HBuilderX 对 H5、App 或目标小程序完成一次真实备料文件上传、解析结果回显、行编辑/核价、交付日期填写、审批人配置和 `design_stock_prepare_approval` 提交验证，并确认后端返回的审批状态能在主管工作台刷新后正确展示。
