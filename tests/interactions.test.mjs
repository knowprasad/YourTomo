import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import {
  createInitialState,
  parseCommand,
  applyCommand,
  sanitizeNote,
  computeCurrentHearts,
  getEffectiveCare,
  chooseNekoColumn,
  emptyBoard,
  HAT_CYCLE,
  STAMP_PROPS,
} from "../src/interactions.ts";
import { updateReadmeMarkers, buildStampLogMarkdown } from "../interact.ts";

test("parseCommand accepts all allowlisted commands and ignores genuine human issues", () => {
  assert.deepEqual(parseCommand("neko: pet"), { kind: "care", action: "pet" });
  assert.deepEqual(parseCommand("NEKO:  feed   fish"), { kind: "care", action: "fish" });
  assert.deepEqual(parseCommand("neko: feed taiyaki"), { kind: "care", action: "fish" });
  assert.deepEqual(parseCommand("neko: feed matcha"), { kind: "care", action: "matcha" });
  assert.deepEqual(parseCommand("neko: play yarn"), { kind: "care", action: "yarn" });
  assert.deepEqual(parseCommand("neko: hat cycle"), { kind: "care", action: "hat_cycle" });
  for (const hat of HAT_CYCLE) {
    assert.deepEqual(parseCommand(`neko: hat ${hat}`), { kind: "care", action: "hat_set", hat });
  }
  for (const prop of STAMP_PROPS) {
    assert.deepEqual(parseCommand(`stamp: ${prop}`, "hello neko!"), {
      kind: "stamp",
      prop,
      note: "hello neko!",
    });
  }
  for (let col = 1; col <= 7; col++) {
    assert.deepEqual(parseCommand(`play: col ${col}`), {
      kind: "connect4",
      action: "drop",
      col: col - 1,
    });
  }
  assert.deepEqual(parseCommand("play: reset"), { kind: "connect4", action: "reset" });

  // Unrecognized human issues & invalid command arguments MUST return null
  const ignored = [
    "",
    "   ",
    "Bug: SVG fails to render in Safari",
    "Feature request: add dark mode",
    "neko: pet; $(rm -rf /)",
    "neko: hat fedora",
    "stamp: pizza",
    "play: col 0",
    "play: col 8",
    "play: col 4 && whoami",
    "<script>alert(1)</script>",
  ];
  for (const title of ignored) {
    assert.equal(parseCommand(title), null, `Expected null for: ${title}`);
  }
});

