// Zero-dependency interactive playground state engine for YourTomo.
// Powers Neko care, visitor stamp shelf, and communal Connect-4 vs. Neko AI
// strictly via GitHub Issues with allowlist parsing, bot rejection, cooldowns,
// and input sanitization.

export type HatName =
    | "none"
    | "beanie"
    | "party"
    | "crown"
    | "headphones"
    | "witch"
    | "nightcap";

export type ActiveProp = "none" | "matcha" | "yarn" | "petted";

export type StampProp =
    | "coffee"
    | "ramen"
    | "monstera"
    | "handheld"
    | "vinyl"
    | "star"
    | "duck"
    | "paperclip";

export type Connect4Status = "playing" | "human_won" | "neko_won" | "draw";

export interface CareState {
    pets: number;
    fish: number;
    matcha: number;
    yarn: number;
    hearts: number;
    lastCareAt: string | null;
    lastCareBy: string | null;
    activeHat: HatName;
    activeProp: ActiveProp;
    activePropUntil: string | null;
    bubbleOverride: string | null;
    bubbleUntil: string | null;
}

export interface StampEntry {
    id: string;
    prop: StampProp;
    user: string;
    note: string;
    at: string;
}

export interface Connect4State {
    board: number[][]; // 6 rows x 7 cols: 0 empty, 1 human, 2 neko
    status: Connect4Status;
    winnerCells: Array<[number, number]>;
    lastMove: { col: number; row: number; by: string; at: string } | null;
    nekoLastMove: { col: number; row: number } | null;
    score: { humans: number; neko: number; draws: number };
    movesCount: number;
}

export interface UserCooldown {
    careAt?: string;
    playAt?: string;
}

export interface PlaygroundState {
    version: 1;
    care: CareState;
    stamps: StampEntry[];
    connect4: Connect4State;
    cooldowns: Record<string, UserCooldown>;
}

export type PlaygroundCommand =
    | { kind: "care"; action: "pet" | "fish" | "matcha" | "yarn" | "hat_cycle" }
    | { kind: "care"; action: "hat_set"; hat: HatName }
    | { kind: "stamp"; prop: StampProp; note: string }
    | { kind: "connect4"; action: "drop"; col: number }
    | { kind: "connect4"; action: "reset" };

export interface ApplyResult {
    matched: boolean;
    changed: boolean;
    category: "care" | "stamp" | "connect4" | "none";
    state: PlaygroundState;
    replyMarkdown: string;
    summary: string;
}

export const HAT_CYCLE: readonly HatName[] = [
    "beanie",
    "party",
    "crown",
    "headphones",
    "witch",
    "nightcap",
    "none",
];

export const STAMP_PROPS: readonly StampProp[] = [
    "coffee",
    "ramen",
    "monstera",
    "handheld",
    "vinyl",
    "star",
    "duck",
    "paperclip",
];

export const STAMP_LABELS: Record<StampProp, string> = {
    coffee: "Coffee",
    ramen: "Ramen",
    monstera: "Monstera",
    handheld: "Handheld",
    vinyl: "Vinyl",
    star: "Origami Star",
    duck: "Rubber Duck",
    paperclip: "Paperclip",
};

export const CARE_COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes
export const PLAY_COOLDOWN_MS = 1 * 60 * 1000; // 1 minute
export const PROP_DURATION_MS = 2 * 60 * 60 * 1000; // 2 hours
export const HEART_DECAY_STEP_MS = 48 * 60 * 60 * 1000; // 48 hours
export const SHELF_VISIBLE_MAX = 12;
export const STAMP_ARCHIVE_MAX = 60;
export const MAX_NOTE_LEN = 60;
export const C4_ROWS = 6;
export const C4_COLS = 7;

const VALID_HATS = new Set<string>(HAT_CYCLE);
const VALID_PROPS = new Set<string>(["none", "matcha", "yarn", "petted"]);
const VALID_STAMPS = new Set<string>(STAMP_PROPS);
const VALID_C4_STATUS = new Set<string>(["playing", "human_won", "neko_won", "draw"]);

// Lightweight whole-word profanity/slur filter for public guestbook notes
const PROFANITY_RE =
    /\b(fuck\w*|shit\w*|bitch\w*|asshole\w*|bastard\w*|cunt\w*|dick\w*|pussy\w*|slut\w*|whore\w*|nigg\w*|fagg\w*|retard\w*)\b/gi;

export function emptyBoard(): number[][] {
    return Array.from({ length: C4_ROWS }, () => Array<number>(C4_COLS).fill(0));
}

