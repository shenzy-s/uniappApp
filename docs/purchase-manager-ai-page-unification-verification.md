# 采购主管AI页面统一改造验证记录

日期：2026-07-16  
对应方案：`purchase-manager-ai-page-unification-development-plan.md`

## 1. 当前结论

阶段 1～7 的代码改造和自动化契约验证已完成。采购主管现在使用独立的“采购主管AI页面”，ERP 审批、AI 待办、订单中心和聊天会话保持独立数据域；Web 与 UniApp 通过同一 Agent Backend 审批适配链路读取 ERP Workflow。

以下发布前验证尚未完成，不能用自动化桩测试替代：

- 两张指定 ERP 样本单的真实 workflow/task 核验；
- 同一真实采购主管账号下 ERP、Web、UniApp 的 taskId 集合比对；
- 真实 approve/reject、并发提交和刷新后的跨端同步；
- 真机/模拟器 UI、安全区和键盘回归；
- 账号灰度和生产监控观察。

阻塞原因是 `.env.dev` 当前配置的 ERP token 已失效。只读调用 `design_order` 和 `outsource_order` 的 `myTodo` 均返回 401；本次没有执行任何 ERP 写操作。

## 2. 实现范围

### 2.1 UniApp

- 首页入口直达 `/pages/purchase/managerAiConversation/index`；旧采购人员 URL 携带 `purchase_manager` 时只做一次兼容跳转。
- 原生标题、页面标题和首页入口统一为“采购主管AI页面”。
- 一级模式固定为 `todo / order / chat`，侧边栏固定展示待办事项、订单中心、新对话和采购主管历史会话。
- 抽取 `AiModeTabs.vue` 和 `AiConversationDrawer.vue`，公共组件不读取采购主管 API。
- ERP 审批列表只接受 `source=erp_workflow` 且 `total === rows.length` 的契约；可操作卡片必须同时具备 taskId、processInstanceId、businessKey、pending 状态和后端 actions。
- 详情按精确 taskId 再次读取并校验仍为 pending；提交携带 action、taskId、version 和幂等键，驳回意见必填。
- 模糊网络失败重试复用同一幂等键并先刷新 task；ERP 已提交但刷新失败时不伪造最终状态。
- 401（包括 HTTP 401 和语义错误 `ERP_APPROVAL_UNAUTHORIZED`）统一清理登录态并跳转登录页。
- AI 待办使用 `scope=ai`，校验独立 todoId、稳定 source/todoType/actionType、createdBy 和时间字段；blocked/completed/cancelled 不可操作。
- 审批、AI 待办和会话边界已抽取为可执行适配器测试；AI 待办的可操作判断只读取稳定 `status`，不受展示文案影响。
- 订单中心独立读取采购订单接口，使用稳定状态码适配分组，支持单号/模号/设计订单/供应商搜索、状态和日期筛选、详情展开；状态分组数量会随搜索和日期条件同步更新，只有匹配权威审批列表 task 时才显示 ERP 审批入口。
- 历史会话按 `roleResidentKey/roleContextKey === purchase_manager` 严格隔离，打开后再次校验会话 state；聊天失败可重试且不覆盖业务区状态。
- 首屏并行读取 ERP 审批和 AI 待办；订单中心首次切换时才加载；App 恢复超过 60 秒刷新待办。

### 2.2 Agent Backend