test("sanitizeNote strips XSS, URLs, markdown links, pipes, control chars, comments, and profanity", () => {
  const payload = [
    "<!-- Leave an optional short note below -->",
    "# Optional Note",
    "",
    "<script>alert(1)</script>Check [my site](https://evil.test) & www.spam.io | bad fuck shit\x00!",
  ].join("\n");
  const clean = sanitizeNote(payload);
  assert.doesNotMatch(clean, /<script|alert|https?:\/\/|www\.|\||fuck|shit|\x00/i);
  assert.match(clean, /Check my site/);
  assert.match(clean, /\*\*\*/);

  const longText = "a".repeat(120);
  assert.equal(sanitizeNote(longText).length, 60);

  // Shell injection characters don't break anything; HTML tags & backticks stripped
  const shellish = "hi `$(rm -rf /)` <img src=x onerror=alert(1)> friend";
  const cleanShell = sanitizeNote(shellish);
  assert.doesNotMatch(cleanShell, /[`<>]|onerror/i);

  // Default issue template prompt lines are ignored cleanly
  assert.equal(sanitizeNote("Optional one-line note for the guestbook (max 60 chars, no links)"), "");
  assert.equal(sanitizeNote('Click "Create" to submit.'), "");
  assert.equal(
    sanitizeNote("Optional one-line note for the guestbook (max 60 chars, no links)\nLoved the ramen!"),
    "Loved the ramen!",
  );
});

test("applyCommand rejects bots and unknown issues without mutating state", () => {
  const initial = createInitialState();
  const now = new Date("2026-12-23T12:00:00Z");

  const unknown = applyCommand(initial, parseCommand("Help with setup"), "alice", "User", now);
  assert.equal(unknown.matched, false);
  assert.equal(unknown.changed, false);

  const botByType = applyCommand(initial, parseCommand("neko: pet"), "my-helper", "Bot", now);
  assert.equal(botByType.matched, true);
  assert.equal(botByType.changed, false);
  assert.equal(botByType.state.care.pets, 0);

  const botBySuffix = applyCommand(
    initial,
    parseCommand("neko: pet"),
    "dependabot[bot]",
    "User",
    now,
  );
  assert.equal(botBySuffix.matched, true);
  assert.equal(botBySuffix.changed, false);
  assert.equal(botBySuffix.state.care.pets, 0);
});

test("care commands enforce 3-minute per-user cooldown, bump counters, cycle hats, and set 2h props", () => {
  let state = createInitialState();
  const t0 = new Date("2026-12-23T12:00:00Z");

  const r1 = applyCommand(state, parseCommand("neko: feed matcha"), "alice", "User", t0);
  assert.equal(r1.changed, true);
  assert.equal(r1.state.care.matcha, 1);
  assert.equal(r1.state.care.hearts, 5);
  assert.equal(r1.state.care.activeProp, "matcha");
  assert.equal(r1.state.care.lastCareBy, "alice");
  assert.ok(r1.state.care.bubbleOverride);
  state = r1.state;

  // Same user within 3 minutes -> blocked by cooldown
  const t1 = new Date(t0.getTime() + 120_000);
  const r2 = applyCommand(state, parseCommand("neko: pet"), "alice", "User", t1);
  assert.equal(r2.matched, true);
  assert.equal(r2.changed, false);
  assert.equal(r2.state.care.pets, 0);

  // Different user immediately -> allowed
  const r3 = applyCommand(state, parseCommand("neko: play yarn"), "bob", "User", t1);
  assert.equal(r3.changed, true);
  assert.equal(r3.state.care.yarn, 1);
  assert.equal(r3.state.care.activeProp, "yarn");
  state = r3.state;

  // Alice after 3m01s -> allowed again
  const t2 = new Date(t0.getTime() + 181_000);
  const r4 = applyCommand(state, parseCommand("neko: hat cycle"), "alice", "User", t2);
  assert.equal(r4.changed, true);
  assert.equal(r4.state.care.activeHat, "beanie");
  state = r4.state;

  // Cycle through all remaining hats back to beanie
  let cursorTime = t2.getTime();
  for (const expected of ["party", "crown", "headphones", "witch", "nightcap", "none", "beanie"]) {
    cursorTime += 200_000;
    const res = applyCommand(state, parseCommand("neko: hat cycle"), "alice", "User", new Date(cursorTime));
    assert.equal(res.changed, true);
    assert.equal(res.state.care.activeHat, expected);
    state = res.state;
  }

  // After 2h+, activeProp & bubbleOverride expire cleanly via getEffectiveCare
  const tExpired = new Date(cursorTime + 3 * 60 * 60 * 1000);
  const eff = getEffectiveCare(state.care, tExpired);
  assert.equal(eff.activeProp, "none");
  assert.equal(eff.bubbleOverride, null);
});

test("heart decay drops -1 per 48h with floor 2 and cap 5", () => {
  const base = createInitialState().care;
  base.hearts = 5;
  base.lastCareAt = "2026-12-01T00:00:00Z";

  assert.equal(computeCurrentHearts(base, new Date("2026-12-02T23:59:59Z")), 5);
  assert.equal(computeCurrentHearts(base, new Date("2026-12-03T00:00:00Z")), 4);
  assert.equal(computeCurrentHearts(base, new Date("2026-12-05T00:00:00Z")), 3);
  assert.equal(computeCurrentHearts(base, new Date("2026-12-07T00:00:00Z")), 2);
  // Floor at 2 even after a month
  assert.equal(computeCurrentHearts(base, new Date("2027-01-20T00:00:00Z")), 2);

  // Caring after decay bumps +1 from decayed level (2 -> 3)
  const st = createInitialState();
  st.care = { ...base };
  const cared = applyCommand(st, parseCommand("neko: pet"), "carol", "User", new Date("2027-01-20T00:00:00Z"));
  assert.equal(cared.state.care.hearts, 3);
});

test("stamps stay newest-first, update in place per @user, and cap archive at 60", () => {
  let state = createInitialState();
  let t = Date.parse("2026-12-23T10:00:00Z");

  // Add 65 distinct visitors
  for (let i = 1; i <= 65; i++) {
    t += 1000;
    const prop = STAMP_PROPS[i % STAMP_PROPS.length];
    const res = applyCommand(
      state,
      parseCommand(`stamp: ${prop}`, `note #${i}`),
      `user${i}`,
      "User",
      new Date(t),
    );
    assert.equal(res.changed, true);
    state = res.state;
  }

  assert.equal(state.stamps.length, 60);
  assert.equal(state.stamps[0].user, "user65");
  assert.equal(state.stamps[59].user, "user6");

  // Updating an existing user moves them to front without duplicating
  t += 1000;
  const upd = applyCommand(
    state,
    parseCommand("stamp: ramen", "updated ramen note!"),
    "USER60",
    "User",
    new Date(t),
  );
  assert.equal(upd.changed, true);
  assert.equal(upd.state.stamps.length, 60);
  assert.equal(upd.state.stamps[0].user, "USER60");
  assert.equal(upd.state.stamps[0].prop, "ramen");
  assert.equal(upd.state.stamps[0].note, "updated ramen note!");
  const occurrences = upd.state.stamps.filter((s) => s.user.toLowerCase() === "user60");
  assert.equal(occurrences.length, 1);
});

