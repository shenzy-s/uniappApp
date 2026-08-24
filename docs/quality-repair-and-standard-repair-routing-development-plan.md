# 手机端品质异常处理与普通整修单分流开发方案

## 1. 文档目的

本方案用于解决手机端点击“品质异常处理”后进入“整修单管理”的问题，并明确普通整修单页面的后续定位。

本次方案的核心决策如下：

1. 保留普通整修单页面及其创建、查看、编辑能力。
2. 手机端首页不再展示独立的“整修单管理”菜单，与 Web 当前导航保持一致。
3. Web 路由 `/abnormal/repair` 必须结合 `flowType` 或 `businessType` 判断业务类型，不能只按路径映射。
4. `quality_dispatch` 进入手机端品质异常处理页面；普通 `repair_order` 进入普通整修单页面。
5. 普通整修单和品质异常处理继续共用后端 `repair_order` 权威数据，但列表、页面和操作必须隔离。

## 2. 背景与事实依据

### 2.1 Web 当前设计

Web 曾经将 `/abnormal/repair` 作为“整修单管理”菜单。2026-08-02 后，该菜单被调整为：

```text
菜单名称：品质异常处理
Web 路径：/abnormal/repair
固定参数：flowType=quality_dispatch
```

Web 没有删除原整修单页面，而是在同一个页面组件中通过 `flowType` 切换普通整修流程和品质处理流程。

相关文件：

```text
management-system/ruoyi-fastapi-backend/module_admin/config/navigation_catalog.py
management-system/ruoyi-fastapi-backend/sql/2026-08-02_consolidate_quality_exception_menu.sql
management-system/ruoyi-fastapi-frontend/src/views/abnormal/repair/index.vue
```

数据库脚本明确约定：`repair_order` 继续作为底层权威单据，但不再暴露独立的“整修单管理”菜单。

### 2.2 手机端当前设计

手机端已经存在两个独立页面：

| 业务 | 页面 |
|---|---|
| 普通整修单 | `uniappApp/pages/exception/repair-order/index.vue` |
| 品质异常处理 | `uniappApp/pages/exception/quality-repair/index.vue` |

首页仍保留以下旧映射：

```text
/abnormal/repair -> /pages/exception/repair-order/index
```

后端导航目录返回“品质异常处理”时仍使用 `/abnormal/repair`，只是额外携带 `flowType=quality_dispatch`。手机端当前优先按路径匹配，忽略了参数的业务含义，因此最终进入普通整修单页面。

### 2.3 普通整修单不能删除的依据

普通整修业务目前仍在使用：

- 手机端零件管理通过 `create=1` 进入普通整修单页面发起整修。
- Web 项目、模具、零件、工单等页面仍可发起普通整修单。
- 后端消息中心仍分别处理 `quality_dispatch` 和 `repair_order`。
- 普通整修单仍有草稿、审批、整改、验收、完成、关闭等独立状态。

因此本次只取消普通整修单的首页菜单展示，不删除页面、接口、权限或数据。

## 3. 改造目标

### 3.1 功能目标

改造完成后，所有入口按以下规则跳转：

| 来源 | 判定条件 | 目标页面 |
|---|---|---|
| 首页品质异常处理 | `flowType=quality_dispatch` | `/pages/exception/quality-repair/index` |
| 品质消息或待办 | `businessType=quality_dispatch` | `/pages/exception/quality-repair/index` |
| 普通整修消息或待办 | `businessType=repair_order` | `/pages/exception/repair-order/index` |
| Web 普通整修路由 | `/abnormal/repair` 且没有品质标识 | `/pages/exception/repair-order/index` |
| 零件、模具、工单发起整修 | `create=1` | `/pages/exception/repair-order/index` |
| 品质详情直达 | 携带品质 `repairId` | `/pages/exception/quality-repair/index?repairId=...` |
| 普通整修详情直达 | 携带普通 `repairId` 或 `repairNo` | `/pages/exception/repair-order/index?...` |

### 3.2 数据目标

