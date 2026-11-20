import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const read = (path) => readFileSync(`${root}${path}`, "utf8");

const page = read("pages/exception/contact-sheet/index.vue");
const api = read("api/common/contactSheet.js");
const capture = read("pages/exception/contact-capture/index.vue");
const backend = read("../Moldpolit/backend/domain_packs/mold/erp/change/mobile_contact_sheet.py");
const personnelMatching = read("../Moldpolit/backend/domain_packs/mold/erp/change/contact_personnel_matching.py");
const sheetModel = read("../Moldpolit/backend/domain_packs/mold/erp/change/contact_sheet.py");
const webPaper = read("../Moldpolit/web/src/domain-packs/mold/components/ContactSheetPaper.vue");
const webDialog = read("../Moldpolit/web/src/domain-packs/mold/components/EngineeringContactSheetDialog.vue");

test("小程序填表页提交的字段与 SheetForm 完全一致", () => {
  for (const key of [
    "customerName", "responsibleDepartment", "applicationDate", "completionDate",
    "productName", "moldNumber", "productRef", "urgency", "changeCategories",
    "description", "countermeasure", "units", "pricingNote", "totalAmount",
    "approvedBy", "reviewedBy", "appliedBy",
  ]) {
    assert.match(page, new RegExp(`${key}\\s*:`), `缺少与 SheetForm 对应的字段 ${key}`);
    assert.match(sheetModel, new RegExp(`${key}\\s*:`), `SheetForm 中不存在 ${key}`);
  }
  for (const key of ["label", "checked", "signature", "completionDate", "workContent", "hours", "amount", "remark"]) {
    assert.match(page, new RegExp(`${key}:`), `SheetUnit 缺少 ${key}`);
  }
});

test("请求体与 Web sheetSubmission 同构：request_key + file_id + form", () => {
  assert.match(page, /return \{ request_key: submissionKey, \.\.\.body \}/);
  assert.match(page, /const body = \{ file_id: fileId\.value \|\| null, form: fields \}/);
  assert.match(api, /http\.post\('\/contact\/sheet\/submit', payload\)/);
});

test("校验规则与 Web validateContactSheet 一致", () => {
  for (const message of ["请填写客户", "请填写模具编号", "请填写变更说明", "请至少勾选一项变更种类"]) {
    assert.match(page, new RegExp(message));
  }
  assert.match(page, /完成日期不能早于申请日期/);
});

test("复用同一套字典：单位/变更种类/紧急程度来自 MoldPilot", () => {
  assert.match(api, /http\.get\('\/contact\/sheet\/options'\)/);
  assert.match(backend, /contact_sheet\.UNIT_LABELS/);
  assert.match(backend, /contact_sheet\.SheetSubmit/);
  assert.match(backend, /contact_sheet\.submit_sheet\(db, user, data\)/);
  assert.doesNotMatch(backend, /class SheetForm|class SheetUnit/, "不得在小程序入口重定义表单 Schema");
});

test("识别完成后直接进入同一张联络单，不经过确认页", () => {
  assert.match(capture, /pages\/exception\/contact-sheet\/index\?/);
  assert.match(capture, /intake=\$\{encodeURIComponent\(data\.intake_id\)\}/);
  assert.match(capture, /uni\.redirectTo/);
  assert.doesNotMatch(capture, /确认识别结果|填写并提交联络单|识别字段|需人工核对/);
});

test("表格页按纸质工程变更申请联络单模板还原", () => {
  for (const text of ["青岛瑞利杰金属有限公司", "工程变更申请联络单", "RJLJR-COP-04-01", "版本号：B/0", "页码：1/1"]) {
    assert.match(page, new RegExp(text), `缺少纸质抬头/页脚 ${text}`);
  }
  for (const label of [
    "客户", "责任部门", "申请日期", "计划完成日期", "品名", "模具编号", "产品料号",
    "变更种类", "变更说明", "对策", "相关单位", "计价", "金额合计", "批准", "审核", "申请",
  ]) {
    assert.match(page, new RegExp(label), `纸质模板缺少栏位 ${label}`);
    assert.match(webPaper, new RegExp(label), `与 Web 模板栏位不一致：${label}`);
  }
  assert.match(page, /紧急程度/);
  assert.match(webPaper, /v-for="\(label,key\) in urgencies"/, "Web 模板的紧急程度由字典渲染，无固定表头文字");
  assert.match(page, /工艺计价栏/);
});

test("每一格都可编辑，识别结果自动带入且不输出识别结果清单", () => {
  assert.match(page, /识别结果已自动带入，可核对修改/);
  assert.match(webDialog, /识别结果已自动带入，可核对修改/);
  assert.doesNotMatch(page, /确认识别结果|识别字段|需人工核对/);
  for (const key of [
    "customerName", "responsibleDepartment", "productName", "moldNumber", "productRef",
    "description", "countermeasure", "pricingNote", "totalAmount", "projectCode",
  ]) {
    assert.match(page, new RegExp(`onInput\\('${key}', \\$event\\)`), `${key} 应可在表格格子里直接编辑`);
  }
  for (const key of ["approvedBy", "reviewedBy", "appliedBy"]) {
    assert.match(page, new RegExp(`key: '${key}'`), `签名行缺少 ${key}`);
  }
  assert.match(page, /onInput\(row\.key, \$event\)/, "批准/审核/申请签名格应可编辑");
  for (const key of ["workContent", "hours", "amount", "remark"]) {
    assert.match(page, new RegExp(`onUnitInput\\(unit, '${key}'`), `相关单位 ${key} 应可编辑`);
  }
  assert.match(page, /class="unit-cell sign-cell" @click="openPersonnelPicker\(unit\)"/, "签名整格应可点开人员下拉");
  assert.match(page, /onUnitDate\(unit, \$event\)/, "相关单位完成时间应可通过日期选择编辑");
  assert.match(page, /prefillFromRecognition/);
});