export function createInitialState(): PlaygroundState {
    return {
        version: 1,
        care: {
            pets: 0,
            fish: 0,
            matcha: 0,
            yarn: 0,
            hearts: 4,
            lastCareAt: null,
            lastCareBy: null,
            activeHat: "none",
            activeProp: "none",
            activePropUntil: null,
            bubbleOverride: null,
            bubbleUntil: null,
        },
        stamps: [],
        connect4: {
            board: emptyBoard(),
            status: "playing",
            winnerCells: [],
            lastMove: null,
            nekoLastMove: null,
            score: { humans: 0, neko: 0, draws: 0 },
            movesCount: 0,
        },
        cooldowns: {},
    };
}

function asNonNegInt(v: unknown, fallback = 0): number {
    return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

function asNullableIso(v: unknown): string | null {
    if (typeof v !== "string" || !v.trim()) return null;
    return Number.isFinite(Date.parse(v)) ? v : null;
}

export function sanitizeHandle(actor: string): string {
    const cleaned = actor.replace(/^@+/, "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 39);
    return cleaned || "visitor";
}

export function isBotActor(actor: string, actorType: string): boolean {
    if (!actor || !actor.trim()) return true;
    if (actorType && actorType !== "User") return true;
    return /\[bot\]$/i.test(actor.trim());
}

export function sanitizeNote(raw: string): string {
    if (!raw || typeof raw !== "string") return "";

    // Strip HTML comments (common in GitHub issue templates)
    const noComments = raw.replace(/<!--[\s\S]*?-->/g, " ");

    // Pick first meaningful non-empty, non-heading, non-placeholder line
    const lines = noComments.split(/\r?\n/);
    let chosen = "";
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (/^#{1,6}\s/.test(trimmed)) continue;
        if (/^[-*_]{3,}$/.test(trimmed)) continue;
        if (/^(?:optional\s+one-line\s+note|click\s+["'“]?create["'”]?)/i.test(trimmed)) continue;
        chosen = trimmed;
        break;
    }
    if (!chosen) return "";

    // Strip HTML/script blocks and tags
    let s = chosen
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]*>/g, " ");

    // Unwrap markdown images/links so URLs never survive
    s = s
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/https?:\/\/\S+/gi, " ")
        .replace(/\bwww\.\S+/gi, " ")
        .replace(/\b(?:javascript|data|vbscript):\S*/gi, " ");

    // Strip control characters, backticks, angle brackets, and table pipes
    s = s
        .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
        .replace(/[<>`]/g, "")
        .replace(/\|/g, "/")
        .replace(PROFANITY_RE, "***")
        .replace(/\s+/g, " ")
        .trim();

    return [...s].slice(0, MAX_NOTE_LEN).join("").trim();
}

export function normalizeState(raw: unknown): PlaygroundState {
    const base = createInitialState();
    if (!raw || typeof raw !== "object") return base;
    const obj = raw as Record<string, unknown>;

    if (obj.care && typeof obj.care === "object") {
        const c = obj.care as Record<string, unknown>;
        base.care = {
            pets: asNonNegInt(c.pets, 0),
            fish: asNonNegInt(c.fish, 0),
            matcha: asNonNegInt(c.matcha, 0),
            yarn: asNonNegInt(c.yarn, 0),
            hearts: Math.max(2, Math.min(5, asNonNegInt(c.hearts, 4))),
            lastCareAt: asNullableIso(c.lastCareAt),
            lastCareBy: typeof c.lastCareBy === "string" && c.lastCareBy.trim() ? sanitizeHandle(c.lastCareBy) : null,
            activeHat: typeof c.activeHat === "string" && VALID_HATS.has(c.activeHat) ? (c.activeHat as HatName) : "none",
            activeProp:
                typeof c.activeProp === "string" && VALID_PROPS.has(c.activeProp)
                    ? (c.activeProp as ActiveProp)
                    : "none",
            activePropUntil: asNullableIso(c.activePropUntil),
            bubbleOverride:
                typeof c.bubbleOverride === "string" && c.bubbleOverride.trim()
                    ? sanitizeNote(c.bubbleOverride)
                    : null,
            bubbleUntil: asNullableIso(c.bubbleUntil),
        };
    }

    if (Array.isArray(obj.stamps)) {
        const seen = new Set<string>();
        const stamps: StampEntry[] = [];
        for (const item of obj.stamps) {
            if (!item || typeof item !== "object") continue;
            const s = item as Record<string, unknown>;
            if (typeof s.prop !== "string" || !VALID_STAMPS.has(s.prop)) continue;
            if (typeof s.user !== "string" || !s.user.trim()) continue;
            const user = sanitizeHandle(s.user);
            const key = user.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            const at = asNullableIso(s.at) ?? new Date(0).toISOString();
            stamps.push({
                id: typeof s.id === "string" && s.id.trim() ? s.id.slice(0, 64) : `${at}-${key}`,
                prop: s.prop as StampProp,
                user,
                note: typeof s.note === "string" ? sanitizeNote(s.note) : "",
                at,
            });
            if (stamps.length >= STAMP_ARCHIVE_MAX) break;
        }
        base.stamps = stamps;
    }

    if (obj.connect4 && typeof obj.connect4 === "object") {
        const g = obj.connect4 as Record<string, unknown>;
        const board = emptyBoard();
        if (Array.isArray(g.board) && g.board.length === C4_ROWS) {
            for (let r = 0; r < C4_ROWS; r++) {
                const row = g.board[r];
                if (!Array.isArray(row) || row.length !== C4_COLS) continue;
                for (let c = 0; c < C4_COLS; c++) {
                    const cell = row[c];
                    board[r][c] = cell === 1 || cell === 2 ? cell : 0;
                }
            }
        }
        const winnerCells: Array<[number, number]> = [];
        if (Array.isArray(g.winnerCells)) {
            for (const pair of g.winnerCells) {
                if (
                    Array.isArray(pair) &&
                    pair.length === 2 &&
                    typeof pair[0] === "number" &&
                    typeof pair[1] === "number" &&
                    pair[0] >= 0 &&
                    pair[0] < C4_ROWS &&
                    pair[1] >= 0 &&
                    pair[1] < C4_COLS
                ) {
                    winnerCells.push([pair[0], pair[1]]);
                }
            }
        }
        let lastMove: Connect4State["lastMove"] = null;
        if (g.lastMove && typeof g.lastMove === "object") {
            const lm = g.lastMove as Record<string, unknown>;
            if (
                typeof lm.col === "number" &&
                typeof lm.row === "number" &&
                lm.col >= 0 &&
                lm.col < C4_COLS &&
                lm.row >= 0 &&
                lm.row < C4_ROWS &&
                typeof lm.by === "string"
            ) {
                lastMove = {
                    col: lm.col,
                    row: lm.row,
                    by: sanitizeHandle(lm.by),
                    at: asNullableIso(lm.at) ?? new Date(0).toISOString(),
                };
            }
        }
        let nekoLastMove: Connect4State["nekoLastMove"] = null;
        if (g.nekoLastMove && typeof g.nekoLastMove === "object") {
            const nm = g.nekoLastMove as Record<string, unknown>;
            if (
                typeof nm.col === "number" &&
                typeof nm.row === "number" &&
                nm.col >= 0 &&
                nm.col < C4_COLS &&
                nm.row >= 0 &&
                nm.row < C4_ROWS
            ) {
                nekoLastMove = { col: nm.col, row: nm.row };
            }
        }
        const sc = g.score && typeof g.score === "object" ? (g.score as Record<string, unknown>) : {};
        base.connect4 = {
            board,
            status:
                typeof g.status === "string" && VALID_C4_STATUS.has(g.status)
                    ? (g.status as Connect4Status)
                    : "playing",
            winnerCells,
            lastMove,
            nekoLastMove,
            score: {
                humans: asNonNegInt(sc.humans, 0),
                neko: asNonNegInt(sc.neko, 0),
                draws: asNonNegInt(sc.draws, 0),
            },
            movesCount: asNonNegInt(g.movesCount, 0),
        };
    }

    if (obj.cooldowns && typeof obj.cooldowns === "object" && !Array.isArray(obj.cooldowns)) {
        const cd: Record<string, UserCooldown> = {};
        for (const [k, v] of Object.entries(obj.cooldowns as Record<string, unknown>)) {
            if (!v || typeof v !== "object") continue;
            const entry = v as Record<string, unknown>;
            const careAt = asNullableIso(entry.careAt) ?? undefined;
            const playAt = asNullableIso(entry.playAt) ?? undefined;
            if (careAt || playAt) {
                cd[k.toLowerCase()] = { ...(careAt ? { careAt } : {}), ...(playAt ? { playAt } : {}) };
            }
        }
        base.cooldowns = cd;
    }

    return base;
}

export function cloneState(state: PlaygroundState): PlaygroundState {
    return structuredClone(state);
}

// Strict allowlist parser. Returns null for any unrecognized title so genuine
// human issues are NEVER touched or auto-closed.
export function parseCommand(title: string, body = ""): PlaygroundCommand | null {
    if (typeof title !== "string") return null;
    const clean = title.trim().replace(/\s+/g, " ");
    if (!clean) return null;

    if (/^neko:\s*pet$/i.test(clean)) {
        return { kind: "care", action: "pet" };
    }
    if (/^neko:\s*feed\s+(?:fish|taiyaki)$/i.test(clean)) {
        return { kind: "care", action: "fish" };
    }
    if (/^neko:\s*feed\s+matcha$/i.test(clean)) {
        return { kind: "care", action: "matcha" };
    }
    if (/^neko:\s*play\s+yarn$/i.test(clean)) {
        return { kind: "care", action: "yarn" };
    }
    if (/^neko:\s*hat\s+cycle$/i.test(clean)) {
        return { kind: "care", action: "hat_cycle" };
    }
    const hatMatch = clean.match(/^neko:\s*hat\s+(beanie|party|crown|headphones|witch|nightcap|none)$/i);
    if (hatMatch) {
        return { kind: "care", action: "hat_set", hat: hatMatch[1].toLowerCase() as HatName };
    }

    const stampMatch = clean.match(
        /^stamp:\s*(coffee|ramen|monstera|handheld|vinyl|star|duck|paperclip)$/i,
    );
    if (stampMatch) {
        return {
            kind: "stamp",
            prop: stampMatch[1].toLowerCase() as StampProp,
            note: sanitizeNote(body),
        };
    }

    const colMatch = clean.match(/^play:\s*col\s+([1-7])$/i);
    if (colMatch) {
        return { kind: "connect4", action: "drop", col: parseInt(colMatch[1], 10) - 1 };
    }
    if (/^play:\s*reset$/i.test(clean)) {
        return { kind: "connect4", action: "reset" };
    }

    return null;
}

export function computeCurrentHearts(care: CareState, now: Date): number {
    const base = Math.max(2, Math.min(5, Math.floor(care.hearts)));
    if (!care.lastCareAt) return base;
    const lastMs = Date.parse(care.lastCareAt);
    if (!Number.isFinite(lastMs)) return base;
    const elapsed = Math.max(0, now.getTime() - lastMs);
    const decay = Math.floor(elapsed / HEART_DECAY_STEP_MS);
    return Math.max(2, Math.min(5, base - decay));
}

export function getEffectiveCare(care: CareState, now: Date): CareState {
    const nowMs = now.getTime();
    const propActive = care.activePropUntil !== null && Date.parse(care.activePropUntil) > nowMs;
    const bubbleActive = care.bubbleUntil !== null && Date.parse(care.bubbleUntil) > nowMs;
    return {
        ...care,
        hearts: computeCurrentHearts(care, now),
        activeProp: propActive ? care.activeProp : "none",
        activePropUntil: propActive ? care.activePropUntil : null,
        bubbleOverride: bubbleActive ? care.bubbleOverride : null,
        bubbleUntil: bubbleActive ? care.bubbleUntil : null,
    };
}

// ------------------------------------------------------------------ Connect-4 Engine & AI

const DIRECTIONS: ReadonlyArray<[number, number]> = [
    [0, 1], // horizontal
    [1, 0], // vertical
    [1, 1], // down-right
    [-1, 1], // up-right
];

export function findDropRow(board: number[][], col: number): number {
    if (col < 0 || col >= C4_COLS) return -1;
    for (let r = C4_ROWS - 1; r >= 0; r--) {
        if (board[r][col] === 0) return r;
    }
    return -1;
}

export function findWinningCells(board: number[][], player: 1 | 2): Array<[number, number]> | null {
    for (let r = 0; r < C4_ROWS; r++) {
        for (let c = 0; c < C4_COLS; c++) {
            if (board[r][c] !== player) continue;
            for (const [dr, dc] of DIRECTIONS) {
                const cells: Array<[number, number]> = [[r, c]];
                for (let step = 1; step < 4; step++) {
                    const nr = r + dr * step;
                    const nc = c + dc * step;
                    if (nr < 0 || nr >= C4_ROWS || nc < 0 || nc >= C4_COLS) break;
                    if (board[nr][nc] !== player) break;
                    cells.push([nr, nc]);
                }
                if (cells.length === 4) return cells;
            }
        }
    }
    return null;
}

export function isBoardFull(board: number[][]): boolean {
    for (let c = 0; c < C4_COLS; c++) {
        if (board[0][c] === 0) return false;
    }
    return true;
}

function validColumns(board: number[][]): number[] {
    // Center-first ordering boosts alpha-beta pruning and tie preference
    const order = [3, 2, 4, 1, 5, 0, 6];
    const cols: number[] = [];
    for (const c of order) {
        if (board[0][c] === 0) cols.push(c);
    }
    return cols;
}

function scoreWindow(cells: [number, number, number, number]): number {
    let neko = 0;
    let human = 0;
    let empty = 0;
    for (const v of cells) {
        if (v === 2) neko++;
        else if (v === 1) human++;
        else empty++;
    }
    if (neko === 4) return 10000;
    if (human === 4) return -10000;
    if (neko === 3 && empty === 1) return 14;
    if (neko === 2 && empty === 2) return 3;
    if (human === 3 && empty === 1) return -18;
    if (human === 2 && empty === 2) return -3;
    return 0;
}

function evaluateBoard(board: number[][]): number {
    let score = 0;

    // Favor central control
    for (let r = 0; r < C4_ROWS; r++) {
        if (board[r][3] === 2) score += 5;
        else if (board[r][3] === 1) score -= 4;
        if (board[r][2] === 2) score += 2;
        if (board[r][4] === 2) score += 2;
    }

    // Horizontal windows
    for (let r = 0; r < C4_ROWS; r++) {
        for (let c = 0; c <= C4_COLS - 4; c++) {
            score += scoreWindow([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]]);
        }
    }
    // Vertical windows
    for (let c = 0; c < C4_COLS; c++) {
        for (let r = 0; r <= C4_ROWS - 4; r++) {
            score += scoreWindow([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]]);
        }
    }
    // Diagonal down-right
    for (let r = 0; r <= C4_ROWS - 4; r++) {
        for (let c = 0; c <= C4_COLS - 4; c++) {
            score += scoreWindow([
                board[r][c],
                board[r + 1][c + 1],
                board[r + 2][c + 2],
                board[r + 3][c + 3],
            ]);
        }
    }
    // Diagonal up-right
    for (let r = 3; r < C4_ROWS; r++) {
        for (let c = 0; c <= C4_COLS - 4; c++) {
            score += scoreWindow([
                board[r][c],
                board[r - 1][c + 1],
                board[r - 2][c + 2],
                board[r - 3][c + 3],
            ]);
        }
    }
    return score;
}

function minimax(
    board: number[][],
    depth: number,
    alpha: number,
    beta: number,
    maximizing: boolean,
): number {
    if (findWinningCells(board, 2)) return 100000 + depth;
    if (findWinningCells(board, 1)) return -100000 - depth;
    const cols = validColumns(board);
    if (cols.length === 0) return 0;
    if (depth === 0) return evaluateBoard(board);

    if (maximizing) {
        let best = -Infinity;
        for (const c of cols) {
            const r = findDropRow(board, c);
            board[r][c] = 2;
            const val = minimax(board, depth - 1, alpha, beta, false);
            board[r][c] = 0;
            if (val > best) best = val;
            if (best > alpha) alpha = best;
            if (alpha >= beta) break;
        }
        return best;
    } else {
        let best = Infinity;
        for (const c of cols) {
            const r = findDropRow(board, c);
            board[r][c] = 1;
            const val = minimax(board, depth - 1, alpha, beta, true);
            board[r][c] = 0;
            if (val < best) best = val;
            if (best < beta) beta = best;
            if (alpha >= beta) break;
        }
        return best;
    }
}

export function chooseNekoColumn(board: number[][], movesCount = 0): number {
    const cols = validColumns(board);
    if (cols.length === 0) return -1;

    // 1. Always take an immediate winning move
    for (const c of cols) {
        const r = findDropRow(board, c);
        board[r][c] = 2;
        const win = findWinningCells(board, 2) !== null;
        board[r][c] = 0;
        if (win) return c;
    }

    // 2. Always block an immediate human winning move
    for (const c of cols) {
        const r = findDropRow(board, c);
        board[r][c] = 1;
        const threat = findWinningCells(board, 1) !== null;
        board[r][c] = 0;
        if (threat) return c;
    }

    // 3. Depth-4 alpha-beta search
    const scored: Array<{ col: number; score: number }> = [];
    let bestScore = -Infinity;
    for (const c of cols) {
        const r = findDropRow(board, c);
        board[r][c] = 2;
        const sc = minimax(board, 3, -Infinity, Infinity, false);
        board[r][c] = 0;
        scored.push({ col: c, score: sc });
        if (sc > bestScore) bestScore = sc;
    }

    // Slight deterministic playful personality among near-equal non-forced moves
    const nearBest =
        Math.abs(bestScore) < 50000
            ? scored.filter((item) => item.score >= bestScore - 1)
            : scored.filter((item) => item.score === bestScore);

    if (nearBest.length === 1) return nearBest[0].col;
    const pick = Math.abs(movesCount) % nearBest.length;
    return nearBest[pick].col;
}

// ------------------------------------------------------------------ Main Reducer

function pruneOldCooldowns(cooldowns: Record<string, UserCooldown>, nowMs: number): void {
    const dayMs = 24 * 60 * 60 * 1000;
    for (const [key, entry] of Object.entries(cooldowns)) {
        const careFresh = entry.careAt !== undefined && nowMs - Date.parse(entry.careAt) < dayMs;
        const playFresh = entry.playAt !== undefined && nowMs - Date.parse(entry.playAt) < dayMs;
        if (!careFresh && !playFresh) {
            delete cooldowns[key];
        } else {
            cooldowns[key] = {
                ...(careFresh ? { careAt: entry.careAt } : {}),
                ...(playFresh ? { playAt: entry.playAt } : {}),
            };
        }
    }
}

function formatWait(remainingMs: number): string {
    const secs = Math.max(1, Math.ceil(remainingMs / 1000));
    if (secs < 60) return `${secs}s`;
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export function applyCommand(
    inputState: PlaygroundState,
    cmd: PlaygroundCommand | null,
    actor: string,
    actorType = "User",
    now = new Date(),
): ApplyResult {
    const state = cloneState(normalizeState(inputState));

    if (!cmd) {
        return {
            matched: false,
            changed: false,
            category: "none",
            state,
            replyMarkdown: "",
            summary: "Unrecognized issue title; ignored.",
        };
    }

    if (isBotActor(actor, actorType)) {
        return {
            matched: true,
            changed: false,
            category: cmd.kind,
            state,
            replyMarkdown:
                "neko tilts its head — bots can't join the studio playground! (human visitors only)",
            summary: `Rejected bot actor (${actor || "unknown"}).`,
        };
    }

    const safeActor = sanitizeHandle(actor);
    const actorKey = safeActor.toLowerCase();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    pruneOldCooldowns(state.cooldowns, nowMs);

    // ---------------------------------------------------------- Care Commands
    if (cmd.kind === "care") {
        const lastCare = state.cooldowns[actorKey]?.careAt;
        if (lastCare) {
            const elapsed = nowMs - Date.parse(lastCare);
            if (elapsed >= 0 && elapsed < CARE_COOLDOWN_MS) {
                const wait = formatWait(CARE_COOLDOWN_MS - elapsed);
                return {
                    matched: true,
                    changed: false,
                    category: "care",
                    state,
                    replyMarkdown: `neko is still purring from your last visit, @${safeActor}! Give it **${wait}** before caring again.`,
                    summary: `Care cooldown active for @${safeActor} (${wait} left).`,
                };
            }
        }

        const currentHearts = computeCurrentHearts(state.care, now);
        const nextHearts = Math.min(5, currentHearts + 1);
        const untilIso = new Date(nowMs + PROP_DURATION_MS).toISOString();

        state.care.hearts = nextHearts;
        state.care.lastCareAt = nowIso;
        state.care.lastCareBy = safeActor;

        let actionLine = "";
        if (cmd.action === "pet") {
            state.care.pets += 1;
            state.care.activeProp = "petted";
            state.care.activePropUntil = untilIso;
            state.care.bubbleOverride = `purr... thanks @${safeActor}!`;
            state.care.bubbleUntil = untilIso;
            actionLine = `neko leans into your hand and purrs softly. (**${state.care.pets}** total pets)`;
        } else if (cmd.action === "fish") {
            state.care.fish += 1;
            state.care.activeProp = "petted";
            state.care.activePropUntil = untilIso;
            state.care.bubbleOverride = `nom nom! taiyaki!`;
            state.care.bubbleUntil = untilIso;
            actionLine = `neko happily munches the warm taiyaki! (**${state.care.fish}** taiyaki shared)`;
        } else if (cmd.action === "matcha") {
            state.care.matcha += 1;
            state.care.activeProp = "matcha";
            state.care.activePropUntil = untilIso;
            state.care.bubbleOverride = `*sip* matcha time.`;
            state.care.bubbleUntil = untilIso;
            actionLine = `you poured a steaming cup of matcha beside neko. (**${state.care.matcha}** cups poured)`;
        } else if (cmd.action === "yarn") {
            state.care.yarn += 1;
            state.care.activeProp = "yarn";
            state.care.activePropUntil = untilIso;
            state.care.bubbleOverride = `ooh! yarn!!`;
            state.care.bubbleUntil = untilIso;
            actionLine = `neko bats at the pastel yarn ball! (**${state.care.yarn}** yarn tosses)`;
        } else if (cmd.action === "hat_cycle") {
            const idx = HAT_CYCLE.indexOf(state.care.activeHat);
            const nextHat = HAT_CYCLE[(idx + 1) % HAT_CYCLE.length];
            state.care.activeHat = nextHat;
            state.care.bubbleOverride = nextHat === "none" ? "ears free. breezy!" : `ooh, ${nextHat}!`;
            state.care.bubbleUntil = untilIso;
            actionLine =
                nextHat === "none"
                    ? `neko took off its hat — ears free!`
                    : `neko is now wearing the **${nextHat}**!`;
        } else {
            state.care.activeHat = cmd.hat;
            state.care.bubbleOverride = cmd.hat === "none" ? "ears free. breezy!" : `ooh, ${cmd.hat}!`;
            state.care.bubbleUntil = untilIso;
            actionLine =
                cmd.hat === "none"
                    ? `neko took off its hat — ears free!`
                    : `neko is now wearing the **${cmd.hat}**!`;
        }

        state.cooldowns[actorKey] = { ...state.cooldowns[actorKey], careAt: nowIso };
        const heartMeter = "♥".repeat(nextHearts) + "♡".repeat(5 - nextHearts);

        return {
            matched: true,
            changed: true,
            category: "care",
            state,
            replyMarkdown: [
                `Thanks, @${safeActor}! ${actionLine}`,
                ``,
                `- **Mood:** \`${heartMeter}\` (${nextHearts}/5 hearts)`,
                `- **Hat:** \`${state.care.activeHat}\``,
                ``,
                `_The profile cards refresh automatically in ~20 seconds._`,
            ].join("\n"),
            summary: `Care (${cmd.action}) by @${safeActor}; hearts=${nextHearts}/5, hat=${state.care.activeHat}`,
        };
    }

    // ---------------------------------------------------------- Stamp Commands
    if (cmd.kind === "stamp") {
        const label = STAMP_LABELS[cmd.prop];
        const existingIdx = state.stamps.findIndex((s) => s.user.toLowerCase() === actorKey);
        const replaced = existingIdx >= 0;
        if (replaced) {
            state.stamps.splice(existingIdx, 1);
        }

        const entry: StampEntry = {
            id: `${nowMs.toString(36)}-${actorKey}`,
            prop: cmd.prop,
            user: safeActor,
            note: cmd.note,
            at: nowIso,
        };
        state.stamps.unshift(entry);
        if (state.stamps.length > STAMP_ARCHIVE_MAX) {
            state.stamps = state.stamps.slice(0, STAMP_ARCHIVE_MAX);
        }

        const verb = replaced ? "updated your souvenir on" : "placed a new souvenir on";
        const noteLine = cmd.note ? `\n- **Guestbook note:** "${cmd.note}"` : "";

        return {
            matched: true,
            changed: true,
            category: "stamp",
            state,
            replyMarkdown: [
                `neko carefully arranged your **${label}** on the studio shelf, @${safeActor}!`,
                ``,
                `- You ${verb} neko's shelf (**${state.stamps.length}** total visitor souvenir${state.stamps.length === 1 ? "" : "s"}).${noteLine}`,
                ``,
                `_Refresh the profile in ~20 seconds to see it on the shelf._`,
            ].join("\n"),
            summary: `Stamp (${cmd.prop}) by @${safeActor}${replaced ? " (updated)" : ""}`,
        };
    }

    // ---------------------------------------------------------- Connect-4 Commands
    if (cmd.action === "reset") {
        const lastPlay = state.cooldowns[actorKey]?.playAt;
        if (state.connect4.status === "playing" && state.connect4.movesCount > 0 && lastPlay) {
            const elapsed = nowMs - Date.parse(lastPlay);
            if (elapsed >= 0 && elapsed < PLAY_COOLDOWN_MS) {
                const wait = formatWait(PLAY_COOLDOWN_MS - elapsed);
                return {
                    matched: true,
                    changed: false,
                    category: "connect4",
                    state,
                    replyMarkdown: `Hold on, @${safeActor} — wait **${wait}** before resetting the board mid-game.`,
                    summary: `Connect-4 reset cooldown active for @${safeActor}.`,
                };
            }
        }
        state.connect4.board = emptyBoard();
        state.connect4.status = "playing";
        state.connect4.winnerCells = [];
        state.connect4.lastMove = null;
        state.connect4.nekoLastMove = null;
        state.connect4.movesCount = 0;
        state.cooldowns[actorKey] = { ...state.cooldowns[actorKey], playAt: nowIso };

        return {
            matched: true,
            changed: true,
            category: "connect4",
            state,
            replyMarkdown: [
                `neko tipped the board and cleared all pieces! Fresh game ready, @${safeActor}.`,
                ``,
                `- **Lifetime score:** Humans **${state.connect4.score.humans}** · Neko **${state.connect4.score.neko}**${state.connect4.score.draws > 0 ? ` · Draws **${state.connect4.score.draws}**` : ""}`,
            ].join("\n"),
            summary: `Connect-4 board reset by @${safeActor}`,
        };
    }

    // Drop piece in column 0..6
    const lastPlay = state.cooldowns[actorKey]?.playAt;
    if (lastPlay) {
        const elapsed = nowMs - Date.parse(lastPlay);
        if (elapsed >= 0 && elapsed < PLAY_COOLDOWN_MS) {
            const wait = formatWait(PLAY_COOLDOWN_MS - elapsed);
            return {
                matched: true,
                changed: false,
                category: "connect4",
                state,
                replyMarkdown: `Easy there, @${safeActor}! Give neko **${wait}** (or let another visitor take a turn) before dropping again.`,
                summary: `Connect-4 cooldown active for @${safeActor} (${wait} left).`,
            };
        }
    }

    // Auto-reset cleanly if the previous round already finished
    let autoReset = false;
    if (state.connect4.status !== "playing") {
        state.connect4.board = emptyBoard();
        state.connect4.status = "playing";
        state.connect4.winnerCells = [];
        state.connect4.lastMove = null;
        state.connect4.nekoLastMove = null;
        state.connect4.movesCount = 0;
        autoReset = true;
    }

    const row = findDropRow(state.connect4.board, cmd.col);
    if (row === -1) {
        return {
            matched: true,
            changed: false,
            category: "connect4",
            state,
            replyMarkdown: `Column **${cmd.col + 1}** is completely full, @${safeActor}! Pick another column from 1–7.`,
            summary: `Connect-4 column ${cmd.col + 1} full.`,
        };
    }

    state.connect4.board[row][cmd.col] = 1;
    state.connect4.movesCount += 1;
    state.connect4.lastMove = { col: cmd.col, row, by: safeActor, at: nowIso };
    state.connect4.nekoLastMove = null;
    state.cooldowns[actorKey] = { ...state.cooldowns[actorKey], playAt: nowIso };

    const humanWin = findWinningCells(state.connect4.board, 1);
    if (humanWin) {
        state.connect4.status = "human_won";
        state.connect4.winnerCells = humanWin;
        state.connect4.score.humans += 1;
        return {
            matched: true,
            changed: true,
            category: "connect4",
            state,
            replyMarkdown: [
                `${autoReset ? "_Started a fresh board._ " : ""}@${safeActor} dropped into **column ${cmd.col + 1}** — **Team Humans win!**`,
                ``,
                `neko flattens its ears in admiration. Well played!`,
                `- **Scoreboard:** Humans **${state.connect4.score.humans}** · Neko **${state.connect4.score.neko}**`,
            ].join("\n"),
            summary: `Connect-4 col ${cmd.col + 1} by @${safeActor} -> Team Humans won!`,
        };
    }

    if (isBoardFull(state.connect4.board)) {
        state.connect4.status = "draw";
        state.connect4.score.draws += 1;
        return {
            matched: true,
            changed: true,
            category: "connect4",
            state,
            replyMarkdown: [
                `@${safeActor} dropped into **column ${cmd.col + 1}** — **it's a draw!**`,
                ``,
                `- **Scoreboard:** Humans **${state.connect4.score.humans}** · Neko **${state.connect4.score.neko}** · Draws **${state.connect4.score.draws}**`,
            ].join("\n"),
            summary: `Connect-4 col ${cmd.col + 1} by @${safeActor} -> draw`,
        };
    }

    // Neko's turn
    const nekoCol = chooseNekoColumn(state.connect4.board, state.connect4.movesCount);
    const nekoRow = findDropRow(state.connect4.board, nekoCol);
    if (nekoCol >= 0 && nekoRow >= 0) {
        state.connect4.board[nekoRow][nekoCol] = 2;
        state.connect4.movesCount += 1;
        state.connect4.nekoLastMove = { col: nekoCol, row: nekoRow };

        const nekoWin = findWinningCells(state.connect4.board, 2);
        if (nekoWin) {
            state.connect4.status = "neko_won";
            state.connect4.winnerCells = nekoWin;
            state.connect4.score.neko += 1;
            return {
                matched: true,
                changed: true,
                category: "connect4",
                state,
                replyMarkdown: [
                    `${autoReset ? "_Started a fresh board._ " : ""}@${safeActor} dropped into **column ${cmd.col + 1}**. neko countered in **column ${nekoCol + 1}** — **neko wins!**`,
                    ``,
                    `neko does a smug little tail wag. Drop any column to start a rematch!`,
                    `- **Scoreboard:** Humans **${state.connect4.score.humans}** · Neko **${state.connect4.score.neko}**`,
                ].join("\n"),
                summary: `Connect-4 col ${cmd.col + 1} by @${safeActor}; neko col ${nekoCol + 1} -> neko won!`,
            };
        }

        if (isBoardFull(state.connect4.board)) {
            state.connect4.status = "draw";
            state.connect4.score.draws += 1;
            return {
                matched: true,
                changed: true,
                category: "connect4",
                state,
                replyMarkdown: [
                    `@${safeActor} dropped into **column ${cmd.col + 1}**, neko answered in **column ${nekoCol + 1}** — **it's a draw!**`,
                    ``,
                    `- **Scoreboard:** Humans **${state.connect4.score.humans}** · Neko **${state.connect4.score.neko}** · Draws **${state.connect4.score.draws}**`,
                ].join("\n"),
                summary: `Connect-4 col ${cmd.col + 1} by @${safeActor}; neko col ${nekoCol + 1} -> draw`,
            };
        }
    }

    return {
        matched: true,
        changed: true,
        category: "connect4",
        state,
        replyMarkdown: [
            `${autoReset ? "_Started a fresh board._ " : ""}@${safeActor} dropped into **column ${cmd.col + 1}**, and neko answered in **column ${nekoCol + 1}**.`,
            ``,
            `- **Scoreboard:** Humans **${state.connect4.score.humans}** · Neko **${state.connect4.score.neko}** · Move **#${state.connect4.movesCount}**`,
            ``,
            `_Refresh the profile in ~20 seconds to see the updated board!_`,
        ].join("\n"),
        summary: `Connect-4 col ${cmd.col + 1} by @${safeActor}; neko played col ${nekoCol + 1}`,
    };
}