test("Connect-4 AI takes immediate wins and blocks immediate human threats", () => {
  // Neko has 3 in a row horizontally on bottom row (cols 0,1,2) -> must play col 3 to win
  const winBoard = emptyBoard();
  winBoard[5][0] = 2;
  winBoard[5][1] = 2;
  winBoard[5][2] = 2;
  winBoard[5][5] = 1;
  winBoard[5][6] = 1;
  assert.equal(chooseNekoColumn(winBoard, 5), 3);

  // Human threatens 4 in a row vertically in col 2 -> Neko MUST block col 2
  const blockVert = emptyBoard();
  blockVert[5][2] = 1;
  blockVert[4][2] = 1;
  blockVert[3][2] = 1;
  blockVert[5][0] = 2;
  blockVert[5][6] = 2;
  assert.equal(chooseNekoColumn(blockVert, 5), 2);

  // Human threatens 4 in a row horizontally on bottom row (cols 1,2,3; col 0 blocked by neko) -> must play col 4
  const blockHoriz = emptyBoard();
  blockHoriz[5][0] = 2;
  blockHoriz[5][1] = 1;
  blockHoriz[5][2] = 1;
  blockHoriz[5][3] = 1;
  blockHoriz[4][0] = 2;
  assert.equal(chooseNekoColumn(blockHoriz, 5), 4);
});

test("Connect-4 enforces 1-min cooldown, detects win, auto-resets, and handles full columns", () => {
  let state = createInitialState();
  const t0 = new Date("2026-12-23T12:00:00Z");

  // First drop by alice -> human drops col 4, Neko responds
  const m1 = applyCommand(state, parseCommand("play: col 4"), "alice", "User", t0);
  assert.equal(m1.changed, true);
  assert.equal(m1.state.connect4.board[5][3], 1);
  assert.equal(m1.state.connect4.movesCount, 2);
  assert.ok(m1.state.connect4.nekoLastMove);
  state = m1.state;

  // Back-to-back by alice within 1 min -> cooldown
  const m2 = applyCommand(state, parseCommand("play: col 3"), "alice", "User", new Date(t0.getTime() + 20_000));
  assert.equal(m2.changed, false);

  // Full column rejected
  const fullState = createInitialState();
  for (let r = 0; r < 6; r++) fullState.connect4.board[r][0] = r % 2 === 0 ? 1 : 2;
  const fullRes = applyCommand(fullState, parseCommand("play: col 1"), "bob", "User", t0);
  assert.equal(fullRes.changed, false);

  // Human winning move
  const nearWin = createInitialState();
  nearWin.connect4.board[5][0] = 1;
  nearWin.connect4.board[5][1] = 1;
  nearWin.connect4.board[5][2] = 1;
  nearWin.connect4.board[5][6] = 2;
  nearWin.connect4.board[4][6] = 2;
  nearWin.connect4.movesCount = 5;

  const won = applyCommand(nearWin, parseCommand("play: col 4"), "bob", "User", t0);
  assert.equal(won.changed, true);
  assert.equal(won.state.connect4.status, "human_won");
  assert.equal(won.state.connect4.score.humans, 1);
  assert.equal(won.state.connect4.winnerCells.length, 4);

  // Next drop after finished game auto-resets cleanly while preserving scoreboard
  const nextGame = applyCommand(
    won.state,
    parseCommand("play: col 4"),
    "carol",
    "User",
    new Date(t0.getTime() + 5_000),
  );
  assert.equal(nextGame.changed, true);
  assert.equal(nextGame.state.connect4.status, "playing");
  assert.equal(nextGame.state.connect4.score.humans, 1);
  assert.equal(nextGame.state.connect4.movesCount, 2);
  assert.equal(nextGame.state.connect4.board[5][0], 0);

  // Explicit play: reset clears board and preserves scoreboard
  const reset = applyCommand(
    nextGame.state,
    parseCommand("play: reset"),
    "dave",
    "User",
    new Date(t0.getTime() + 10_000),
  );
  assert.equal(reset.changed, true);
  assert.equal(reset.state.connect4.movesCount, 0);
  assert.equal(reset.state.connect4.score.humans, 1);
});