- 品质异常处理页面只处理 `flow_type=quality_dispatch` 的记录。
- 普通整修单列表不展示 `flow_type=quality_dispatch` 的记录。
- 两个页面都不在前端推断或修改后端流程状态。
- 页面可执行动作继续以后端 `availableActions`、状态和权限为准。

### 3.3 菜单目标

手机端首页异常管理/品质管理区域只展示“品质异常处理”，不展示独立的“整修单管理”。

普通整修单页面作为业务内页保留，通过以下入口访问：

- 零件、模具、项目、工单发起整修。
- 普通整修消息和待办。
- 普通整修详情直达。

## 4. 非目标与限制

本次不执行以下工作：

- 不删除 `repair_order` 表或普通整修数据。
- 不把普通整修历史数据批量转换为品质异常处理单。
- 不合并两个手机端页面。
- 不修改品质处理状态机。
- 不在手机端复制后端权限判断。
- 不使用客户端分页后过滤的方式隐藏品质单。
- 不执行数据库迁移。

## 5. 目标路由设计

### 5.1 统一业务类型

手机端统一使用以下内部类型：

```js
const REPAIR_ENTRY_TYPE = {
  QUALITY: 'quality_dispatch',
  STANDARD: 'repair_order'
}
```

`design`、`purchase`、`machining_simple`、`assembly`、`trial` 等普通整修分支都归入 `STANDARD`，不能把它们误判为品质异常处理。

### 5.2 判定优先级

必须按照以下优先级判断：

1. 明确的 `flowType=quality_dispatch`。
2. 明确的 `businessType=quality_dispatch`。
3. 详情数据返回的 `flowType/flow_type=quality_dispatch`。
4. 明确的 `businessType=repair_order`。
5. `/abnormal/repair` 且没有品质标识时，按普通整修处理。
6. 无法判断时进入安全的列表页，不自动执行任何操作。

不能仅根据 `/abnormal/repair` 判断业务类型，因为 Web 的普通整修和品质入口共用该路径。

### 5.3 查询参数透传

路由转换时保留以下参数：

```text
repairId
repair_order_id
id
repairNo
exceptionId
autoOpen
create
targetLevel
projectId
moldId
partId
abnormalStage
abnormalDesc
priority
repairLevel
from
```

移除只供 Web 使用、手机页面不需要的参数前，必须确认不会影响详情定位。`flowType` 可以保留用于页面二次校验。

## 6. 分步骤实施方案

## 步骤 0：建立修改前基线

### 任务

1. 确认以下页面可以正常打开：
   - 普通整修单列表。
   - 普通整修单新增弹层。
   - 品质异常处理待办列表。
   - 品质异常处理详情。
2. 记录测试账号的角色和权限，至少包含：
   - `system:repair:list`
   - 普通整修新增/编辑相关权限。
   - 品质人员权限。
3. 准备以下测试数据：
   - 一条 `flow_type=quality_dispatch` 的品质单。
   - 一条非 `quality_dispatch` 的普通整修单。
   - 一个可以从零件管理发起整修的零件。
4. 运行现有手机端测试，记录基线结果：

```powershell
cd D:\工作\1\uniappApp
npm test
```

### 完成条件

- 已记录修改前测试结果。
- 已准备两类单据和发起整修所需数据。
- 未因为本任务覆盖工作区中其他未提交改动。

## 步骤 1：新增统一的整修入口解析器

### 建议文件

```text
uniappApp/utils/repairNavigation.js
```

### 任务

新增无副作用的纯函数，至少提供以下能力：

```js
normalizeRepairRouteQuery(query)
resolveRepairEntryType(input)
resolveRepairMobilePath(input)
appendRepairRouteQuery(path, query)
```

建议输入结构：

```js
{
  path,
  query,
  businessType,
  flowType,
  repairId,
  repairNo,
  exceptionId
}
```

建议输出结构：

```js
{
  entryType: 'quality_dispatch' | 'repair_order',
  path: '/pages/exception/quality-repair/index',
  query: {},
  url: '/pages/exception/quality-repair/index?repairId=123'
}
```

