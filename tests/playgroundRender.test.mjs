import test from "node:test";
import assert from "node:assert/strict";
import {
  createInitialState,
  parseCommand,
  applyCommand,
  STAMP_PROPS,
  HAT_CYCLE,
} from "../src/interactions.ts";
import {
  buildCareBarSvg,
  buildStampShelfSvg,
  buildConnect4Svg,
} from "../src/playgroundRender.ts";

// Lightweight strict XML structural validator (checks balanced tags, attributes, and no stray unescaped chars)
function assertValidSvgXml(svg, expectedW, expectedH, label) {
  assert.ok(svg.startsWith("<svg "), `${label}: must start with <svg`);
  assert.ok(svg.endsWith("</svg>"), `${label}: must end with </svg>`);
  assert.ok(svg.includes(`viewBox="0 0 ${expectedW} ${expectedH}"`), `${label}: expected viewBox ${expectedW}x${expectedH}`);
  assert.ok(svg.includes(`width="${expectedW}" height="${expectedH}"`), `${label}: expected width/height ${expectedW}x${expectedH}`);
  assert.ok(svg.includes('rx="14"'), `${label}: expected Mochi rx="14"`);
  assert.doesNotMatch(svg, /\bNaN\b|\bundefined\b/, `${label}: must not contain NaN or undefined`);

  // Ensure no bare unescaped ampersands (only valid XML entities allowed)
  const badAmp = svg.match(/&(?!amp;|lt;|gt;|quot;|#39;|#\d+;|#x[0-9a-fA-F]+;)/g);
  assert.equal(badAmp, null, `${label}: found unescaped ampersand(s): ${badAmp}`);

  // Strip <style>...</style> before tag balancing
  const withoutStyle = svg.replace(/<style>[\s\S]*?<\/style>/g, "");
  const tagRe = /<\/?([A-Za-z][A-Za-z0-9:_-]*)(?:\s[^<>]*?)?(\/?)>/g;
  const stack = [];
  let m;
  while ((m = tagRe.exec(withoutStyle)) !== null) {
    const [full, tagName, selfClosing] = m;
    if (full.startsWith("</")) {
      const top = stack.pop();
      assert.equal(top, tagName, `${label}: mismatched closing tag </${tagName}> (expected </${top}>)`);
    } else if (selfClosing !== "/") {
      stack.push(tagName);
    }
  }
  assert.equal(stack.length, 0, `${label}: unclosed XML tags: ${stack.join(", ")}`);
}

test("all 6 playground SVGs are valid XML in both light and dark themes with Mochi design tokens", () => {
  let state = createInitialState();
  const baseTime = Date.parse("2026-12-23T12:00:00Z");

  // Populate rich state: care, all 8 stamps, and active Connect-4 moves
  state = applyCommand(state, parseCommand("neko: feed matcha"), "knowprasad", "User", new Date(baseTime)).state;
  state = applyCommand(state, parseCommand("neko: hat crown"), "alice", "User", new Date(baseTime + 1000)).state;

  STAMP_PROPS.forEach((prop, idx) => {
    state = applyCommand(
      state,
      parseCommand(`stamp: ${prop}`, `souvenir #${idx + 1}`),
      `guest-${idx + 1}-with-a-very-long-github-handle`,
      "User",
      new Date(baseTime + (idx + 2) * 1000),
    ).state;
  });

  state = applyCommand(state, parseCommand("play: col 4"), "player1", "User", new Date(baseTime + 20_000)).state;
  state = applyCommand(state, parseCommand("play: col 3"), "player2", "User", new Date(baseTime + 25_000)).state;

  const now = new Date(baseTime + 30_000);

  for (const theme of ["light", "dark"]) {
    const bgHex = theme === "light" ? "#f5f2ec" : "#131315";

    const careSvg = buildCareBarSvg(state, theme, now);
    assertValidSvgXml(careSvg, 830, 76, `neko-care (${theme})`);
    assert.ok(careSvg.includes(bgHex));
    assert.ok(careSvg.includes("cb-grain"));
    assert.ok(careSvg.includes("cb-sheet"));
    assert.ok(careSvg.includes("cb-scrap"));
    assert.ok(careSvg.includes("wearing:"));
    assert.ok(careSvg.includes("crown"));
    assert.ok(careSvg.includes("cozy · 5/5"));
    assert.ok(!careSvg.includes("ACTIVE HAT"));
    assert.ok(careSvg.includes("@alice"));

    const shelfSvg = buildStampShelfSvg(state, theme);
    assertValidSvgXml(shelfSvg, 830, 184, `neko-shelf (${theme})`);
    assert.ok(shelfSvg.includes(bgHex));
    assert.ok(shelfSvg.includes("sh-grain"));
    assert.ok(shelfSvg.includes("leave a trinket!")); // 8 filled + sleeping Neko in slot 12
    assert.ok(!shelfSvg.includes("open spot")); // no sterile wireframe text
    assert.ok(shelfSvg.includes("…")); // truncated long handles

    const c4Svg = buildConnect4Svg(state, theme);
    assertValidSvgXml(c4Svg, 560, 356, `connect4 (${theme})`);
    assert.ok(c4Svg.includes(bgHex));
    assert.ok(c4Svg.includes("c4-grain"));
    assert.ok(c4Svg.includes("c4-scrap"));
    assert.ok(c4Svg.includes("Last drop: col 3 by @player2"));
  }
});

test("care bar renders every hat variant cleanly and escapes untrusted handles", () => {
  const now = new Date("2026-12-23T12:00:00Z");
  for (const hat of HAT_CYCLE) {
    const state = createInitialState();
    state.care.activeHat = hat;
    state.care.hearts = 4;
    state.care.lastCareBy = `x<script>&"test"`;
    const svg = buildCareBarSvg(state, "dark", now);
    assertValidSvgXml(svg, 830, 76, `care hat=${hat}`);
    assert.ok(svg.includes("happy · 4/5"));
    assert.ok(hat === "none" ? svg.includes("ears free!") : svg.includes(`wearing:`));
    assert.doesNotMatch(svg, /<script>/i);
    assert.ok(svg.includes("&lt;script&gt;&amp;&quot;"));
  }
});

test("stamp shelf dynamically switches between 1 cozy plank (<=5 stamps) and 2 planks (6+ stamps)", () => {
  const baseTime = Date.parse("2026-12-23T12:00:00Z");

  // 1 stamp -> compact 1-plank shelf (830x126) with sleeping Mochi-Neko prompt
  let oneState = createInitialState();
  oneState = applyCommand(
    oneState,
    parseCommand("stamp: coffee", "hello!"),
    "knowprasad",
    "User",
    new Date(baseTime),
  ).state;

  for (const theme of ["light", "dark"]) {
    const svg = buildStampShelfSvg(oneState, theme);
    assertValidSvgXml(svg, 830, 126, `neko-shelf 1-plank (${theme})`);
    assert.ok(svg.includes("@knowprasad"));
    assert.ok(svg.includes("leave a trinket!"));
    assert.ok(!svg.includes("stroke-dasharray"));
  }

  // 5 stamps -> still 1 plank (830x126) with sleeping Neko in slot 6
  let fiveState = oneState;
  for (let i = 2; i <= 5; i++) {
    fiveState = applyCommand(
      fiveState,
      parseCommand(`stamp: ${STAMP_PROPS[i]}`, `hi ${i}`),
      `guest${i}`,
      "User",
      new Date(baseTime + i * 1000),
    ).state;
  }
  assertValidSvgXml(buildStampShelfSvg(fiveState, "light"), 830, 126, "neko-shelf 5 stamps");

  // 6 stamps -> expands to 2 planks (830x184)
  const sixState = applyCommand(
    fiveState,
    parseCommand("stamp: star", "6th!"),
    "guest6",
    "User",
    new Date(baseTime + 6000),
  ).state;
  const sixSvg = buildStampShelfSvg(sixState, "dark");
  assertValidSvgXml(sixSvg, 830, 184, "neko-shelf 6 stamps");
  assert.ok(sixSvg.includes("leave a trinket!"));

  // 12 stamps -> full 2-plank shelf with all 12 visitor souvenirs
  let fullState = sixState;
  for (let i = 7; i <= 12; i++) {
    fullState = applyCommand(
      fullState,
      parseCommand(`stamp: ${STAMP_PROPS[i % STAMP_PROPS.length]}`, `hi ${i}`),
      `guest${i}`,
      "User",
      new Date(baseTime + i * 1000),
    ).state;
  }
  const fullSvg = buildStampShelfSvg(fullState, "light");
  assertValidSvgXml(fullSvg, 830, 184, "neko-shelf 12 stamps");
  assert.ok(!fullSvg.includes("leave a trinket!"));
});

test("Connect-4 renderer highlights winning cells and handles high multi-digit scores with draws", () => {
  const state = createInitialState();
  state.connect4.board[5][0] = 1;
  state.connect4.board[5][1] = 1;
  state.connect4.board[5][2] = 1;
  state.connect4.board[5][3] = 1;
  state.connect4.board[4][0] = 2;
  state.connect4.board[4][1] = 2;
  state.connect4.status = "human_won";
  state.connect4.winnerCells = [
    [5, 0],
    [5, 1],
    [5, 2],
    [5, 3],
  ];
  state.connect4.score = { humans: 128, neko: 94, draws: 17 };
  state.connect4.movesCount = 7;

  for (const theme of ["light", "dark"]) {
    const svg = buildConnect4Svg(state, theme);
    assertValidSvgXml(svg, 560, 356, `connect4 win (${theme})`);
    assert.ok(svg.includes("Team Humans win!"));
    assert.ok(svg.includes("Humans 128"));
    assert.ok(svg.includes("Neko 94 · 17 draws"));
    assert.ok(svg.includes("#fff4c2")); // win glow ring
  }
});
