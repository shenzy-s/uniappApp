# 工程联络单拍照 OCR — 实施记录

> 2026-11-07 实施。入口按需求放在常用工具「扫码」左侧，对所有登录账号开放；识别链路 100% 复用 MoldPilot 既有 OCR 管线（B 方案），小程序不持有任何识别服务凭据。

## 一、链路

```
小程序拍照 → 长边 1600 压缩 → POST /contact/photo-intakes(ERP 9099 代理)
  → MoldPilot /api/mobile/contact-photo-intakes（服务凭据 + ERP 身份）
  → document_intake + DocumentOcrJob(PRECLASSIFY) 入队
  → document_worker：inspect_document → PaddleOCR → 文档模型抽取 → 分类快照
  → 小程序 3s 轮询 → 人工核对 → confirm（单文件闸门 + 幂等）
```

识别、字段抽取、版面补格、逐字来源校验均未改动。

## 二、改动清单

### 小程序（uniappApp）

| 文件 | 改动 |
|---|---|
| `components/dashboard-workbench/dashboard-workbench.vue` | `toolEntries` 首位插入 `{ key:'photo', label:'拍照', icon:'camera', action:'photo' }`；`openTool` 新增 photo 分支（仅 `sourceType:['camera']` + 跳转识别页，不发请求） |
| `pages/exception/contact-capture/index.vue` | 新增识别页：canvas 2d 缩边 1600 → 上传 → 3s 轮询 → 字段/冲突展示 → 确认/重试 |
| `api/common/contactPhoto.js` | 上传与查询封装，仅访问 ERP 代理 |
| `pages.json` | `pages/exception` 分包注册 `contact-capture/index` |
| `tests/contact-photo-capture.test.mjs` | 7 条契约测试（入口位置、无权限过滤、先压缩后上传、轮询清理、幂等、不直连 OCR） |

### ERP（management-system/ruoyi-fastapi-backend）

| 文件 | 改动 |
|---|---|
| `module_admin/controller/contact_photo_controller.py` | 新增 4 个端点，`PreAuthDependency` 登录即可用，无 `UserInterfaceAuthDependency`（即对所有账号开放） |
| `module_admin/service/contact_photo_proxy_service.py` | httpx 转发，注入 `X-Erp-User-Id/Name/Department` 与服务凭据 |

### MoldPilot

| 文件 | 改动 |
|---|---|
| `domain_packs/mold/erp/commercial/contact_photo_intake.py` | 新增：创建/查询/确认/重试；ERP 身份即时建号；复用 `contract_intake` |
| `domain_packs/mold/config.py` | `mobile_photo_secret`、`mobile_photo_max_bytes` |
| `app/files.py` | 新增 purpose `ENGINEERING_CONTACT_PHOTO`：上传仅校验账号在职、`readable/uploaded_file` 放行本人、会话归档隐藏 |
| `domain_packs/mold/file_policy.py` | 该 purpose 只按「本人 + 在职」判定 |
| `domain_packs/mold/manifest.py` | 跳过通用 `after_files_uploaded`（避免重复入队）、注册路由 |
| `tests/test_contact_photo_intake.py` | 8 条边界测试 |

## 三、接口契约

| 方法 | 路径（ERP 侧） | 说明 |
|---|---|---|
| POST | `/contact/photo-intakes?request_key=&filename=` | multipart `file`，返回识别批次 |
| GET | `/contact/photo-intakes/{intake_id}` | 状态 + `extracted` + `conflicts` + `field_labels` |
| POST | `/contact/photo-intakes/{intake_id}/confirm?idempotency_key=` | body `{classification_id}` |
| POST | `/contact/photo-intakes/{intake_id}/retry` | 仅 `OCR_FAILED` 可用 |

MoldPilot 对应路径为 `/api/mobile/contact-photo-intakes`，需要头：`Authorization: Bearer <MOLD_MOBILE_PHOTO_SECRET>`、`X-Erp-User-Id`。

## 四、环境变量

| 位置 | 变量 |
|---|---|
| `Moldpolit/.env` | `MOLD_MOBILE_PHOTO_SECRET`（本次生成）、`MOLD_MOBILE_PHOTO_MAX_BYTES` |
| `ruoyi-fastapi-backend/.env.dev` | `MOLDPILOT_MOBILE_BASE_URL`、`MOLDPILOT_MOBILE_PHOTO_SECRET`（必须与上行一致）、`MOLDPILOT_MOBILE_TIMEOUT_SECONDS` |

两侧密钥不一致或留空时，接口返回「工程联络单识别服务尚未配置」。

## 五、与"共用同一数据库"的关系

本次**未**改动数据库拓扑。现状仍是：MoldPilot 业务表在 `moldpilot` 库，ERP 在 `erp` 库，二者通过只读桥 + 单表直写（`entrust_agent_notifications`）通信。因此：

- 识别结果落在 MoldPilot 的 `document_intake*`，ERP 侧目前不直接可见；
- 若要落地"三端同库"，按 `erp` 实例 + 独立 `moldpilot` schema 迁移，并同步更新 `scripts/check_runtime.py` 的版本表与必需表列检查，否则一键启动会明确退出；
- 迁移完成后本链路零改动即可生效（接口已按身份与用途解耦，不依赖库位置）。

## 六、验证状态

- 已通过：MoldPilot 8 条边界测试、小程序 7 条契约测试、`app.api` 路由注册（303 条路径含 4 条新端点）、ERP 控制器与原服务导入。
- **【2026-11-07 15:35 已全链路实测】**以服务令牌直连 MoldPilot 新端点，用合成工程联络单图片完成：上传（含 ERP 用户即时建号）→ 队列 → PaddleOCR → 文档模型抽取（DeepSeek）→ 10 个字段正确返回（客户/责任部门/申请日期/完成日期/品名/模具编号/产品料号/变更说明全文/申请人/审核），置信度 0.97，复选框按设计拒猜并记 conflicts；确认接口与幂等重放均通过。ERP 代理（9099）路由已生效（未登录返回 401）。
- 实测发现并修复：拍照批次的承载会话按设计归档隐藏，`confirm_engineering_contact` 原会拒绝归档会话；已对 `ENGINEERING_CONTACT_PHOTO` 单文件批次放行（`contract_intake._mobile_photo_batch`）。既有 `test_archived_conversation_cannot_confirm` 等用例因隔离测试库（192.168.10.99）不可达在本机无法执行，非本次改动引入。
- 运行态：8001（API）、document_worker、18081（PaddleOCR）、9099（ERP 代理）均为新代码/正常；19080、5173 未动。
- 待用户执行：HBuilderX「发行 → 小程序-微信」→ `npm run check:mp-size` → 微信开发者工具打开 `unpackage/dist/build/mp-weixin` 预览/真机（注意 `constants/app.js` 的 test.host 是否为当前 WLAN IPv4）。
- 已知前提：`document_worker` 未运行时任务停在 `QUEUED`，页面会提示"识别耗时较长"。