查询参数解析需兼容：

- 普通 JavaScript 对象。
- JSON 字符串。
- URL 查询字符串。
- camelCase 和 snake_case 字段。

### 关键约束

- 品质标识优先于通用路径。
- 不根据菜单中文名称作为唯一判断依据。
- 解析器不得发请求、操作页面或直接调用 `uni.navigateTo`。
- 未识别的查询参数应尽量原样透传。

### 完成条件

- 相同输入在首页、消息和待办中得到相同目标路径。
- `/abnormal/repair + quality_dispatch` 明确返回品质页面。
- `/abnormal/repair` 无品质标识时明确返回普通整修页面。

## 步骤 2：修复首页导航目录映射

### 修改文件

```text
uniappApp/pages/index/index.vue
```

### 任务 2.1：为品质入口增加专用路由键

为静态“品质异常处理”菜单增加专用键，例如：

```js
routeKeys: ['quality:dispatch']
```

### 任务 2.2：在通用路径匹配前识别品质参数

处理 Web 导航条目时，如果满足以下条件：

```text
path/component = abnormal/repair
query.flowType = quality_dispatch
```

则路由键必须优先解析为：

```text
quality:dispatch
```

不能继续落入旧的 `abnormal/repair -> 整修单管理` 映射。

### 任务 2.3：隐藏普通整修首页入口

普通整修配置继续保留，用于路径映射，但增加明确的首页隐藏属性，例如：

```js
hideFromHome: true
```

菜单过滤函数需识别该属性。不要直接删除普通整修映射，否则普通整修消息、待办和兼容路由会失去目标页面。

不建议复用 `disabled`：`disabled` 表示功能不可用，与“业务内页不展示菜单”语义不同。

### 任务 2.4：保证目录模式和降级模式一致

以下两种情况下都必须得到相同结果：

1. `/navigation/catalog` 正常返回。
2. 导航目录不可用，首页使用路由菜单或静态配置降级。

### 完成条件

- 首页只出现一个“品质异常处理”。
- 点击后进入 `/pages/exception/quality-repair/index`。
- 普通整修页面仍在 `pages.json` 中注册。
- 普通整修业务直达链接仍可打开。

## 步骤 3：完善品质异常处理直达能力

### 修改文件

```text
uniappApp/pages/exception/quality-repair/index.vue
uniappApp/pages/exception/api/quality/repair.js
```

### 任务

1. 保留现有 `repairId/repair_order_id/id` 参数解析。
2. 增加 `repairNo` 直达支持：
   - 如果已有 `repairId`，直接读取详情。
   - 如果只有 `repairNo`，调用服务端列表查询并固定传递 `flowType=quality_dispatch`，解析唯一的 `repairId` 后打开详情。
   - 未找到时显示明确提示，不进入普通整修页面。
3. 如果详情返回的 `flowType` 不是 `quality_dispatch`：
   - 停止展示品质操作按钮。
   - 使用统一入口解析器跳转普通整修页面。
4. 首页无单据参数进入时，继续展示当前用户的品质待办列表。
5. `autoOpen=1` 只有在成功定位到品质单后才生效。

### 完成条件

- 品质菜单无参数进入时显示品质待办。
- 品质消息携带 `repairId` 时直接打开详情。
- 品质消息只有 `repairNo` 时也能定位详情。
- 非品质单不能在品质页面执行品质分发、确认、归档或关闭。

## 步骤 4：完善普通整修单直达能力

### 修改文件

```text
uniappApp/pages/exception/repair-order/index.vue
```

### 任务

1. 保留现有 `create=1` 新增能力。
2. 增加以下详情定位参数支持：

```text
repairId
repair_order_id
id
repairNo
autoOpen
```

3. 有 `repairId` 时直接读取详情。
4. 只有 `repairNo` 时通过普通整修列表查询定位记录。
5. 详情返回 `flowType=quality_dispatch` 时：
   - 不展示普通整修编辑和删除操作。
   - 自动进入品质异常处理页面。
6. 创建普通整修单时，不允许前端主动写入 `flowType=quality_dispatch`。

