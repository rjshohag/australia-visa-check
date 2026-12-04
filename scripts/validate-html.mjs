import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
assert.match(html, /^<!doctype html>/i, "HTML5 doctype must be first");
assert.match(html, /<html lang="en">/i, "document language must be declared");
assert.match(html, /<script type="module" src="\.\/src\/app\.js"><\/script>/, "app module must be loaded");
const styleStart = html.indexOf("<style>");
const styleEnd = html.indexOf("</style>");
assert.ok(styleStart >= 0 && styleEnd > styleStart, "one complete stylesheet is required");
assert.doesNotMatch(html.slice(styleStart, styleEnd), /<section\b/i, "markup must not be embedded in the stylesheet");

// Ignore raw-text script/style contents; angle brackets inside JavaScript and
// CSS are not HTML tags and must not affect this lightweight structural check.
const markup = html.replace(/<script\b[\s\S]*?<\/script>/gi, "")
  .replace(/<style\b[\s\S]*?<\/style>/gi, "");
const voidTags = new Set(["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"]);
const stack = [];
const tokens = markup.match(/<!--[\s\S]*?-->|<![^>]*>|<\/?[a-zA-Z][^>]*>/g) || [];
for (const token of tokens) {
  if (token.startsWith("<!--") || token.startsWith("<!")) continue;
  const closing = /^<\//.test(token);
  const name = token.match(/^<\/?([a-zA-Z][\w:-]*)/)?.[1]?.toLowerCase();
  if (!name) continue;
  if (closing) {
    const actual = stack.pop();
    assert.equal(actual, name, `Unexpected closing tag </${name}>; expected </${actual}>`);
  } else if (!voidTags.has(name) && !/\/\s*>$/.test(token)) {
    stack.push(name);
  }
}
assert.deepEqual(stack, [], `Unclosed HTML elements: ${stack.join(", ")}`);
assert.equal((markup.match(/<body\b/gi) || []).length, 1, "exactly one body element is required");
assert.equal((markup.match(/<\/body>/gi) || []).length, 1, "exactly one closing body element is required");
assert.ok(markup.indexOf("<section") > markup.indexOf("<body"), "page sections must be inside body");
assert.ok(markup.lastIndexOf("</main>") < markup.indexOf("<footer"), "footer must follow main");
console.log("HTML structure validation passed.");
