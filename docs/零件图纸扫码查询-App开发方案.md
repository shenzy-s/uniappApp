# 零件图纸扫码查询 · App 端开发方案

> 版本：v1（2026-10-27）
> 状态：**待用户确认后再改代码**
> 关联改造：ERP 侧二维码写码已全链路停用（`PART_DRAWING_QR_ENABLED = 0`），暂留图纸改为**直读 DXF 原图渲染**，系统不再写入/修改/合成任何二维码。

---

## 1. 目标与边界

### 1.1 用户口径（原文）
> 不在系统中对二维码重新进行编辑；不改二维码，使用专用扫码网页或 App 先让用户打开"扫码查询页面"，再由页面调用摄像头扫描**图纸上现有的二维码**自动查询。用户**不能直接使用普通微信扫一扫**，要用小程序 App 的扫码功能。系统对 `drawing/2d` 下的图纸**不做任何更改**，直接读取 dxf 显示。

### 1.2 本方案落地形态
| 维度 | 结论 |
| --- | --- |
| 入口 | **uniappApp（`D:\app\uniappApp`）底部导航「扫一扫」按钮**，不用微信扫一扫 |
| 扫描对象 | 图纸上**已存在的**二维码（由设计拆图/历史流程烧进 DXF，或本次一次性补落盘） |
| 查询结果 | 工单摘要 + 零件图纸大图（后端直读 DXF 渲染，**不叠二维码**） |
| 兜底 | 图纸无码 / 码损坏 → 页面内**手动输入「模具号 + 零件号」**查询 |
| ERP 侧 | 只新增**只读查询接口**；写码能力保持停用；图纸文件保持只读 |

### 1.3 不做的事
- 不在 ERP 日常流程（拆图、转正、排产、报工）里恢复任何写码动作。
- 不改 `drawing/2d` 下任何 dxf / png / dwg 文件。
- 不做微信扫一扫适配（用户明确排除）。

---

## 2. ⚠️ 关键前置发现（必须先决策）

**当前 `module_entrust/drawing/2d/M260063-P1/` 下 87 个 DXF，全部没有任何二维码图层、没有任何 XDATA。**

实测（ezdxf 逐文件扫描）：

```
DXF 总数: 87
带二维码的图纸数: 0
```

图层只有 `0 / Defpoints / MATER / DIE / <全周倒角层> / dim`；`appids` 只有 `ACAD / HATCHBACKGROUNDCOLOR / EZDXF`。
`drawing/2d_backup/M260063-P1/` 的 28 个写前备份同样是 0 个带码。

**含义**：用户说的"图纸上现有二维码"在这批图里**目前不存在**。因此方案必须包含「**一次性补落盘**」或「**无码也能查**」两条路之一，否则 App 扫不出任何东西。

> 用户提到"我会给你一张 dxf 图片，这张图片扫码出来的内容就作为你的分析基础"——该图片尚未提供。**待图片到位后需复核第 3 节的载荷格式假设**；若实际载荷与下文不一致，只需改 `utils/partDrawingScan.js` 的解析分支，不影响整体架构。

---

## 3. 扫码内容格式分析（后端唯一事实源）

图纸二维码载荷由 `ruoyi-fastapi-backend/module_admin/service/report_workbench_link_service.py::build_qr_payload()` 生成，**只有两种形态**：

### 3.1 形态 A：纯 URL（绝大多数，有报工链接时）

```
http://192.168.10.110:18080/production/workReportWorkbench?workOrderId=10519
http://192.168.10.110:18080/production/workReportWorkbench?moldNo=M260063-P1&partNo=DIE-01&route=SS-JM-WE
```

- `workOrderId` 有值 → **工单码**（可直接定位工单）
- 只有 `moldNo` + `partNo`（+`route`）→ **图纸码**（设计拆图阶段生成，无工单也能编码）
- 图纸码**必须是绝对地址**（相对路径烧进图纸后扫码无法跳转）

### 3.2 形态 B：多行文本（兜底，工单反查不到时）

```
厂内模号：M260063-P1
图号：DIE-01
工艺：线切割
工单：WO202610270001
```

### 3.3 形态 C：`/scan/work-order/{id}` 路径（电子工单码，App 现已支持）

App 现有 `utils/scanWorkOrder.js::parseWorkOrderScanResult()` 已能解析：
- `/scan/work-order/123` 路径
- JSON `{"type":"work_order","id":123}`

**但完全不认识形态 A 的 `/production/workReportWorkbench?...` URL，也不认识形态 B 的文本。** 这就是要补的核心能力。

