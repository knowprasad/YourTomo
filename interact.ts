// Zero-dependency CLI entrypoint for YourTomo's GitHub-native interactive playground.
// Runs directly on Node 24 (`node interact.ts`) or Bun (`bun interact.ts`).
// All untrusted GitHub issue fields are read strictly from process.env.

import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import {
    createInitialState,
    normalizeState,
    parseCommand,
    applyCommand,
    STAMP_LABELS,
    type PlaygroundState,
} from "./src/interactions.ts";
import {
    buildCareBarSvg,
    buildStampShelfSvg,
    buildConnect4Svg,
} from "./src/playgroundRender.ts";

function loadState(stateFile: string): PlaygroundState {
    if (!existsSync(stateFile)) return createInitialState();
    try {
        const raw = JSON.parse(readFileSync(stateFile, "utf8"));
        return normalizeState(raw);
    } catch {
        return createInitialState();
    }
}

function saveState(stateFile: string, state: PlaygroundState): void {
    mkdirSync(dirname(stateFile), { recursive: true });
    writeFileSync(stateFile, JSON.stringify(state, null, 2) + "\n", "utf8");
}

export function renderPlaygroundSvgs(state: PlaygroundState, outDir: string, now = new Date()): string[] {
    mkdirSync(outDir, { recursive: true });
    const files: Array<[string, string]> = [
        ["neko-care.svg", buildCareBarSvg(state, "dark", now)],
        ["neko-care-light.svg", buildCareBarSvg(state, "light", now)],
        ["neko-shelf.svg", buildStampShelfSvg(state, "dark")],
        ["neko-shelf-light.svg", buildStampShelfSvg(state, "light")],
        ["connect4.svg", buildConnect4Svg(state, "dark")],
        ["connect4-light.svg", buildConnect4Svg(state, "light")],
    ];
    const written: string[] = [];
    for (const [name, svg] of files) {
        const full = join(outDir, name);
        writeFileSync(full, svg, "utf8");
        written.push(full);
    }
    return written;
}

function escMdCell(s: string): string {
    return s
        .replace(/[\r\n]+/g, " ")
        .replace(/\|/g, "/")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\[/g, "\\[")
        .replace(/\]/g, "\\]");
}

export function buildStampLogMarkdown(state: PlaygroundState): string {
    if (!state.stamps.length) {
        return "_No visitor souvenirs yet — click a stamp above to be the first!_";
    }
    const header = [
        `| Visitor | Souvenir | Note | Date |`,
        `| :--- | :--- | :--- | :--- |`,
    ];
    const rows = state.stamps.map((entry) => {
        const date = entry.at.slice(0, 10);
        const note = entry.note ? escMdCell(entry.note) : "—";
        const label = STAMP_LABELS[entry.prop] ?? entry.prop;
        return `| \`@${escMdCell(entry.user)}\` | ${escMdCell(label)} | ${note} | ${escMdCell(date)} |`;
    });
    return [...header, ...rows].join("\n");
}

export function updateReadmeMarkers(readmeText: string, state: PlaygroundState, epochSec: number): string {
    let next = readmeText;

    // Bump ?v=<epoch> inside every NEKO-INTERACT marker block for instant GitHub Camo refresh
    next = next.replace(
        /(<!--\s*NEKO-INTERACT:START\s*-->)([\s\S]*?)(<!--\s*NEKO-INTERACT:END\s*-->)/g,
        (_m, start: string, body: string, end: string) => {
            const bumped = body.replace(/\?v=\d+/g, `?v=${epochSec}`);
            return `${start}${bumped}${end}`;
        },
    );

    // Regenerate Markdown guestbook table inside STAMP-LOG markers
    const table = buildStampLogMarkdown(state);
    next = next.replace(
        /(<!--\s*STAMP-LOG:START\s*-->)([\s\S]*?)(<!--\s*STAMP-LOG:END\s*-->)/g,
        (_m, start: string, _body: string, end: string) => `${start}\n${table}\n${end}`,
    );

    return next;
}

function writeOutputs(
    outputs: Record<string, string>,
    outputFile: string | undefined,
    githubOutput: string | undefined,
): void {
    const lines =
        Object.entries(outputs)
            .map(([k, v]) => `${k}=${v.replace(/[\r\n]+/g, " ")}`)
            .join("\n") + "\n";

    if (outputFile) {
        mkdirSync(dirname(outputFile), { recursive: true });
        writeFileSync(outputFile, lines, "utf8");
    }
    if (githubOutput) {
        appendFileSync(githubOutput, lines, "utf8");
    }
}

function main(): void {
    const stateFile = process.env.STATE_FILE || "data/neko-state.json";
    const outDir = process.env.OUT_DIR || "dist";
    const readmeFile = process.env.README_FILE || "";
    const replyFile = process.env.REPLY_FILE || "";
    const outputFile = process.env.OUTPUT_FILE || "";
    const githubOutput = process.env.GITHUB_OUTPUT || "";
    const renderOnly = process.env.RENDER_ONLY === "1" || process.env.RENDER_ONLY === "true";
    const now = process.env.NOW_ISO && Number.isFinite(Date.parse(process.env.NOW_ISO))
        ? new Date(process.env.NOW_ISO)
        : new Date();
    const epochSec = Math.floor(now.getTime() / 1000);

    const state = loadState(stateFile);

    if (renderOnly) {
        if (!existsSync(stateFile)) {
            saveState(stateFile, state);
        }
        renderPlaygroundSvgs(state, outDir, now);
        if (readmeFile && existsSync(readmeFile)) {
            const current = readFileSync(readmeFile, "utf8");
            const updated = updateReadmeMarkers(current, state, epochSec);
            if (updated !== current) {
                writeFileSync(readmeFile, updated, "utf8");
            }
        }
        writeOutputs(
            {
                matched: "false",
                changed: "true",
                category: "none",
                care_changed: "false",
                summary: "Rendered playground SVGs from state.",
            },
            outputFile || undefined,
            githubOutput || undefined,
        );
        console.log(`Rendered 6 playground SVGs into ${outDir}`);
        return;
    }

    const issueTitle = process.env.ISSUE_TITLE || "";
    const issueBody = process.env.ISSUE_BODY || "";
    const issueAuthor = process.env.ISSUE_AUTHOR || "";
    const issueAuthorType = process.env.ISSUE_AUTHOR_TYPE || "User";

    const cmd = parseCommand(issueTitle, issueBody);
    const result = applyCommand(state, cmd, issueAuthor, issueAuthorType, now);

    if (result.changed) {
        saveState(stateFile, result.state);
        renderPlaygroundSvgs(result.state, outDir, now);
        if (readmeFile && existsSync(readmeFile)) {
            const current = readFileSync(readmeFile, "utf8");
            const updated = updateReadmeMarkers(current, result.state, epochSec);
            if (updated !== current) {
                writeFileSync(readmeFile, updated, "utf8");
            }
        }
    }

    if (replyFile) {
        mkdirSync(dirname(replyFile), { recursive: true });
        writeFileSync(replyFile, result.replyMarkdown, "utf8");
    }

    writeOutputs(
        {
            matched: String(result.matched),
            changed: String(result.changed),
            category: result.category,
            care_changed: String(result.changed && result.category === "care"),
            summary: result.summary,
        },
        outputFile || undefined,
        githubOutput || undefined,
    );

    console.log(result.summary);
}

// Only run CLI when executed directly (allows importing helpers in tests)
const invokedPath = process.argv[1] || "";
if (invokedPath.endsWith("interact.ts") || invokedPath.endsWith("interact.mjs")) {
    main();
}
