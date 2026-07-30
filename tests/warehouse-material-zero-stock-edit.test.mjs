import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const mobilePage = readFileSync(
  new URL("../pages/warehouse/material/index.vue", import.meta.url),
  "utf8",
);
const backendService = readFileSync(
  new URL(
    "../../management-system/ruoyi-fastapi-backend/module_admin/service/material_service.py",
    import.meta.url,
  ),
  "utf8",
);

test("mobile material edit keeps binding identity when stock is set to zero", () => {
  assert.match(mobilePage, /moldId: normalized\.moldId/);
  assert.match(mobilePage, /partId: normalized\.partId/);
  assert.match(
    mobilePage,
    /inventoryIdentityKey: normalized\.inventoryIdentityKey \|\| normalized\.inventory_identity_key \|\| ''/,
  );
  assert.match(mobilePage, /stockQuantity: numberValue\(form\.stockQuantity\)/);
});

test("backend partial material edit preserves omitted mold and part bindings", () => {
  assert.match(backendService, /provided_fields = set\(model\.model_fields_set\)/);
  assert.match(backendService, /if 'mold_id' not in provided_fields:[\s\S]*existing\.mold_id/);
  assert.match(backendService, /if 'part_id' not in provided_fields:[\s\S]*existing\.part_id/);
  assert.match(backendService, /MaterialDao\.get_by_id\(db, int\(model\.id\)\)/);
});
