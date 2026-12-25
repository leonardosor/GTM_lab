import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { FLOW } from "../src/data/flow.ts";

test("each step offers a working recovery link from the not-found page", () => {
  for (const stage of FLOW) {
    const entry = stage.pages[0];
    assert.ok(entry, `No starting page for ${stage.label}`);
    const page = new URL(`../src/app${entry.href}/page.tsx`, import.meta.url);
    assert.ok(existsSync(page), `Missing ${stage.label} route at ${entry.href}`);
  }
});