- 采购主管审批只调用 ERP Workflow `myTodo`，明确纳入 `design_order` 和 `outsource_order`，不再使用 legacy 审批列表或订单状态补算 task。
- 节点/流程识别使用稳定 code，不使用中文标题匹配；完成 taskId 去重并返回 rawTotal、normalizedTotal、duplicateTotal、traceId。
- 标准化返回 taskId、processInstanceId、businessKey、businessType、processCode、nodeCode、version、actions 和 `source=erp_workflow`。
- 详情必须匹配当前列表 taskId，并从 ERP progress 中选择精确 pending task；提交必须匹配列表 actions，且要求版本号和必要审批意见。
- 同一 requestId 出现并行 task 时按精确 taskId 选择；ERP 显式返回空 actions 时，后端、Web 和 UniApp 均不得补出审批按钮。
- 采购主管提交必须由客户端携带幂等键；Agent 将该键原样透传为 ERP 幂等请求头。
- ERP 错误统一映射为 UNAUTHORIZED、FORBIDDEN、VERSION_CONFLICT、TASK_NOT_FOUND、COMMENT_REQUIRED、UNAVAILABLE。
- 审批成功后强制重读 ERP 列表；刷新失败返回 `.submitted_refresh_failed` 并保留旧列表作为“待刷新”快照，不删除或伪造 task。
- role-queue provider 增加 scope；`scope=ai` 不调用 ERP provider。AI provider 失败返回 503 `AI_TODO_LOAD_FAILED`，契约不完整返回 500。
- Web/UniApp 列表请求记录 surface、原始/标准化/展示数量、taskId 和 traceId；同一 ERP 用户两端在 120 秒内集合不一致时记录告警。
- AI scope 记录 provider 候选数、展示数、排除数和错误混入的审批投影数。

### 2.3 management-system

- 采购主管 AI 待办面板请求 `scope=ai`，不再混入审批或对账任务。
- 用户可见术语明确为“ERP审批工具”，列表错误不再降级为空状态。
- 审批 bootstrap/detail/action 只接受对应成功 decision；语义失败抛出带 errorCode 的错误。
- 两套 Web 审批交互都严格使用后端 actions，按 commentRequired/rejectCommentRequired 校验意见，并在模糊失败重试时复用幂等键；详情版本变化时重置幂等键。
- bootstrap 携带 `x-client-surface: management-system`，Next 代理已透传该请求头。
- Web 与 UniApp 继续共用同一审批 bootstrap/detail/action 和 ERP Workflow 适配逻辑。

## 3. AI 待办来源盘点

当前注册的 role-queue provider（审批 workflow、价格审批、五金定标、采购 ERP 队列、对账 ERP read model）均属于 ERP/read-model 来源，默认 scope 为 `erp`。当前仓库没有仍在使用的独立 AI 业务待办存储 provider；旧 Agent task 表已退出使用。

因此 `scope=ai` 当前返回真实空集合是预期行为，不会把 ERP 审批投影伪装成 AI 待办。以后接入 AI 业务任务服务时，provider 必须显式声明 `scope="ai"`，并提供 todoId、todoType、actionType、source、createdBy、createdAt；blocked 项还必须提供稳定的 blockedBy ERP 引用。

## 4. 自动化验证结果

| 验证项 | 命令/方式 | 结果 |
|---|---|---|
| UniApp 契约及可执行适配器测试 | `npm test` | 10 passed |
| Agent 审批及关联回归 | 4 个相关 pytest 文件 | 41 passed |
| Web 边界契约 | `node --test e2e/purchase-manager-ai-boundary-contract.test.mjs` | 2 passed |
| H5 运行回归 | `node e2e/purchase-manager-ai-h5-runtime.mjs`，HBuilderX H5 + Playwright mock API | passed；2 个 ERP task、精确 actions、AI 待办、订单中心、侧边栏均渲染，控制台 0 error |
| Vue SFC 编译 | `@vue/compiler-sfc` 解析主管页、兼容页及 2 个公共组件 | passed |
| Python 语法编译 | `python -m compileall`（变更模块） | passed |
| Python 定向静态检查 | Ruff `I001,F401,F821,E402`；`sessions.py` 单独检查导入/未使用项 | passed；见既有问题说明 |
| Git 空白检查 | 两个仓库分别执行 `git diff --check` | passed |
| Web 全量类型检查 | `npx tsc --noEmit` | baseline failed；本次变更文件无剩余报错 |
| Web 全量 Vitest | `npx vitest run` | 64 passed、4 个既有无关测试失败；本次采购主管变更无失败 |

Web 依赖已按现有 lockfile 补齐，`vitest` 缺失问题不再存在。全量类型检查的剩余基线错误包括自动化按钮 Promise 返回类型、采购侧边栏 nullable `Object.values`、buyer quote 测试模型，以及供应商模块既有类型错误。本次曾发现并修复 `ProcurementApprovalConversation.tsx` 的 nullable profile 错误，复跑后本次变更文件不再出现在错误列表中。

