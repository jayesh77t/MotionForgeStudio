import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const DIR = join(process.cwd(), "src", "engine", "templates");
const CATEGORY_FILES = [
  "perspective.ts",
  "multiscene.ts",
  "isometric.ts",
  "orbit.ts",
  "carousel.ts",
  "grid.ts",
  "spotlight.ts",
  "reveal.ts",
  "stack.ts",
];
const EXPECTED_CATEGORIES = {
  perspective: "3d",
  multiscene: "multiscene",
  isometric: "isometric",
  orbit: "orbit",
  carousel: "carousel",
  grid: "grid",
  spotlight: "spotlight",
  reveal: "reveal",
  stack: "stack",
};
const EXPECTED_COUNTS = {
  perspective: 12,
  multiscene: 18,
  isometric: 3,
  orbit: 8,
  carousel: 10,
  grid: 8,
  spotlight: 4,
  reveal: 4,
  stack: 7,
};

function read(file) {
  return readFileSync(join(DIR, file), "utf8");
}

/** Split each category file into template blocks by the 4-space `id: "..."` line. */
function parseTemplates(file) {
  const src = read(file);
  const idRe = /^    id: "([a-z0-9-]+)",\s*$/gm;
  const starts = [];
  let m;
  while ((m = idRe.exec(src))) starts.push({ id: m[1], index: m.index });
  const templates = starts.map((start, i) => {
    const block = src.slice(start.index, i + 1 < starts.length ? starts[i + 1].index : src.length);
    const field = (name) => {
      const mm = new RegExp(`^    ${name}: "([^"]*)",\\s*$`, "m").exec(block);
      return mm ? mm[1] : undefined;
    };
    const num = (name) => {
      const mm = new RegExp(`${name}: (\\d+)`).exec(block);
      return mm ? Number(mm[1]) : NaN;
    };
    const controlsText = /controls: \[([\s\S]*?)\],\s*\n    update\(/.exec(block)?.[1] ?? "";
    return {
      id: start.id,
      name: field("name"),
      category: field("category"),
      description: field("description"),
      media: /media: true/.test(block),
      slots: num("slots"),
      minSlots: num("minSlots"),
      maxSlots: num("maxSlots"),
      controlsText,
      hasUpdate: /update\(ctx\) \{\s*\n/.test(block),
      body: block,
    };
  });
  return { templates, rawIdCount: starts.length, src };
}

const parsed = CATEGORY_FILES.map((file) => ({ file, key: file.replace(".ts", ""), ...parseTemplates(file) }));
const all = parsed.flatMap((p) => p.templates);

for (const p of parsed) {
  test(`${p.file} defines ${EXPECTED_COUNTS[p.key]} complete templates`, () => {
    assert.equal(p.rawIdCount, EXPECTED_COUNTS[p.key], `${p.file}: template id count`);
    assert.equal(p.templates.length, p.rawIdCount, `${p.file}: every block parsed`);
    for (const t of p.templates) {
      assert.ok(t.name && t.name.length > 1, `${t.id}: has a name`);
      assert.ok(t.description && t.description.length > 20, `${t.id}: has a description`);
      assert.equal(t.category, EXPECTED_CATEGORIES[p.key], `${t.id}: category matches its file`);
      assert.equal(t.media, true, `${t.id}: accepts media`);
      assert.ok(t.hasUpdate, `${t.id}: has an update(ctx) function`);
      assert.ok(t.controlsText.includes('c("'), `${t.id}: has controls`);
    }
  });
}

test("the library has exactly 74 templates in 9 categories", () => {
  assert.equal(CATEGORY_FILES.length, 9);
  assert.equal(all.length, 74);
  const categories = new Set(all.map((t) => t.category));
  assert.equal(categories.size, 9);
  for (const cat of Object.values(EXPECTED_CATEGORIES)) assert.ok(categories.has(cat), `category ${cat} exists`);
});

test("template ids and names are unique", () => {
  assert.equal(new Set(all.map((t) => t.id)).size, all.length);
  assert.equal(new Set(all.map((t) => t.name)).size, all.length);
});

test("every template has valid slot limits and numeric controls", () => {
  for (const t of all) {
    assert.ok(t.id.length > 2, `${t.id}: id length`);
    assert.ok(Number.isInteger(t.slots) && t.slots >= 1, `${t.id}: slots`);
    assert.ok(t.minSlots >= 1 && t.minSlots <= t.slots, `${t.id}: minSlots (${t.minSlots}) <= slots (${t.slots})`);
    assert.ok(t.maxSlots >= t.slots, `${t.id}: maxSlots (${t.maxSlots}) >= slots (${t.slots})`);
    assert.ok(t.maxSlots <= 64, `${t.id}: maxSlots bound`);

    const controls = [...t.controlsText.matchAll(/c\("([a-zA-Z0-9_]+)",\s*"[^"]+",\s*(-?[\d.]+),\s*(-?[\d.]+),\s*([\d.]+),\s*(-?[\d.]+)(?:,\s*"[^"]*")?\)/g)];
    assert.ok(controls.length >= 2, `${t.id}: at least two controls (found ${controls.length})`);
    // Every c( in the controls text must be a valid control definition.
    const cCount = (t.controlsText.match(/\bc\(/g) ?? []).length;
    assert.equal(controls.length, cCount, `${t.id}: all controls parse (${controls.length} of ${cCount})`);
    for (const c of controls) {
      const [, key, min, max, step, def] = c;
      assert.ok(Number(min) < Number(max), `${t.id}.${key}: min < max`);
      assert.ok(Number(step) > 0, `${t.id}.${key}: positive step`);
      assert.ok(Number(min) <= Number(def) && Number(def) <= Number(max), `${t.id}.${key}: default ${def} within ${min}..${max}`);
    }
  }
});

test("each category has its own distinct motion logic", () => {
  const bodies = new Set();
  for (const p of parsed) {
    const i = p.src.indexOf("update(ctx) {");
    assert.ok(i > 0, `${p.file}: has update logic`);
    bodies.add(p.src.slice(i));
    assert.ok(p.src.includes("card.group"), `${p.file}: positions cards in 3D space`);
  }
  assert.equal(bodies.size, CATEGORY_FILES.length);
  // All update functions are different from each other too (no copy-paste templates).
  const updates = all.map((t) => t.body.slice(t.body.indexOf("update(ctx) {")).replace(/\s+/g, " "));
  assert.equal(new Set(updates).size, updates.length, "every template has distinct update logic");
  // The registry must import all nine category files.
  const index = read("index.ts");
  for (const file of CATEGORY_FILES) {
    const base = file.replace(".ts", "");
    assert.ok(index.includes(`"./${base}"`), `index.ts imports ${base}`);
  }
});

test("no stray template files exist outside the known set", () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".ts")).sort();
  const known = [...CATEGORY_FILES, "helpers.ts", "index.ts", "types.ts"].sort();
  assert.deepEqual(files, known);
});
