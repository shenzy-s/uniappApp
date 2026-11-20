import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const buildDir = "unpackage/dist/build/mp-weixin";
const devDir = "unpackage/dist/dev/mp-weixin";

function run(args) {
  try {
    const stdout = execFileSync(process.execPath, ["scripts/check-mp-size.mjs", ...args], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"]
    });
    return { code: 0, stdout, stderr: "" };
  } catch (error) {
    return { code: error.status, stdout: String(error.stdout || ""), stderr: String(error.stderr || "") };
  }
}

test("发行产物主包必须在 2MB 以内且校验通过", { skip: !existsSync(`${root}${buildDir}/app.json`) }, () => {
  const result = run(["--dir", buildDir, "--json", "--top", "3"]);
  assert.equal(result.code, 0, result.stdout);
  const report = JSON.parse(result.stdout);
  assert.ok(report.mainMB <= 2, `主包 ${report.mainMB}MB 超限`);
  assert.ok(report.totalMB <= 20, `总体积 ${report.totalMB}MB 超限`);
  assert.deepEqual(report.failures, []);
});

test("开发产物被判为超限，避免误用运行产物预览", { skip: !existsSync(`${root}${devDir}/app.json`) }, () => {
  const result = run(["--dir", devDir, "--json", "--top", "1"]);
  assert.equal(result.code, 1, "dev 产物应校验失败");
  const report = JSON.parse(result.stdout);
  assert.ok(report.failures.some((item) => item.includes("主包")), "应指出主包超限");
});

test("体积校验脚本在缺少产物时给出明确提示", () => {
  const result = run(["--dir", "unpackage/dist/not-exists"]);
  assert.equal(result.code, 2);
  assert.match(result.stderr, /请先执行 HBuilderX 发行编译/);
});