### 完成条件

- 零件管理发起整修不受影响。
- 普通整修消息可以直达详情。
- 品质单不会停留在普通整修详情中。

## 步骤 5：隔离普通整修和品质列表

### 问题

当前 `/system/repair/list` 只有传入 `flowType` 时才按流程类型过滤。普通整修页面不传 `flowType` 会同时读取普通整修单和品质单。

客户端不能在分页结果返回后过滤品质单，否则会产生以下问题：

- 当前页数量不正确。
- 总数不正确。
- 品质单占用分页位置。
- 翻页时可能出现空页或漏数据。

### 推荐后端协作方案

新增可选查询参数：

```text
excludeFlowType=quality_dispatch
```

涉及文件：

```text
management-system/ruoyi-fastapi-backend/module_admin/entity/vo/repair_order_vo.py
management-system/ruoyi-fastapi-backend/module_admin/dao/repair_order_dao.py
```

DAO 条件必须兼容历史空值，逻辑应等价于：

```sql
flow_type IS NULL OR flow_type <> 'quality_dispatch'
```

不能只写 `flow_type <> 'quality_dispatch'`，否则 `NULL` 类型的历史普通整修单会被 SQL 三值逻辑排除。

接口保持向后兼容：未传 `excludeFlowType` 时维持现有行为。

### 手机端调用调整

普通整修页面列表固定传递：

```js
{
  excludeFlowType: 'quality_dispatch'
}
```

品质页面需要查询全部品质记录时固定传递：

```js
{
  flowType: 'quality_dispatch'
}
```

### Web 可选同步

Web 普通整修直达模式也建议传递 `excludeFlowType=quality_dispatch`；品质模式继续传 `flowType=quality_dispatch`。

### 完成条件

- 普通整修列表不包含品质单。
- 品质列表不包含普通整修单。
- 历史 `flow_type IS NULL` 的普通整修单仍能查询。
- 未升级的调用方不受新增可选参数影响。

## 步骤 6：统一消息、待办和业务入口

### 任务

排查并接入统一解析器的入口包括：

```text
首页导航目录
工作台待办
消息中心
流程待办
异常中心
零件管理发起整修
工单扫码/工单详情关联整修
AI 工作台返回的品质任务
```

各入口按以下字段顺序收集上下文：

```text
flowType / flow_type
businessType / business_type
repairId / repair_order_id
repairNo / repair_no / businessNo
exceptionId / exception_id
path
query
```

### 特殊规则

- `businessType=quality_dispatch` 必须进入品质页面。
- `businessType=repair_order` 必须进入普通整修页面。
- 消息只提供 `/abnormal/repair` 和 `repairNo` 时，如无法确定类型，应先查询单据详情再分流。
- 零件管理的 `create=1` 属于普通整修，不允许被菜单规则改成品质处理。

### 完成条件

- 同一单据从首页、消息、待办进入时落到同一页面。
- 不再存在各业务页面自行硬编码 `/abnormal/repair` 到不同手机页面的情况。

## 步骤 7：增加自动化测试

### 7.1 新增路由分流测试

建议新增：

```text
uniappApp/tests/repair-navigation-routing.test.mjs
```

至少覆盖：

1. `/abnormal/repair + flowType=quality_dispatch` 返回品质页面。
2. `/abnormal/repair + flow_type=quality_dispatch` 返回品质页面。
3. `businessType=quality_dispatch` 返回品质页面。
4. `businessType=repair_order` 返回普通整修页面。
5. `/abnormal/repair` 无参数返回普通整修页面。
6. JSON 字符串查询参数可以正确解析。
7. URL 查询字符串可以正确解析。
8. `repairId/repairNo/exceptionId/from/autoOpen` 正确透传。
9. 未识别参数不会被意外丢弃。

### 7.2 增加首页目录真实解析测试

不能只用正则检查静态配置中是否存在品质页面。必须构造接近后端的导航目录输入：

```js
{
  title: '品质异常处理',
  canonicalPath: '/abnormal/repair',
  query: { flowType: 'quality_dispatch' }
}
```