### 3.4 后端反解函数（可直接复用同一套口径）

`report_workbench_link_service.py::parse_qr_url(text)` 已实现：

```python
{'kind': 'work_order'|'part'|'text', 'work_order_id', 'mold_no', 'part_no', 'route', 'url'}
```

> App 端用 JS 复刻同一判定，**不要在 App 里另造一套识别规则**，避免两边漂移。

---

## 4. 总体架构

```
┌─────────────────────────── App（uniappApp）───────────────────────────┐
│                                                                        │
│  bottom-nav.vue  「扫一扫」按钮                                         │
│        │                                                               │
│        ▼                                                               │
│  utils/businessScan.js  scanBusinessCode()  ← 改造：新增图纸码分支       │
│        │                                                               │
│        ├─ 图纸码（URL / 文本）→ utils/partDrawingScan.js  【新增】       │
│        │        │                                                      │
│        │        ▼                                                      │
│        │  pages/part-drawing-scan/detail.vue  【新增页面】              │
│        │        │  ├─ 有 workOrderId → 直接取图                         │
│        │        │  ├─ 只有 moldNo/partNo → 反查工单 → 取图              │
│        │        │  └─ 文本型/无码 → 手动输入模具号+零件号               │
│        │                                                               │
│        ├─ 电子工单码（/scan/work-order/{id}）→ 原有逻辑，不动            │
│        └─ 供应商送货码 → 原有逻辑，不动                                  │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌──────────────────── ERP 后端（FastAPI，只读新增）─────────────────────┐
│  GET /production/workOrder/{id}/part-drawing?variant=full   已存在     │
│  GET /production/workOrder/part-drawing-lookup?mold_no&part_no  【新增】│
│  GET /production/workOrder/{id}                                已存在  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 5. App 端改动清单

### 5.1 新增 `utils/partDrawingScan.js`（纯函数，无副作用）

职责：把任意扫码原始文本解析成统一结构，**不抛异常**。

```js
// 返回值统一为：
// {
//   kind: 'work_order' | 'part' | 'text' | '',
//   workOrderId: '', moldNo: '', partNo: '', route: '', raw: ''
// }