test("interact.ts CLI handles RENDER_ONLY, valid commands, README marker updates, and injection safely", () => {
  const dir = mkdtempSync(join(tmpdir(), "yourtomo-interact-"));
  try {
    const stateFile = join(dir, "data", "neko-state.json");
    const outDir = join(dir, "dist");
    const readmeFile = join(dir, "README.md");
    const replyFile = join(dir, "reply.md");
    const outputFile = join(dir, "out.txt");

    writeFileSync(
      readmeFile,
      [
        "# Demo",
        "<!-- NEKO-INTERACT:START -->",
        `<img src="https://raw.githubusercontent.com/knowprasad/knowprasad/output/dist/neko-care.svg?v=1">`,
        `<img src="https://raw.githubusercontent.com/knowprasad/knowprasad/output/dist/neko-shelf.svg?v=1">`,
        "<!-- NEKO-INTERACT:END -->",
        "<!-- STAMP-LOG:START -->",
        "_placeholder_",
        "<!-- STAMP-LOG:END -->",
      ].join("\n"),
      "utf8",
    );

    const cliPath = join(process.cwd(), "interact.ts");

    // 1. RENDER_ONLY mode
    execFileSync(process.execPath, [cliPath], {
      env: {
        ...process.env,
        RENDER_ONLY: "1",
        STATE_FILE: stateFile,
        OUT_DIR: outDir,
        README_FILE: readmeFile,
        OUTPUT_FILE: outputFile,
        NOW_ISO: "2026-12-23T12:00:00Z",
      },
    });
    for (const f of [
      "neko-care.svg",
      "neko-care-light.svg",
      "neko-shelf.svg",
      "neko-shelf-light.svg",
      "connect4.svg",
      "connect4-light.svg",
    ]) {
      assert.ok(existsSync(join(outDir, f)), `Missing rendered file ${f}`);
    }

    // 2. Stamp with hostile body payload -> sanitized in README guestbook & ?v= bumped
    execFileSync(process.execPath, [cliPath], {
      env: {
        ...process.env,
        ISSUE_TITLE: "stamp: coffee",
        ISSUE_BODY: "<script>alert(1)</script> Loved the profile! [spam](https://evil.test) | pipe",
        ISSUE_AUTHOR: "visitor-one",
        ISSUE_AUTHOR_TYPE: "User",
        STATE_FILE: stateFile,
        OUT_DIR: outDir,
        README_FILE: readmeFile,
        REPLY_FILE: replyFile,
        OUTPUT_FILE: outputFile,
        NOW_ISO: "2026-12-23T12:05:00Z",
      },
    });

    const outVars = readFileSync(outputFile, "utf8");
    assert.match(outVars, /matched=true/);
    assert.match(outVars, /changed=true/);
    assert.match(outVars, /category=stamp/);
    assert.match(outVars, /care_changed=false/);

    const updatedReadme = readFileSync(readmeFile, "utf8");
    const expectedEpoch = Math.floor(Date.parse("2026-12-23T12:05:00Z") / 1000);
    assert.ok(updatedReadme.includes(`?v=${expectedEpoch}`));
    assert.ok(updatedReadme.includes("`@visitor-one`"));
    assert.doesNotMatch(updatedReadme, /<script|https:\/\/evil\.test/i);

    const reply = readFileSync(replyFile, "utf8");
    assert.match(reply, /Coffee/);
    assert.match(reply, /@visitor-one/);

    // 3. Unrecognized human issue -> matched=false, changed=false
    execFileSync(process.execPath, [cliPath], {
      env: {
        ...process.env,
        ISSUE_TITLE: "Quick question about PlateWise",
        ISSUE_BODY: "Hey Shubham, how did you tune pgvector?",
        ISSUE_AUTHOR: "human-dev",
        ISSUE_AUTHOR_TYPE: "User",
        STATE_FILE: stateFile,
        OUT_DIR: outDir,
        README_FILE: readmeFile,
        REPLY_FILE: replyFile,
        OUTPUT_FILE: outputFile,
        NOW_ISO: "2026-12-23T12:06:00Z",
      },
    });
    const outUnmatched = readFileSync(outputFile, "utf8");
    assert.match(outUnmatched, /matched=false/);
    assert.match(outUnmatched, /changed=false/);

    // Verify helper exports directly
    const md = buildStampLogMarkdown(JSON.parse(readFileSync(stateFile, "utf8")));
    assert.match(md, /\| Visitor \| Souvenir \| Note \| Date \|/);
    const bumped = updateReadmeMarkers("<!-- NEKO-INTERACT:START -->x.svg?v=1<!-- NEKO-INTERACT:END -->", createInitialState(), 999);
    assert.ok(bumped.includes("x.svg?v=999"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