断言最终生成的手机地址为：

```text
/pages/exception/quality-repair/index?flowType=quality_dispatch
```

并断言普通“整修单管理”不出现在首页展示结果中。

### 7.3 扩展现有品质测试

修改：

```text
uniappApp/tests/quality-dispatch-mobile-parity.test.mjs
```

增加以下断言：

- 品质入口具有独立路由键。
- 品质导航不能命中普通 `repair-order` 页面。
- 品质详情检测到非品质单时不可执行操作。
- 普通页面检测到品质单时会分流。

### 7.4 后端过滤测试

如实施 `excludeFlowType`，新增必要的后端 `pytest`，覆盖：

- 普通流程类型被返回。
- `NULL` 流程类型被返回。
- `quality_dispatch` 被排除。
- 不传参数时保持原接口行为。
- 与 `flowType` 同时传入时按接口约定校验或拒绝冲突参数。

### 7.5 测试命令

手机端：

```powershell
cd D:\工作\1\uniappApp
node --test tests/repair-navigation-routing.test.mjs
node --test tests/quality-dispatch-mobile-parity.test.mjs
npm test
```

后端只运行新增或直接相关的必要测试，不运行无关全量测试。

## 步骤 8：人工验收

按以下顺序验收：

### 场景 A：首页品质入口

1. 使用具有品质权限的账号登录手机端。
2. 打开首页菜单。
3. 确认只显示“品质异常处理”，不显示“整修单管理”。
4. 点击“品质异常处理”。
5. 确认页面标题为“品质异常处理”。
6. 确认列表仅为品质处理记录或当前用户品质待办。

### 场景 B：普通整修创建

1. 进入零件管理。
2. 选择一个零件并点击“发起整修”。
3. 确认进入普通整修新增页面。
4. 确认项目、模具、零件和异常描述正确回填。
5. 保存后确认生成普通整修单，且未写入 `quality_dispatch`。

### 场景 C：品质详情直达

1. 从品质消息或待办进入。
2. 确认直接打开对应品质详情。
3. 确认允许操作与后端 `availableActions` 一致。
4. 返回后确认仍处于品质页面。

### 场景 D：普通整修详情直达

1. 从普通整修消息或待办进入。
2. 确认打开普通整修详情。
3. 确认没有品质分发、品质归档等按钮。

### 场景 E：错误入口保护

1. 使用普通页面地址携带品质 `repairId`。
2. 确认自动切换到品质页面。
3. 使用品质页面地址携带普通整修 `repairId`。
4. 确认自动切换到普通页面或进入明确只读提示。

### 场景 F：导航降级

1. 模拟 `/navigation/catalog` 不可用。
2. 确认静态/路由菜单降级后，品质入口仍进入品质页面。
3. 确认普通整修菜单仍不展示。

## 7. 推荐实施顺序

为避免新旧客户端和后端发布顺序相互影响，建议按以下顺序实施：

1. 新增纯函数路由解析器及单元测试。
2. 修复首页品质菜单映射。
3. 隐藏普通整修首页入口。
4. 完善品质页面和普通页面的详情直达及错误入口保护。
5. 后端增加可选的 `excludeFlowType` 查询参数并完成测试。
6. 手机端普通整修列表接入 `excludeFlowType`。
7. 统一消息、待办和其他业务入口。
8. 运行手机端相关测试和全量 Node 测试。
9. 完成人工验收后发布。

后端过滤参数必须先于依赖它的手机端版本发布。步骤 1 至步骤 4 不依赖后端新增参数，可以先作为导航问题修复发布。

## 8. 文件级改动清单

### 8.1 手机端必改

| 文件 | 改动 |
|---|---|
| `uniappApp/utils/repairNavigation.js` | 新增统一业务类型和手机路径解析器 |
| `uniappApp/pages/index/index.vue` | 品质参数优先映射、隐藏普通整修首页入口 |
| `uniappApp/pages/exception/quality-repair/index.vue` | 支持 `repairNo` 直达及非品质单保护 |
| `uniappApp/pages/exception/repair-order/index.vue` | 支持普通整修详情直达及品质单保护 |
| `uniappApp/tests/repair-navigation-routing.test.mjs` | 新增路由分流测试 |
| `uniappApp/tests/quality-dispatch-mobile-parity.test.mjs` | 增加真实导航目录和页面边界断言 |