export function parsePartDrawingScanResult(rawText) { /* ... */ }
export function canOpenPartDrawingScan(rawText) { return !!parsePartDrawingScanResult(rawText).kind }
export function openPartDrawingFromScanText(rawText) { /* 登录态判断 + navigateTo */ }
```

解析顺序（与后端 `parse_qr_url` 对齐）：
1. 去空白；空串返回 `kind=''`
2. 试 `URL()` 解析：`pathname` 归一化后等于 `/production/workReportWorkbench` →
   - `workOrderId` 非空 → `kind='work_order'`
   - 否则 `moldNo`/`partNo` 任一非空 → `kind='part'`
3. 试 JSON：`{"type":"part_drawing","moldNo":"...","partNo":"..."}`（预留，给未来新码用）
4. 试多行文本：逐行匹配 `厂内模号：X` / `图号：X` / `工艺：X` / `工单：X`
   - 拿到模号+图号 → `kind='text'`（按 `part` 处理，走反查）
   - 只拿到工单号 → `kind='text'` 且 `orderNo` 非空（走工单号反查）
5. 都不中 → `kind=''`

> **命名提醒**：文件叫 `partDrawingScan` 而不是复用 `scanWorkOrder.js`，是因为后者已被登录页的 `consumePendingScanWorkOrderUrl` 依赖，改动面会扩散。

### 5.2 改造 `utils/businessScan.js`

在 `scanBusinessCode()` 的 `success` 回调里，**在原有分支之前**插入图纸码分支：

```js
uni.scanCode({
  scanType: ['qrCode'],
  success: (result) => {
    const rawValue = result.result || result.path || result.rawData || ''
    // ① 图纸码优先：URL 形态的 workReportWorkbench 链接图纸/工单都可能带
    if (canOpenPartDrawingScan(rawValue)) {
      openPartDrawingFromScanText(rawValue)
      return
    }
    // ② 以下保持原样
    if (canScanDelivery && parseSupplierDeliveryQr(rawValue)) { ... }
    if (canScanWorkOrder && parseWorkOrderScanResult(rawValue)) { ... }
    showPlatformNotice('未识别到可处理的业务二维码', { icon: 'none' })
  },
  ...
})
```

同时更新 `canScanBusinessCode()`：加上图纸扫码权限判定（见 5.5）。

### 5.3 新增页面 `pages/part-drawing-scan/detail.vue`

页面分三段，**加载顺序即查询优先级**：

| 段 | 触发条件 | 动作 |
| --- | --- | --- |
| A. 工单摘要卡 | `kind==='work_order'` 或有 `workOrderId` | `GET /production/workOrder/{id}` 显示工单号/模具/零件/工序/数量/交期 |
| B. 图纸大图卡 | 始终显示 | 有 `workOrderId` → 直接 `GET /production/workOrder/{id}/part-drawing?variant=full`；只有模号+零件号 → 先 `part-drawing-lookup` 拿 `work_order_id` 再取图 |
| C. 手动查询卡 | 始终显示（兜底） | 两个输入框（模具号 / 零件号）+「查询」按钮，走 B 段同一条链路 |

**图片显示要点**：
- `uni.request` 拿到的 PNG 是二进制，App 端要用 `responseType: 'arraybuffer'`，再 `uni.base64ArrayBuffer` / 写临时文件后 `<image :src>`。**不能**直接把接口 URL 塞进 `<image src>`（接口要 `Authorization: Bearer` 头，`<image>` 不带 token 会 401）。
- 大图支持双指缩放：用 `uni.previewImage` 不合适（它只能看已下载图片），建议页面内 `<image mode="widthFix">` + 包裹可缩放容器；若嫌重，第一版可只做「点击看图」调 `uni.previewImage`，需要先把 arraybuffer 落成临时文件。

**加载态**：DXF 首次渲染最坏约 25~50s（12476 实体的大图），页面必须给明确 loading 文案（"图纸渲染中，大图约需 30 秒"），并提供「取消」。二次打开命中缓存是毫秒级。

### 5.4 `pages.json` 注册

在 `subPackages` 新增（或并入 `work-order-scan` 分包，**建议并入**，复用同一个 api/request 与登录守卫）：

```json
{
  "root": "pages/work-order-scan",
  "pages": [
    { "path": "detail", "style": { "navigationBarTitleText": "电子工单" } },
    { "path": "part-drawing", "style": { "navigationBarTitleText": "零件图纸" } }
  ]
}
```

路由：`/pages/work-order-scan/part-drawing?moldNo=&partNo=&workOrderId=&route=`

### 5.5 权限

`pages/work-order-scan/constants/workReport.js` 的 `WORK_ORDER_SCAN_ACCESS_PERMISSIONS` 是 `PROCEDURE_WORK_REPORT_ACCESS_PERMISSIONS + WORK_ORDER_REPORT_ACCESS_PERMISSIONS` 的并集。

图纸查看权限建议**复用同一组**（现场报工人本来就要看图），不新增权限码，避免后台再配一遍。若要收紧，再单独加 `part:drawing:scan` 并在 `sys_role_menu` 配好。

---

## 6. 后端配套改动（只读，无写码）

### 6.1 新增 `GET /production/workOrder/part-drawing-lookup`

入参 `mold_no`、`part_no`（或 `order_no`），返回：

```json
{
  "code": 200,
  "data": {
    "work_order_id": 10519,
    "mold_no": "M260063-P1",
    "part_no": "DIE-01",
    "order_no": "WO202610270001",
    "operation_count": 5,
    "status": 0,
    "has_drawing": true
  }
}
```

用途：App 拿到「只有模号+零件号」的图纸码时反查工单。查不到返回 404 + `reason='no_work_order'`（App 仍可显示手动输入框）。

> 实现提示：直接查 `work_order` 表按 `(mold_no, part_no)` 取未取消的最新一条即可，逻辑与 `part_drawing_qr_service._resolve_target()` 同源，**复用那个函数**不要重写。

### 6.2 已有接口无需改动

- `GET /production/workOrder/{id}/part-drawing?variant=thumb|full` — 已改为直读 DXF 渲染，不叠二维码。
- `POST /production/workOrder/{id}/part-drawing-qr` — 已返回 410。
- `GET /production/part-qr/png|url` — 已返回 410。

### 6.3 一次性二维码补落盘（**单独决策，不进日常流程**）

因为第 2 节发现当前图纸无码，若要「扫图纸码」必须补一次。建议做成**独立脚本**，由管理员显式执行：

`ruoyi-fastapi-backend/scripts/write_part_qr_once.py`

```
用法：
  python scripts/write_part_qr_once.py --mold M260063-P1 --dry-run
  python scripts/write_part_qr_once.py --mold M260063-P1 --backup-dir <备份目录>
