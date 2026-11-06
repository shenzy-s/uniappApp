import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const apiSource = readFileSync(new URL("../pages/material/api/aiConversation.js", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../pages/material/aiConversation/index.vue", import.meta.url), "utf8");
const contractSource = readFileSync(new URL("../utils/aiConversationContract.js", import.meta.url), "utf8");

test("material AI requests the same complete role queue as the web page", () => {
  assert.match(apiSource, /getRoleQueueSummary\(options = \{\}\)/);
  assert.match(apiSource, /itemLimit=\$\{itemLimit\}/);
  assert.match(apiSource, /syncErpState=\$\{options\.syncErpState === false \? 'false' : 'true'\}/);
  assert.match(apiSource, /forceRefresh=true/);
  assert.match(pageSource, /getRoleQueueSummary\(\{ itemLimit: 200, forceRefresh, syncErpState: true \}\)/);
  assert.match(pageSource, /setInterval\(\(\) => \{/);
  assert.match(pageSource, /loadTodo\(true, true\)/);
});

test("material AI keeps handoff and finished-inbound todo data separate", () => {
  assert.match(pageSource, /production_material_handoff_batch/);
  assert.match(pageSource, /production_finished_inbound_material_batch/);
  assert.match(pageSource, /item\.moldNo \|\| item\.moldCode/);
  assert.match(pageSource, /item\.quantity \?\? item\.inboundQuantity/);
  assert.match(pageSource, /task\.summary \|\| task\.description/);
  assert.match(contractSource, /task\.subtitle/);
  assert.match(pageSource, /selectHandoffTasks\(ids, selecting\)/);
  // 委外转库按 6 条小批提交，且只移除真正处理成功的待办
  assert.match(pageSource, /confirmHandoffTasks\('material', batch\)/);
  assert.match(pageSource, /removeLocalHandoffItems\(\[\.\.\.processedIds, \.\.\.finishedInboundIds\]\)/);
  assert.match(pageSource, /type="checkbox"/);
  assert.match(pageSource, /已处理/);
  assert.match(pageSource, /selectedHandoffItemIds\.value = todoRows\.value\.flatMap/);
});

test("material preparation mirrors the web shift-project-mold grouping", () => {
  assert.match(pageSource, /preparationWindowGroups\(task\)/);
  assert.match(pageSource, /preparation-shift-head/);
  assert.match(pageSource, /preparationShiftLabel = item =>/);
  assert.match(pageSource, /preparationProjectGroupsForItems\(task, shift\.records, shift\.key\)/);
  assert.match(pageSource, /bucket === 'night_shift'[\s\S]*?夜班班次领料/);
  assert.match(pageSource, /bucket === 'day_shift_current' \|\| bucket === 'next_day_shift'[\s\S]*?白班班次领料/);
});

test("material detail confirmation submits selected line keys instead of only closing the dialog", () => {
  assert.match(pageSource, /const materialLineApiKey = \(row, index\) => \{[\s\S]*?row\?\.lineKey[\s\S]*?scheduleWindowKey/);
  assert.match(pageSource, /const materialLineSelectionKey = \(item, row, index\) => `\$\{itemId\(item\)[\s\S]*?materialLineApiKey\(row, index\)\}`/);
  assert.match(pageSource, /async function confirmMaterialDetail\(\) \{[\s\S]*?const materialSelections = activeMaterialItems\.value[\s\S]*?taskId: itemId\(item\)[\s\S]*?apiKey: materialLineApiKey\(line, index\)[\s\S]*?const claimTaskIds = activeMaterialItems\.value[\s\S]*?selectHandoffTasks\(claimTaskIds, true\)[\s\S]*?confirmHandoffTasks\('material', taskIds, materialSelections\)[\s\S]*?removeLocalHandoffItems\(taskIds\)[\s\S]*?await loadTodo\(true\)/);
  assert.match(pageSource, /:disabled="submitting \|\| \(!activeMaterialDetailReadonly && !selectedMaterialDetailKeys\.length\)"/);
});

test("machine transfer todos use the web project, mold, and part hierarchy with scoped switching", () => {
  assert.match(pageSource, /v-else-if="category\.key === 'machine_transfer'"/);
  assert.match(pageSource, /machineTransferProjectGroups\(task\)/);
  assert.match(pageSource, /machine-transfer-switcher/);
  assert.match(pageSource, /switchMachineTransferProject\(task, project\)/);
  assert.match(pageSource, /switchMachineTransferMold\(task, mold\)/);
  assert.match(pageSource, /const machineTransferVisibleProjectGroups = task =>/);
  assert.match(pageSource, /const machineTransferVisibleItems = task => machineTransferVisibleProjectGroups\(task\)/);
  assert.match(pageSource, /const selectedMachineTransferCount = task => machineTransferVisibleItems\(task\)/);
  assert.match(pageSource, /machineTransferPartGroupsForItems\(task, mold\.items, mold\.key\)/);
  assert.match(pageSource, /itemField\(transfer, 'partNo', 'part_no'\)/);
  assert.match(pageSource, /优先级[\s\S]*?APS 加工时间[\s\S]*?周转明细/);
  assert.match(pageSource, /const machineTransferItemView = item => \{[\s\S]*?previousDevice[\s\S]*?nextDevice[\s\S]*?transferDetail: `\$\{previousDevice\} → \$\{nextDevice\}`/);
  assert.match(pageSource, /machineTransferProjects\.length} 个项目，[\s\S]*?machineTransferMolds\.size} 个模具/);
});

test("temporary-to-semi-finished transfer todos group by outsource project, order, process, and parts", () => {
  assert.match(pageSource, /v-else-if="isOutsourceTransferCategory\(category\.key\)"/);
  assert.match(pageSource, /OUTSOURCE_TRANSFER_RECORD_TYPES = \{[\s\S]*?semi_finished_transfer: 'outsource_temp_to_semi'[\s\S]*?semi_finished_to_temp: 'outsource_semi_to_temp'/);
  assert.match(pageSource, /const outsourceTransferProcessGroups = \(task, categoryKey = 'semi_finished_transfer'\) => \{[\s\S]*?projectIdentity[\s\S]*?orderIdentity[\s\S]*?process::\$\{label\}/);
  assert.match(pageSource, /outsourceTransferProjectTitle\(group\)[\s\S]*?outsourceTransferMetaText\(group\)[\s\S]*?outsourceTransferProgressPercent\(group\)/);
  assert.match(pageSource, /outsourceTransferPartGroupsForItems\(task, group\.pending, `\$\{group\.key\}::pending`\)/);
  assert.match(pageSource, /partNo && partName && partNo !== partName \? `\$\{partNo\} \/ \$\{partName\}` : \(partNo \|\| partName \|\| '未归属零件'\)/);
  assert.match(pageSource, /未完成记录（\{\{ group\.pending\.length \}\}）[\s\S]*?已完成记录（\{\{ group\.completed\.length \}\}）/);
  assert.match(pageSource, /function openOutsourceProjectDetails\(group\)/);
  assert.match(pageSource, /临时库转入半成品库/);
  assert.match(pageSource, /委外半成品周转/);
});

test("semi-finished-to-temporary transfer todos use the same process progress view", () => {
  assert.match(pageSource, /isOutsourceTransferCategory\(category\.key\)/);
  assert.match(pageSource, /outsourceTransferProcessGroups\(task, category\.key\)/);
  assert.match(pageSource, /key: 'semi_finished_to_temp'[\s\S]*?summary: `\$\{outsourceTransferProcessGroups\(task, 'semi_finished_to_temp'\)\.length\} 个委外项目工序/);
  assert.match(pageSource, /半成品仓库转入临时库/);
  assert.match(pageSource, /合格半成品转临时库/);
});

test("finished inbound todos use the web project-mold hierarchy and separate confirmation API", () => {
  assert.match(pageSource, /v-else-if="category\.key === 'finished_inbound'"/);
  assert.match(pageSource, /const finishedInboundGroups = task => \{/);
  assert.match(pageSource, /finishedInboundVisibleGroups\(task\)/);
  assert.match(pageSource, /switchFinishedInboundProject\(task, project\)/);
  assert.match(pageSource, /switchFinishedInboundMold\(task, mold\)/);
  assert.match(pageSource, /末道工序完成内容/);
  assert.match(pageSource, /confirmFinishedInboundTasks\(finishedInboundIds\)/);
  assert.match(apiSource, /url: '\/api\/finished-inbound\/confirm'/);
  assert.match(apiSource, /data: \{ stage: 'material', inventoryIds \}/);
});