### 8.2 手机端按排查结果修改

| 范围 | 改动 |
|---|---|
| 工作台/消息/待办入口 | 统一调用 `resolveRepairMobilePath` |
| 零件、工单相关入口 | 保证 `create=1` 继续进入普通整修 |
| AI 品质任务入口 | 使用品质 `repairId` 进入品质页面 |

### 8.3 后端协作项

| 文件 | 改动 |
|---|---|
| `module_admin/entity/vo/repair_order_vo.py` | 增加可选 `exclude_flow_type` 查询字段 |
| `module_admin/dao/repair_order_dao.py` | 增加兼容 `NULL` 的排除条件 |
| 对应测试文件 | 增加列表隔离回归测试 |

### 8.4 Web 可选同步

| 文件 | 改动 |
|---|---|
| `ruoyi-fastapi-frontend/src/views/abnormal/repair/index.vue` | 普通模式传 `excludeFlowType=quality_dispatch` |

## 9. 风险与处理

### 风险 1：只按菜单名称判断

菜单名称可能再次调整，导致路由失效。

处理：以 `flowType/businessType` 为主，路径和标题只作为辅助。

### 风险 2：隐藏菜单后普通整修无法访问

处理：只隐藏首页展示，不删除页面注册、路径映射和业务直达入口。

### 风险 3：前端过滤导致分页错误

处理：通过后端 `excludeFlowType` 在查询阶段过滤，不在手机端过滤分页结果。

### 风险 4：历史单据 `flow_type` 为空

处理：后端排除品质单时显式保留 `NULL` 数据。

### 风险 5：消息只有单号，没有类型

处理：先查询单据详情或使用带 `flowType` 的精确列表查询，确认类型后再跳转。

### 风险 6：新旧版本发布顺序

处理：后端参数保持可选和向后兼容；后端过滤能力先发布，手机端后接入。

## 10. 回滚方案

### 手机端回滚

如果新路由解析异常：

1. 回滚首页对统一解析器的调用。
2. 恢复原静态菜单映射。
3. 保留两个页面和 API，不删除数据。

回滚不会影响后端单据和流程状态。

### 后端回滚

`excludeFlowType` 是可选查询参数。回滚 DAO 和查询模型后，旧客户端仍按原行为调用 `/system/repair/list`，不会影响新增、详情和流程接口。

## 11. 最终验收标准

以下条件全部满足后，本任务才算完成：

- [ ] 手机首页不展示独立“整修单管理”。
- [ ] 手机首页“品质异常处理”进入品质页面。
- [ ] 导航目录正常和降级两种模式结果一致。
- [ ] 普通整修页面及 `create=1` 发起能力保留。
- [ ] 品质消息/待办进入品质详情。
- [ ] 普通整修消息/待办进入普通详情。
- [ ] 品质单不能在普通页面编辑或删除。
- [ ] 普通整修单不能在品质页面执行品质动作。
- [ ] 普通整修列表不包含 `quality_dispatch`。
- [ ] 品质列表不包含普通整修记录。
- [ ] 历史 `flow_type IS NULL` 普通整修单仍可查询。
- [ ] 路由解析、导航目录和列表隔离测试通过。
- [ ] 手机端现有全量 Node 测试通过。
- [ ] 未修改或覆盖工作区中的无关变更。

## 12. 建议提交拆分

为便于审查和回滚，建议拆成以下提交：

```text
1. test: 增加整修入口分流测试
2. fix: 按品质流程参数映射手机端导航
3. feat: 完善品质与普通整修详情直达保护
4. feat: 支持普通整修列表排除品质单
5. test: 补充品质与普通整修跨端回归
```

每个提交只包含对应范围，不混入其他业务模块改动。