`backend/app/routers/sessions.py` 仍有本次范围外的既有 F821：供应商分支引用未定义的 `_clear_supplier_resident_order_state`；本次新增的 AI scope 代码已通过导入排序、未使用导入和模块编译检查。该问题不在采购主管执行路径中，未借本次改造扩大修改范围。

全量 Vitest 的 4 个既有失败位于供应商会话时间线、buyer quote 日期展示和采购图纸 stale URL 处理，不属于本次采购主管改造文件。H5 运行回归使用正在运行的 HBuilderX 编译服务，390×844 移动端视口下侧边栏位于视口内（约 291px 宽），页面、详情、订单和历史记录均完成真实 DOM 交互；业务 API 使用固定 mock，不能代替真实 ERP 联调。

## 5. 测试与验收矩阵

状态说明：`自动化通过` 表示代码契约有自动化证据；`环境待验` 表示必须在真实 ERP/客户端环境完成。

| 范围 | 覆盖项 | 状态 |
|---|---|---|
| PM-AI-UI-001～005 | 独立入口、统一标题、侧边栏、三模式和选中态契约 | 自动化与 H5 运行回归通过 |
| PM-AI-UI-006 | 打开历史会话后页面角色/标题保持 | mock H5 契约通过，真实账号/真机待验 |
| PM-AI-ERP-001～005 | Workflow-only、字段、空/错误/权限区分、精确 task 详情 | 自动化通过；真实样本环境待验 |
| PM-AI-ERP-006～009 | 提交刷新、驳回必填、stale task、版本及幂等 | 自动化通过；真实 ERP 写链路环境待验 |
| PM-AI-ERP-010 | 订单处于审批节点但无 task 时不补算 | 自动化/代码边界通过，真实样本环境待验 |
| PM-AI-TODO-001 | 真实 AI 业务 provider 生成事项 | 当前无 AI provider，环境/后续能力待验 |
| PM-AI-TODO-002～006 | 排除 ERP、独立状态、blocked、错误隔离、稳定契约 | 自动化通过 |
| PM-AI-ORDER-001～005 | 独立加载、分组、详情、task 关联和筛选计数 | 可执行适配器与 mock H5 通过，真实数据环境待验 |
| PM-AI-X-001 | 两端 taskId 集合一致 | 已实现采集和差异告警，真实账号环境待验 |
| PM-AI-X-002～004 | 双端审批同步和并发冲突 | 环境待验 |
| UI 回归 | 侧边栏、导航、审批详情、订单中心 | 390×844 H5 mock 运行通过 |
| UI 回归 | 真机安全区、软键盘、原生导航栏 | 真机/模拟器环境待验 |
| 灰度发布 | 测试账号、单账号、全采购主管 | 待发布流程执行 |

## 6. 真实 ERP 样本核验

指定样本：

- `PR20260716145614`
- `PR20260715161404`

2026-07-16 使用 `.env.dev` 当前配置进行只读复核：

- `GET /workflow/myTodo?businessType=design_order` → 401，用户 token 已失效；
- `GET /workflow/myTodo?businessType=outsource_order` → 401，用户 token 已失效。

因此尚不能记录两张样本的 business record、instanceId、active taskId、processCode、nodeCode、assignee/candidates，也不能证明相同真实账号的 ERP/Web/UniApp task 集合一致。

获得新的采购主管 ERP 登录 token 后，按以下顺序补验：

1. 只读记录两个 businessType 的原始 myTodo 和两张样本的 progress。
2. 记录 Agent 标准化前后数量、去重结果和 taskId 集合。
3. 同时打开 management-system 与 UniApp，确认相同 taskId 集合且无差异告警。
4. 选择测试 task 验证详情、驳回必填、版本冲突和重复点击。
5. 经授权执行一次 approve/reject，确认 ERP 记录结果且两端刷新后 task 同步消失。
6. 完成真机 UI 回归和账号灰度后再进入发布。

## 7. 发布判断

代码和自动化契约已达到进入真实联调的条件，但当前不满足方案第 21.1 节的发布前条件。有效 ERP token、真实样本全链路、真机 UI 和灰度验证完成前，不应宣称已完成生产验收或发布。
