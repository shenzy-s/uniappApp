# 采购工作台 V2 实施报告

## 已完成

- 后端 `purchase-todo-context` 增加 `summary`、`design-orders`、`orders` 三种视图，按完整筛选结果聚合后以 `projectKey` 分页。
- 返回统一稳定键、七类数量、唯一订单状态、父级状态分布和最紧急下一步；摘要响应不携带明细、报价、发货等大数组。
- 订单详情增加 `overview`、`details`、`quotes`、`fulfillment` 投影及对应子接口，概览不会触发权威明细读取。
- 移动端增加三层摘要折叠、订单底部 Sheet、四个懒加载 Tab、LRU/TTL 缓存、请求序号和局部合并。
- 移动端 API 角色通过 `activeRoleKey` options 透传，不再固定 `purchase_user`。
- 默认轮询间隔改为 45 秒，支持 30 至 60 秒范围，页面隐藏/卸载时停止，连续失败按 45/90/180 秒退避。
- `purchaseWorkbenchSummaryV2` 本地开关默认开启，设置为 `false`、`0` 或 `off` 可回退旧列表入口。

## 自动化验证

- `agent/backend/tests/test_purchase_workbench_v2_contract.py`: 4 passed。
- `uniappApp/tests/purchase-workbench-v2-contract.test.mjs`: 4 passed。
- Python 语法检查：通过。

## 环境验收

以下项目依赖真实账号、目标设备或发布环境，无法由本机静态测试替代：

- 10/100/500+ 订单账号的首屏响应体、P95、长任务和 10 分钟请求量基线。
- 微信开发者工具、最低配置 Android、主流 Android、iPhone 的弱网/超时/前后台切换验证。
- 同账号不同角色的 Web/移动端七类数量对账和权限灰度。
- 测试账号开启、比例灰度、指标观察及生产回滚演练。