test("表格保存后提交审批：两个独立按钮 + 按文件维度存草稿", () => {
  assert.match(page, /@click="save">保存/);
  assert.match(page, /提交审批/);
  assert.match(page, /function save\(\)[\s\S]{0,180}saveDraft\(\)/);
  assert.match(page, /DRAFT_PREFIX \+ \(fileId\.value \|\| 'new'\)/);
  assert.match(page, /clearDraft\(\)/);
});

test("相关单位签名可按部门下拉选择 MoldPilot 在职人员", () => {
  // 后端：只读映射，按 UNIT_LABELS 的 9 个部门给出人员姓名
  assert.match(personnelMatching, /def unit_personnel_map\(db\)/, "缺少部门人员映射函数");
  assert.match(personnelMatching, /AssignmentGroup[\s\S]{0,200}DEPARTMENT/, "映射需按 DEPARTMENT 组过滤");
  assert.match(personnelMatching, /_department_name/, "部门名需复用既有归一化（去「部/部门」后缀）");
  // 机加部不在本系统人员配置里，名单取自 ERP「排班配置 → 人员名单」
  assert.match(personnelMatching, /def erp_machining_workers\(\)/, "机加部名单需单独取 ERP 排班人员");
  assert.match(personnelMatching, /public\.scheduling_worker/, "需查询 ERP 排班人员表");
  assert.match(personnelMatching, /label == ERP_MACHINING_UNIT/, "机加部需走 ERP 名单分支");
  assert.match(personnelMatching, /_ERP_ROSTER_TTL_SECONDS/, "跨库查询需有缓存，避免每次进页面都查 ERP");
  assert.match(backend, /'unit_personnel': unit_personnel_map\(db\)/, "options 需返回 unit_personnel");
  // 前端：整个签名格可点即弹人员列表，选中写入签名；名单外的人走手动输入
  assert.match(page, /data\?\.unit_personnel \|\| \{\}/, "选项需读取 unit_personnel");
  assert.match(page, /function openPersonnelPicker\(unit\)/, "缺少打开人员下拉的函数");
  assert.match(page, /function pickPersonnel\(name\)[\s\S]{0,160}unit\.signature = name/, "选中人员需写入签名");
  assert.match(page, /unit-cell sign-cell" @click="openPersonnelPicker\(unit\)"/, "整个签名格应可直接点开下拉");
  assert.doesNotMatch(page, /sign-pick/, "不再需要单独的「选」按钮");
  assert.match(page, /function openManualInput\(\)[\s\S]{0,420}editable: true/, "名单外需有手动输入入口");
});

test("底部按钮栏与可编辑区不再重叠，避免点保存时输入框抢焦点", () => {
  // 页面改为「scroll-view 占满剩余高度 + 按钮栏在流内」，按钮不再 fixed 覆盖在输入框之上
  assert.match(page, /<scroll-view scroll-y class="sheet-scroll">/, "内容区需改为 scroll-view");
  assert.match(page, /\.page \{[^}]*display: flex/, "页面需为纵向 flex 布局");
  assert.match(page, /\.sheet-scroll \{[^}]*flex: 1/, "滚动区需占据剩余高度");
  assert.doesNotMatch(page, /\.submit-bar \{[^}]*position: fixed/, "按钮栏不应再 fixed 覆盖内容");
  assert.match(page, /\.submit-bar \{[^}]*flex: none/, "按钮栏需固定在 flex 布局底部且不可压缩");
});

test("字典接口失败时仍有完整填写内容，且兜底字典与 MoldPilot 常量一致", () => {
  const fallback = page.slice(page.indexOf("const FALLBACK_OPTIONS = {"), page.indexOf("const options = reactive"));
  for (const code of [
    "CUSTOMER_CHANGE", "DESIGN_ISSUE", "ASSEMBLY_ISSUE", "MACHINING_ISSUE",
    "OUTSOURCE_DEFECT", "COST_REDUCTION", "PROCESS_IMPROVEMENT", "OTHER",
  ]) {
    assert.match(fallback, new RegExp(`${code}:`), `兜底字典缺少变更种类 ${code}`);
    assert.match(backend, new RegExp(`'${code}'`), `MoldPilot 字典缺少变更种类 ${code}`);
  }
  for (const code of ["NORMAL", "URGENT", "CRITICAL"]) {
    assert.match(fallback, new RegExp(`${code}:`), `兜底字典缺少紧急程度 ${code}`);
    assert.match(backend, new RegExp(`'${code}'`), `MoldPilot 字典缺少紧急程度 ${code}`);
  }
  for (const label of ["设计部", "机加部", "组立部", "品质部", "生 管", "项目部", "业务部", "生技部", "冲压部"]) {
    assert.match(fallback, new RegExp(label), `兜底字典缺少相关单位 ${label}`);
    assert.match(sheetModel, new RegExp(label), `SheetForm UNIT_LABELS 缺少 ${label}`);
  }
  assert.match(page, /v-if="optionsError"/, "字典失败需有常驻错误条，不能静默渲染空表格");
  assert.match(page, /@click="loadOptions">重新加载/, "字典失败需可重试");
  assert.match(page, /catch \(error\) \{[\s\S]{0,500}FALLBACK_OPTIONS\.units/, "失败分支必须填入兜底单位");
});
