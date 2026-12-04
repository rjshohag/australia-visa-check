import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { escapeHTML, formatDate, isConfirmedMutationRow, normalizeLookupResult, toRecordPayload } from "../src/record-utils.js";

test("escapeHTML encodes all HTML-sensitive characters", () => {
  assert.equal(escapeHTML(`<&>"'`), "&lt;&amp;&gt;&quot;&#39;");
});
test("formatDate handles missing and invalid dates safely", () => {
  assert.equal(formatDate(null), "Not provided");
  assert.equal(formatDate("not-a-date"), "Not provided");
  assert.match(formatDate("2026-01-01T00:00:00Z", "en-US"), /2026/);
});
test("record payload trims user-entered values and maps the documented notes field", () => {
  assert.deepEqual(toRecordPayload({ reference: " DEMO-1 ", category: "Transit", status: "Sample", notes: " Example " }), {
    reference_number: "DEMO-1", visa_category: "Transit", status: "Sample", notes: "Example"
  });
});
test("lookup response accepts one safe object and rejects ambiguous or malformed data", () => {
  const record = { reference_number: "DEMO-1", visa_category: "Transit", status: "Sample", notes: "Example", created_at: null, id: "must-not-be-returned" };
  assert.deepEqual(normalizeLookupResult(record), {
    reference_number: "DEMO-1", visa_category: "Transit", status: "Sample", notes: "Example", created_at: null
  });
  assert.equal(normalizeLookupResult([record, record]), null);
  assert.equal(normalizeLookupResult({ reference_number: 1 }), null);
  assert.equal(normalizeLookupResult(null), null);
});
test("mutations require a returned row identifier to be reported as confirmed", () => {
  assert.equal(isConfirmedMutationRow({ id: "1" }), true);
  assert.equal(isConfirmedMutationRow([{ id: "1" }]), true);
  assert.equal(isConfirmedMutationRow(null), false);
  assert.equal(isConfirmedMutationRow([]), false);
  assert.equal(isConfirmedMutationRow([{ id: "1" }, { id: "2" }]), false);
});
test("frontend public lookup uses RPC and never selects the base table", async () => {
  const source = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  const lookupSection = source.slice(source.indexOf('$("searchForm")'), source.indexOf("async function updateAdminUI"));
  assert.match(lookupSection, /supabase\.rpc\("lookup_visa_demo_record"/);
  assert.doesNotMatch(lookupSection, /\.from\("visa_demo_records"\)/);
  assert.doesNotMatch(lookupSection, /service_role|secret[_-]?key/i);
});
test("frontend preserves independent demonstration disclaimers", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /NOT AN AUSTRALIAN GOVERNMENT SERVICE/);
  assert.match(html, /cannot verify real visa/i);
});
