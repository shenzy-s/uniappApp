import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/processor/aiConversation/index.vue", import.meta.url), "utf8");
const processorApiSource = readFileSync(new URL("../api/processor/processor.js", import.meta.url), "utf8");

test("processor mobile todo uses the same web todo sources", () => {
  assert.match(processorApiSource, /http\.get\('\/entrust\/todo\/list'/, "processor todos should load from the web processor todo endpoint");
  assert.match(processorApiSource, /\/system\/repair\/quality\/pending\?limit=.*agentTodoScope=true/, "processor todos should load the web quality dispatch todo endpoint in Agent todo scope");
  assert.match(pageSource, /processorApi\.listTodos\(\{\s*status:\s*'pending',\s*page_num:\s*1,\s*page_size:\s*50\s*\}\)/, "mobile todo should request all web pending processor todos");
  assert.match(pageSource, /processorApi\.listQualityDispatchTodos\(50\)/, "mobile todo should request web quality dispatch todos");
  assert.match(pageSource, /todoTaskWidgets = computed/, "mobile todo should render resident session task-board widgets");
  assert.match(pageSource, /isProcessorTodoWidget/, "mobile todo should filter the web processor task board");
  assert.match(pageSource, /v-if="qualityDispatchTodos\.length"\s+class="quality-dispatch-mobile-panel"/, "mobile todo should only show the quality dispatch panel when web rows exist");
  assert.match(pageSource, /qualityDispatchWorkflowSteps/, "quality dispatch todos should include web time nodes");
  assert.match(pageSource, /当前没有需要报价、接单、回复、上报进度或确认来料的任务/, "empty state should match the web processor todo panel");
  assert.doesNotMatch(pageSource, /processorTodoError\.value = res\.message/, "processor todo sync failures should fall back to the empty state instead of showing backend errors");
  assert.doesNotMatch(pageSource, /processorTodoError\.value = error\?\.message/, "processor todo request errors should not replace the empty state");
});

test("processor mobile order center uses the web flow trace source", () => {
  assert.match(processorApiSource, /http\.get\('\/entrust\/monitor\/flow-traces'/, "processor order center should load web flow traces");
  assert.match(pageSource, /processorApi\.listFlowTraces\(\{\s*limit:\s*40\s*\}\)/, "mobile order center should request flow traces like web");
  assert.match(pageSource, /加工流程追踪/, "mobile order center should show the web processor trace title");
  assert.match(pageSource, /暂无已接单项目/, "empty state should match the web processor trace empty text");
  assert.doesNotMatch(pageSource, /processorTraceError\.value = res\.message/, "processor order-center sync failures should fall back to the empty state instead of showing backend errors");
  assert.doesNotMatch(pageSource, /processorTraceError\.value = error\?\.message/, "processor order-center request errors should not replace the empty state");
  assert.match(pageSource, /groupProcessorTraces/, "mobile order center should group traces by mold like web");
});

test("processor mobile removes local-only todo and order-center shortcuts", () => {
  for (const stale of [
    "常用事项",
    "加工商工作台",
    "加工商待办工作台",
    "processorOrderEntries",
    "actionCards",
    "processor-order-card",
    "orderCenterVisible",
  ]) {
    assert.doesNotMatch(pageSource, new RegExp(stale), `mobile should not keep local-only shortcut: ${stale}`);
  }
});

test("processor mobile new chat prompts and tools mirror the web processor chat", () => {
  for (const prompt of [
    "查看我接单的全部委外项目",
    "查看待报价的询价邀请",
    "查看成品未发货项目",
    "上报进度",
    "异常上报",
    "查看零件图纸",
    "查一下 E26-0002 的项目状态",
    "查看我需要回复的询价",
    "哪些委外订单交期临近？",
  ]) {
    assert.match(pageSource, new RegExp(prompt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `missing processor prompt: ${prompt}`);
  }

  for (const tool of [
    "查看所有项目",
    "查看成品未发货项目",
    "上报进度",
    "成品发货",
    "异常上报",
  ]) {
    assert.match(pageSource, new RegExp(tool), `missing processor toolbar tool: ${tool}`);
  }

  assert.match(pageSource, /processorToolbarTools/, "processor tools should be declared for the composer toolbar");
  assert.match(pageSource, /runProcessorTool/, "processor tools should have click behavior");
  assert.match(pageSource, /\/pages\/processor\/progress\/index/, "progress tool should open the mobile progress page");
  assert.match(pageSource, /\/pages\/processor\/product-ship\/index/, "product ship tool should open the mobile product shipment page");
  assert.match(pageSource, /\/pages\/entrust\/exceptionReport\/index/, "exception tool should open the mobile exception report page");
});