```

要求：
1. **默认 `--dry-run`**，必须显式加 `--confirm` 才真写。
2. 写前把每个 DXF 复制到 `--backup-dir`（默认 `drawing/2d_backup/<mold>/<part>__<时间戳>.dxf`），保留原文件名规则（与 2026-10-27 恢复时用的命名一致，便于回溯）。
3. 只写指定模具目录，**不接受全库通写**。
4. 复用 `part_drawing_qr_dxf_service.write_qr_for_split_dir()`，但脚本内**临时绕过总开关**（显式传 `force=True` 或在脚本内 set 环境变量后 restore），并在开头打印红色警告 + 要求交互确认。
5. 写完打印 md5 前后对照表。
6. 载荷用 `build_qr_payload(mold_no, part_no, report_url=build_part_url(...))`，即**图纸码**（`?moldNo=&partNo=&route=`），不要用工单码——工单码在工单取消/重排后会失效，图纸码长期稳定。

> 备选：如果不想动图纸文件，就**只做 5.3 的 C 段手动输入**，现场凭模具号+零件号查。这条零风险，建议作为第一版必做，二维码落盘作为第二版可选。

---

## 7. 分阶段实施建议

| 阶段 | 内容 | 风险 |
| --- | --- | --- |
| **P0（建议先做）** | 5.1 + 5.2 + 5.3 的 A/B/C 段 + 6.1；**不落盘任何二维码**，纯手动输入 + 扫已有的电子工单码 | 零（全新增代码，不动现有链路） |
| **P1** | 一次性补落盘脚本 6.3，给指定模具写图纸码；App 扫码验证 | 中（会改 DXF 文件，但有备份 + md5 校验 + dry-run） |
| **P2** | H5 扫码查询页 `http://192.168.10.110:18080/scan/part-drawing`（用户提到"专用扫码网页"） | 低（纯新增前端页） |

---

## 8. 验证清单

P0 完成后逐条核对：

- [ ] App 底部「扫一扫」在无权限账号下隐藏 / 提示「当前账号无扫码权限」
- [ ] 扫一个**真实的图纸二维码**（形态 A URL）→ 跳到图纸页，显示工单摘要 + 大图
- [ ] 扫 `?moldNo=&partNo=` 型图纸码 → 反查到工单并出图
- [ ] 扫形态 B 多行文本 → 正确提取模号/图号并反查
- [ ] 扫无关二维码（如微信名片）→ 提示「未识别到可处理的业务二维码」，不崩
- [ ] 图纸页手动输入 `M260063-P1` + `DIE-01` → 出图
- [ ] 手动输入不存在的零件号 → 友好提示「暂无拆图」，不白屏
- [ ] 大图首次打开有明确 loading 文案，不会因 30s 渲染被误判为失败
- [ ] 未登录扫码 → 提示先登录，登录后自动跳到图纸页（复用 `PENDING_SCAN_WORK_ORDER_URL` 同套机制）
- [ ] 接口 401/403 → 走既有 token 失效刷新逻辑，不反复弹错
- [ ] **ERP 侧 `drawing/2d` 下 87 个 DXF 的 md5 与改造前完全一致**（P0/P2 都不该动文件）

---

## 9. 风险与回退

| 风险 | 影响 | 规避 |
| --- | --- | --- |
| 图纸实际无码（当前实测 0/87） | 扫码功能空转 | P0 的手动输入兜底是必做项；P1 落盘前先 dry-run |
| 载荷格式与第 3 节假设不符 | 解析失败 | 只改 `partDrawingScan.js` 一个文件；用户提供 dxf 图片后先复核 |
| DXF 渲染慢（大图 25~50s） | App 端等待久 | loading 文案 + 取消按钮；后端已有内存/磁盘/进程池三级缓存，二次毫秒级 |
| 改 DXF 后现场图纸与系统不一致 | 加工端拿到的图被改 | 落盘脚本强制备份 + md5 对照；P1 前与现场确认 |
| App 端 `<image>` 带不了 token | 图片 401 | 用 `uni.request` + `responseType:'arraybuffer'` 取流，不用 `<image src>` 直连接口 |

---

## 10. 待用户确认的问题

1. **第 2 节的发现是否认可**：当前 87 张图纸确实没有二维码。是走「P1 一次性落盘」还是「只做 P0 手动输入」？
2. **dxf 图片**：用户答应提供的那张带码 dxf 图片尚未到位，请提供后复核第 3 节载荷格式。
3. **扫码落地面**：只做 App，还是 App + H5 扫码页都要？
4. **权限**：图纸扫码是否复用现有报工权限组，还是单独加权限码？
