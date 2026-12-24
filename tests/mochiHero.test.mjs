import test from "node:test";
import assert from "node:assert/strict";
import { readMochiMood, buildMochiHeroSvg, mochiSays } from "../src/mochiHeroRender.ts";
import { buildIsoSvg } from "../src/isoRender.ts";
import { langsChart } from "../src/charts.ts";
import { buildSvg, PALETTES } from "../src/render.ts";
import { MOCHI_THEMES, BLUSH_DEEP, paintColor } from "../src/mochiTheme.ts";

// Helper to build a synthetic 60-day calendar ending on endIso
function makeCalendar(endIso, countsByDaysAgo, baseCount = 3) {
  const days = [];
  const end = new Date(endIso + "T00:00:00Z");
  let total = 0;
  for (let i = 59; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 24 * 3600e3);
    const iso = d.toISOString().slice(0, 10);
    const count = i in countsByDaysAgo ? countsByDaysAgo[i] : baseCount;
    days.push({ date: iso, count });
    total += count;
  }
  return { total, days };
}

// Lightweight XML structural sanity validator for generated SVGs
function assertValidSvg(svg, context) {
  assert.ok(svg.startsWith("<svg "), `${context}: must start with <svg`);
  assert.ok(svg.endsWith("</svg>"), `${context}: must end with </svg>`);
  assert.ok(svg.includes('xmlns="http://www.w3.org/2000/svg"'), `${context}: missing SVG xmlns`);
  // Check tag balance across non-self-closing tags (ignoring <style> text and XML comments)
  const stripped = svg
    .replace(/<style>[\s\S]*?<\/style>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const stack = [];
  const tagRe = /<\/?([a-zA-Z][\w:-]*)(?:\s[^<>]*?)?(\/?)>/g;
  let m;
  while ((m = tagRe.exec(stripped)) !== null) {
    const full = m[0];
    const name = m[1];
    const selfClose = m[2] === "/";
    if (full.startsWith("</")) {
      const top = stack.pop();
      assert.equal(top, name, `${context}: mismatched closing tag </${name}> (expected </${top}>)`);
    } else if (!selfClose) {
      stack.push(name);
    }
  }
  assert.equal(stack.length, 0, `${context}: unclosed tags remaining: ${stack.join(", ")}`);
  // Ensure no bare unescaped ampersands in text content
  const textOnly = stripped.replace(/<[^>]+>/g, " ");
  assert.equal(/&(?!(?:amp|lt|gt|quot|#39|#\d+|#x[0-9a-fA-F]+);)/.test(textOnly), false, `${context}: unescaped '&' found in text`);
}

test("readMochiMood classifies all 5 moods from self-relative calendar baseline", () => {
  const napping = readMochiMood(
    makeCalendar("2026-04-15", { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 }),
  );
  assert.equal(napping.mood, "napping");
  assert.ok(napping.items.includes("nightcap"));
  assert.equal(mochiSays(napping), null);

  const daydreaming = readMochiMood(
    makeCalendar("2026-04-15", { 0: 0, 1: 0, 2: 4 }),
  );
  assert.equal(daydreaming.mood, "daydreaming");
  assert.equal(mochiSays(daydreaming), "loafing... nice.");

  // Varied baseline: 10 low days (1), 40 normal days (5), 10 big days (20) -> median=5, p90=20
  const varied = {};
  for (let i = 1; i <= 10; i++) varied[i] = 20;
  for (let i = 11; i <= 20; i++) varied[i] = 1;

  // Today has 1 (< median 5) -> curious
  const curious = readMochiMood(
    makeCalendar("2026-04-15", { ...varied, 0: 1 }, 5),
  );
  assert.equal(curious.mood, "curious");
  assert.match(mochiSays(curious) ?? "", /mrrp\? 1 today\./);

  // Today has 5 (>= median 5, < p90 20) -> focused
  const focused = readMochiMood(
    makeCalendar("2026-04-15", { ...varied, 0: 5 }, 5),
  );
  assert.equal(focused.mood, "focused");
  assert.match(mochiSays(focused) ?? "", /5 today\. \*purr\*/);

  // Today has 25 (>= p90 20) -> thrilled
  const thrilled = readMochiMood(
    makeCalendar("2026-04-15", { ...varied, 0: 25 }, 5),
  );
  assert.equal(thrilled.mood, "thrilled");
  assert.match(mochiSays(thrilled) ?? "", /25 today! zoomies!/);
});

test("readMochiMood triggers seasonal & weekly-kind accessories", () => {
  // Winter scarf (Jan in North) + glasses (reviews > 0) + party hat (repos > 0 when curious & low week)
  const cal = makeCalendar("2026-01-15", { 0: 1, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }, 5);
  const northWinter = readMochiMood(cal, { reviews: 2, repos: 1 }, { south: false });
  assert.ok(northWinter.items.includes("scarf"));
  assert.ok(northWinter.items.includes("glasses"));
  assert.ok(northWinter.items.includes("party"));

  // Southern hemisphere flips January to summer -> no scarf
  const southSummer = readMochiMood(cal, { reviews: 0, repos: 0 }, { south: true });
  assert.ok(!southSummer.items.includes("scarf"));

  // Halloween witch hat
  const oct31 = readMochiMood(makeCalendar("2026-10-31", { 0: 4 }, 4));
  assert.ok(oct31.items.includes("witch"));

  // Return beanie in cool months (active today, 0 yesterday & day before, low week)
  const returned = readMochiMood(
    makeCalendar("2026-11-10", { 0: 1, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }, 5),
  );
  assert.ok(returned.items.includes("beanie"));
});

test("buildMochiHeroSvg renders valid SVG XML for all 5 moods x light/dark", () => {
  const moods = ["napping", "daydreaming", "curious", "focused", "thrilled"];
  const themes = ["light", "dark"];
  const cal = makeCalendar("2026-04-15", { 0: 6 }, 4);

  for (const mood of moods) {
    const state = readMochiMood(cal, { reviews: 1, repos: 0 }, { forceMood: mood });
    for (const theme of themes) {
      const svg = buildMochiHeroSvg(state, theme, {
        name: "Shubham Prasad",
        role: "AI & Full-Stack Engineer",
        fields: "LLM systems · developer tools · open-source",
      });
      assertValidSvg(svg, `hero:${mood}:${theme}`);
      assert.ok(svg.includes('viewBox="0 0 830 260"'));
      assert.ok(svg.includes(MOCHI_THEMES[theme].bg));
      assert.ok(svg.includes("prefers-reduced-motion:reduce"));
      if (mood === "napping") {
        assert.ok(!svg.includes('class="say"'), "napping should not show speech bubble");
      } else {
        assert.ok(svg.includes('class="say"'), `${mood} should show speech bubble`);
      }
      if (mood === "curious") {
        assert.ok(svg.includes('clipPath id="glass"'), "curious mood should include magnifying glass");
      }
    }
  }
});

test("buildMochiHeroSvg renders all accessories and visitor overrides cleanly", () => {
  const cal = makeCalendar("2026-04-15", { 0: 5 }, 5);
  const state = readMochiMood(cal, { reviews: 0, repos: 0 });
  const hats = ["beanie", "nightcap", "party", "witch", "crown", "headphones"];
  for (const hat of hats) {
    const svg = buildMochiHeroSvg(state, "dark", {
      name: "Shubham Prasad",
      visitorHat: hat,
      visitorProp: "matcha",
      bubbleOverride: "purr... matcha time!",
    });
    assertValidSvg(svg, `hat:${hat}`);
    assert.ok(svg.includes("purr... matcha time!"));
    assert.ok(svg.includes('class="prop-cup"'));
  }

  const withPetAndYarn = buildMochiHeroSvg(state, "light", {
    name: "Shubham Prasad",
    forceItems: ["pencil", "glasses", "scarf", "yarn", "petted"],
  });
  assertValidSvg(withPetAndYarn, "all-props");
  assert.ok(withPetAndYarn.includes('class="pheart ph0"'));
  assert.ok(withPetAndYarn.includes('class="bliss-eye"'), "petted Neko should show happy crescent eyes");
  assert.ok(withPetAndYarn.includes(`fill="${BLUSH_DEEP}"`), "Neko should have a soft plush pink nose");
  assert.ok(withPetAndYarn.includes('class="ear-twitch"'), "awake bareheaded Neko should have ear-twitch animation");
  assert.ok(withPetAndYarn.includes('clipPath id="neck"'));
});

test("buildMochiHeroSvg renders IST time-of-day ambient cues (night sky, golden hour, morning matcha)", () => {
  const cal = makeCalendar("2026-04-15", { 0: 5 }, 5);
  const state = readMochiMood(cal, { reviews: 0, repos: 0 });
  assert.deepEqual(MOCHI_THEMES.light.grain, [0.32, 0.22]);
  assert.equal(MOCHI_THEMES.light.sheet, 0.42);

  // 23:30 IST = 18:00 UTC -> night stars & crescent moon
  const nightSvg = buildMochiHeroSvg(state, "dark", {
    name: "Shubham Prasad",
    tzOffsetMinutes: 330,
    now: new Date("2026-04-15T18:00:00Z"),
  });
  assertValidSvg(nightSvg, "ambient:night");
  assert.ok(nightSvg.includes('class="night-sky"'));

  // 18:00 IST = 12:30 UTC -> golden hour apricot wash
  const goldenSvg = buildMochiHeroSvg(state, "light", {
    name: "Shubham Prasad",
    tzOffsetMinutes: 330,
    now: new Date("2026-04-15T12:30:00Z"),
  });
  assertValidSvg(goldenSvg, "ambient:golden");
  assert.ok(!goldenSvg.includes('class="night-sky"'));

  // 08:00 IST = 02:30 UTC -> auto morning steaming matcha mug
  const morningSvg = buildMochiHeroSvg(state, "light", {
    name: "Shubham Prasad",
    tzOffsetMinutes: 330,
    now: new Date("2026-04-15T02:30:00Z"),
  });
  assertValidSvg(morningSvg, "ambient:morning");
  assert.ok(morningSvg.includes('class="prop-cup"'));
});

test("buildMochiHeroSvg safely escapes XML/XSS payloads in name, role, fields, and bubble", () => {
  const state = readMochiMood(makeCalendar("2026-04-15", { 0: 5 }, 5));
  const payload = `<script>alert("xss")</script> & 'cat'`;
  const svg = buildMochiHeroSvg(state, "dark", {
    name: payload,
    role: `Eng <img src=x onerror=1> at Corp & Co`,
    fields: `<b>a</b> & "b"`,
    bubbleOverride: `<svg onload=alert(1)> & hi`,
  });
  assertValidSvg(svg, "xss-escape");
  assert.ok(!svg.includes("<script>"), "raw <script> must never appear in SVG");
  assert.ok(!svg.includes("<img "), "raw <img> must never appear in SVG");
  assert.ok(!svg.includes("<svg onload"), "raw <svg onload> tag must be escaped");
  assert.ok(svg.includes("&lt;svg onload=alert(1)&gt;"));
  assert.ok(svg.includes("&lt;script&gt;"));
  assert.ok(svg.includes("&amp;"));
});

test("buildIsoSvg supports mochi theme in light and dark while preserving primer defaults", () => {
  const cal = makeCalendar("2026-04-15", { 0: 12, 1: 7, 2: 4, 3: 1, 4: 0 }, 2);

  const primerDark = buildIsoSvg("content", "shipped", cal, "dark", true);
  assertValidSvg(primerDark, "iso:primer:dark");
  assert.ok(primerDark.includes('fill="#0d1117"'));
  assert.ok(!primerDark.includes('rx="14"'));

  const mochiDark = buildIsoSvg("grumpy", "neko is grumpy - bowl empty", cal, "dark", true, "mochi", {
    mood: "curious",
    total: 781,
    streak: 5,
  });
  assertValidSvg(mochiDark, "iso:mochi:dark");
  assert.ok(mochiDark.includes(`fill="${MOCHI_THEMES.dark.bg}"`));
  assert.ok(mochiDark.includes('rx="14"'));
  assert.ok(mochiDark.includes(MOCHI_THEMES.dark.muted));
  assert.ok(mochiDark.includes('class="mochi-iso-cat"'), "mochi isocat should render mini smooth vector Mochi-Neko");
  assert.ok(mochiDark.includes('class="mochi-iso-legend"'), "mochi isocat should render top-right mood-palette legend");
  assert.ok(mochiDark.includes(">less</text>") && mochiDark.includes(">more</text>"));
  assert.ok(mochiDark.includes("neko's year in commits · 781 contributions · 5-day streak · refreshed every 6h · YourTomo"));
  assert.ok(!mochiDark.includes("grumpy"), "mochi isocat must not contradict hero mood with pixel grumpy caption");
  assert.equal((mochiDark.match(/every 6h/g) ?? []).length, 1, "footer must not duplicate 'every 6h'");

  const mochiLight = buildIsoSvg("content", "shipped", cal, "light", true, "mochi", {
    mood: "focused",
    total: 781,
  });
  assertValidSvg(mochiLight, "iso:mochi:light");
  assert.ok(mochiLight.includes(`fill="${MOCHI_THEMES.light.bg}"`));
  assert.ok(mochiLight.includes('rx="14"'));
  assert.ok(mochiLight.includes('class="mochi-iso-cat"'));
  assert.ok(mochiLight.includes(paintColor("#8f7dff")));
});

test("langsChart supports mochi theme in light and dark while preserving primer defaults", () => {
  const totals = { TypeScript: 65000, Python: 30000, "C++": 15000 };

  const primerDark = langsChart(totals, 12, PALETTES.dark);
  assertValidSvg(primerDark, "langs:primer:dark");
  assert.ok(primerDark.includes('fill="#0d1117"'));
  assert.ok(primerDark.includes('rx="10"'));

  const mochiDark = langsChart(totals, 12, PALETTES.dark, undefined, "mochi");
  assertValidSvg(mochiDark, "langs:mochi:dark");
  assert.ok(mochiDark.includes(`fill="${MOCHI_THEMES.dark.bg}"`));
  assert.ok(mochiDark.includes('rx="14"'));
  assert.ok(mochiDark.includes(paintColor("#3178c6")));

  const mochiLight = langsChart(totals, 12, PALETTES.light, undefined, "mochi");
  assertValidSvg(mochiLight, "langs:mochi:light");
  assert.ok(mochiLight.includes(`fill="${MOCHI_THEMES.light.bg}"`));
  assert.ok(mochiLight.includes(MOCHI_THEMES.light.ink));

  const mochiEmpty = langsChart({}, 0, PALETTES.light, "unavailable", "mochi");
  assertValidSvg(mochiEmpty, "langs:mochi:empty");
  assert.ok(mochiEmpty.includes("temporarily unavailable"));
});

test("render.ts welcome speech bubble expands dynamically for long greetings", () => {
  const shortSvg = buildSvg("content", "vibing", "dark", "hey! welcome to my corner");
  assert.ok(shortSvg.includes('<rect x="60" y="12" width="380" height="46"'));

  const longGreeting = "good afternoon! welcome to shubham prasad's corner";
  const longSvg = buildSvg("content", "vibing", "dark", longGreeting);
  const m = longSvg.match(/<rect x="60" y="12" width="(\d+)" height="46"/);
  assert.ok(m, "welcome bubble rect should exist");
  assert.ok(Number(m[1]) > 380, `expected width > 380 for long greeting, got ${m[1]}`);
});
