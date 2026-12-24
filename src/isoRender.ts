// Renders OUR OWN isometric contribution calendar (full year, real data via
// GraphQL) with the small front-facing kitty hopping along the weekly peaks.
// Replaces the lowlighter/metrics isocalendar dependency - zero dependencies,
// pure SMIL. Painter's algorithm: columns drawn far-to-near by (week + day).

import * as sprites from "./sprites.ts";
import type { Calendar } from "./graphApi.ts";
import {
    MOCHI_THEMES,
    MOCHI_MOODS,
    BLUSH,
    BLUSH_DEEP,
    BLUE,
    EYE,
    GOLD,
    TEAL,
    VIOLET,
    getHankenFontCss,
    mochiPaperDefs,
    mix,
    n as fmtNum,
    paintColor,
    shade as shadeMochi,
    type MochiMood,
} from "./mochiTheme.ts";

export type IsoThemeName = "primer" | "mochi";

export interface IsoMochiMeta {
    mood?: string;
    total?: number;
    streak?: number;
}

const WIDTH = 894, HEIGHT = 344; // 344 = fits front-edge month labels for the latest weeks (max y = 336)
const HX = 8, HY = 4;           // iso half-extents (2:1 projection)
const ZUNIT = 2.4, MAXH = 34;   // column height per contribution, capped
const FLAT_H = 2;               // slab height for zero-contribution days
const WEEKS = 53, DAYS = 7;
const OX = Math.round((WIDTH - (WEEKS - 1 + DAYS - 1) * HX) / 2) + (DAYS - 1) * HX; // center the x span (-6..52)
const OY = 78;
const CAT_SCALE = 2;
const CAT_W = 16 * CAT_SCALE, CAT_H = 14 * CAT_SCALE;

const PALETTES: Record<string, any> = {
    dark: { bg: "#0d1117", body: "#e6edf3", accent: "#58a6ff", pink: "#ff9bce", text: "#8b949e", heart: "#ff7b72", lid: "#0d1117", collar: "#58a6ff", tag: "#39d353", cells: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"] },
    light: { bg: "#ffffff", body: "#1f2328", accent: "#0969da", pink: "#e8590c", text: "#57606a", heart: "#cf222e", lid: "#ffffff", collar: "#0969da", tag: "#1a7f37", cells: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"] },
};

const STATE_TEMPO: Record<string, number> = { zoomies: 34, content: 56, hungry: 64, grumpy: 72, overheat: 26 };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function esc(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function level(count: number): number {
    if (count <= 0) return 0;
    if (count <= 3) return 1;
    if (count <= 6) return 2;
    if (count <= 9) return 3;
    return 4;
}

function shade(hex: string, f: number): string {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
    const b = Math.min(255, Math.round((n & 255) * f));
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function height(count: number): number {
    if (count <= 0) return FLAT_H;
    return Math.min(4 + count * ZUNIT, MAXH);
}

// screen coords of a column's ground-level top-face center
function groundX(w: number, d: number): number { return OX + (w - d) * HX; }
function groundY(w: number, d: number): number { return OY + (w + d) * HY; }

function column(cx: number, ty: number, h: number, color: string, tip: string, leftShade = 0.62, rightShade = 0.42): string {
    const top = `${cx},${ty} ${cx + HX},${ty + HY} ${cx},${ty + 2 * HY} ${cx - HX},${ty + HY}`;
    const left = `${cx - HX},${ty + HY} ${cx},${ty + 2 * HY} ${cx},${ty + 2 * HY + h} ${cx - HX},${ty + HY + h}`;
    const right = `${cx + HX},${ty + HY} ${cx},${ty + 2 * HY} ${cx},${ty + 2 * HY + h} ${cx + HX},${ty + HY + h}`;
    return `<g><title>${esc(tip)}</title>` +
        `<polygon points="${left}" fill="${shade(color, leftShade)}"/>` +
        `<polygon points="${right}" fill="${shade(color, rightShade)}"/>` +
        `<polygon points="${top}" fill="${color}"/>` +
        `</g>`;
}

function rectsScaled(grid: string[], colors: Record<string, string>, x0 = 0, y0 = 0, scale = CAT_SCALE): string[] {
    const out: string[] = [];
    for (let r = 0; r < grid.length; r++) {
        const row = grid[r];
        let c = 0;
        while (c < row.length) {
            const ch = row[c];
            if (ch in colors) {
                const s = c;
                while (c < row.length && row[c] === ch) c++;
                out.push(`<rect x="${x0 + s * scale}" y="${y0 + r * scale}" width="${(c - s) * scale}" height="${scale}" fill="${colors[ch]}"/>`);
            } else {
                c++;
            }
        }
    }
    return out;
}


function kitty(state: string, pal: any, colors: Record<string, string>, path: Array<[number, number]>): string[] {
    const dur = STATE_TEMPO[state] ?? 56;
    const fwd = path.map(([px, py]) => `${(px - CAT_W / 2).toFixed(1)} ${(py - CAT_H + 3).toFixed(1)}`);
    const vals = [...fwd, ...fwd.slice(0, -1).reverse()].join(";");
    const n = fwd.length * 2 - 1;
    const kt = Array.from({ length: n }, (_, i) => (i / (n - 1)).toFixed(3)).join(";");
    const cat: string[] = [
        `<g><animateTransform attributeName="transform" type="translate" values="${vals}" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite"/>`, // hop along the weekly peaks, then back
        `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" keyTimes="0;0.5;1" dur="0.8s" repeatCount="indefinite"/>`,
    ];
    cat.push(...rectsScaled(sprites.FRONT_BODY, colors));
    const overlays: Array<[Array<[number, number]>, string]> = [
        [sprites.FRONT_INNER_EARS, pal.pink],
        [sprites.FRONT_COLLAR_BAND, pal.collar],
        [sprites.FRONT_COLLAR_TAG, pal.tag],
    ];
    for (const [coords, col] of overlays) {
        for (const [px, py] of coords) {
            cat.push(`<rect x="${px * CAT_SCALE}" y="${py * CAT_SCALE}" width="${CAT_SCALE}" height="${CAT_SCALE}" fill="${col}"/>`);
        }
    }
    for (const [wx, wy] of sprites.FRONT_WHISKERS) {
        const x = wx * CAT_SCALE - (wx < 8 ? 2 * CAT_SCALE : -CAT_SCALE);
        cat.push(`<rect x="${x}" y="${wy * CAT_SCALE + 1}" width="${3 * CAT_SCALE}" height="1.5" fill="${pal.body}" opacity="0.8"/>`);
    }
    const openR = sprites.FRONT_EYES.map(([ex, ey]) => `<rect x="${ex * CAT_SCALE}" y="${ey * CAT_SCALE}" width="${CAT_SCALE}" height="${CAT_SCALE}" fill="${pal.accent}"/>`).join("");
    const lidR = sprites.FRONT_EYES.map(([ex, ey]) => `<rect x="${ex * CAT_SCALE}" y="${ey * CAT_SCALE}" width="${2 * CAT_SCALE}" height="${CAT_SCALE}" fill="${pal.lid}"/>`).join("");
    cat.push(`<g><animate attributeName="opacity" values="1;0;1" keyTimes="0;0.96;1" calcMode="discrete" dur="4s" repeatCount="indefinite"/>${openR}</g>`);
    cat.push(`<g opacity="0"><animate attributeName="opacity" values="0;1;0" keyTimes="0;0.96;1" calcMode="discrete" dur="4s" repeatCount="indefinite"/>${lidR}</g>`);
    if (state === "content") {
        for (const [beg, ox] of [["0.6s", 8 * CAT_SCALE], ["2.1s", 11 * CAT_SCALE]] as Array<[string, number]>) {
            const cells = rectsScaled(sprites.HEART, { h: pal.heart }, ox, -14, 1.5).join("");
            cat.push(`<g opacity="0"><animateTransform attributeName="transform" type="translate" values="0 0;3 -10" dur="2.4s" begin="${beg}" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.2;0.7;1" dur="2.4s" begin="${beg}" repeatCount="indefinite"/>${cells}</g>`);
        }
    }
    cat.push("</g></g>");
    return cat;
}

const MOCHI_ISO_PALETTES: Record<"dark" | "light", any> = {
    dark: {
        bg: MOCHI_THEMES.dark.bg,
        body: MOCHI_THEMES.dark.ink,
        accent: paintColor(BLUE),
        pink: BLUSH,
        text: MOCHI_THEMES.dark.muted,
        heart: BLUSH_DEEP,
        lid: MOCHI_THEMES.dark.bg,
        collar: paintColor(TEAL),
        tag: GOLD,
        cells: ["#222228", paintColor("#564f80"), paintColor("#3e948e"), paintColor("#db74a0"), paintColor("#9786ff")],
        leftShade: 0.78,
        rightShade: 0.6,
    },
    light: {
        bg: MOCHI_THEMES.light.bg,
        body: MOCHI_THEMES.light.ink,
        accent: paintColor(VIOLET),
        pink: BLUSH_DEEP,
        text: MOCHI_THEMES.light.muted,
        heart: BLUSH_DEEP,
        lid: MOCHI_THEMES.light.bg,
        collar: paintColor(TEAL),
        tag: GOLD,
        cells: ["#e6dfd5", paintColor("#c6b8f3"), paintColor("#58c0b8"), paintColor("#f28cb6"), paintColor("#8f7dff")],
        leftShade: 0.86,
        rightShade: 0.74,
    },
};

function resolveMochiMood(state: string, metaMood?: string): MochiMood {
    if (metaMood && metaMood in MOCHI_MOODS) return metaMood as MochiMood;
    if (state === "zoomies" || state === "release") return "thrilled";
    if (state === "sleeping" || state === "hibernating") return "napping";
    if (state === "hungry" || state === "grumpy") return "daydreaming";
    if (state === "content") return "focused";
    return "curious";
}

// Smooth ~28x24 vector Mochi-Neko hopping along the isometric weekly peaks
function mochiIsoKitty(state: string, mood: MochiMood, path: Array<[number, number]>): string[] {
    const dur = STATE_TEMPO[state] ?? 56;
    const mw = 28, mh = 24;
    const fwd = path.map(([px, py]) => `${(px - mw / 2).toFixed(1)} ${(py - mh + 4).toFixed(1)}`);
    const vals = [...fwd, ...fwd.slice(0, -1).reverse()].join(";");
    const count = fwd.length * 2 - 1;
    const kt = Array.from({ length: count }, (_, i) => (i / (count - 1)).toFixed(3)).join(";");

    const skin = paintColor(MOCHI_MOODS[mood].skin);
    const skinHi = shadeMochi(skin, 0.24);
    const tailCol = mix(shadeMochi(skin, -0.08), "#4a3a6e", 0.16);
    const earInner = mix(skin, BLUSH, 0.68);
    const noseCol = mood === "thrilled" ? "#c96b85" : BLUSH_DEEP;

    const cat: string[] = [
        `<g class="mochi-iso-cat"><animateTransform attributeName="transform" type="translate" values="${vals}" keyTimes="${kt}" dur="${dur}s" repeatCount="indefinite"/>`,
        `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -3.2;0 0" keyTimes="0;0.5;1" dur="0.85s" repeatCount="indefinite"/>`,
        // Soft floor contact shadow
        `<ellipse cx="14" cy="22.8" rx="9" ry="2.6" fill="#1c0d06" fill-opacity=".24"/>`,
        // Gently wagging vector tail behind body
        `<g><animateTransform attributeName="transform" type="rotate" values="-8 21 18;12 21 18;-8 21 18" dur="2.6s" repeatCount="indefinite"/>` +
            `<path d="M21 18C26 18 29 13 27 8.5" fill="none" stroke="${tailCol}" stroke-width="3.4" stroke-linecap="round"/>` +
            `<circle cx="27" cy="8.5" r="1.5" fill="${skinHi}"/></g>`,
        // Smooth rounded cat-loaf body with two soft ears
        `<path d="M6.2 9.2L4.8 3.6C4.4 2.1 6.1 1.4 7.3 2.5L10.6 5.6C12.8 5.0 15.2 5.0 17.4 5.6L20.7 2.5C21.9 1.4 23.6 2.1 23.2 3.6L21.8 9.2C23.5 11.4 23.8 14.8 22.7 17.6C21.5 20.6 18.2 21.8 14 21.8C9.8 21.8 6.5 20.6 5.3 17.6C4.2 14.8 4.5 11.4 6.2 9.2Z" fill="${skin}"/>`,
        // Subtle warm highlight crescent along top-right shoulder
        `<path d="M16.5 6.8C19.8 7.6 21.6 10.6 21.5 14" fill="none" stroke="#fff3d6" stroke-opacity=".42" stroke-width="1.4" stroke-linecap="round"/>`,
        // Pink inner ears
        `<path d="M6.6 4.4L8.8 6.4L6.7 7.6Z" fill="${earInner}"/>`,
        `<path d="M21.4 4.4L19.2 6.4L21.3 7.6Z" fill="${earInner}"/>`,
        // Tiny tucked loaf paws
        `<ellipse cx="10.2" cy="20.8" rx="2.5" ry="1.3" fill="${skinHi}"/>`,
        `<ellipse cx="17.8" cy="20.8" rx="2.5" ry="1.3" fill="${skinHi}"/>`,
        // Soft pink cheek blush
        `<ellipse cx="7.9" cy="15.1" rx="2.1" ry="1.15" fill="${BLUSH}" fill-opacity=".68"/>`,
        `<ellipse cx="20.1" cy="15.1" rx="2.1" ry="1.15" fill="${BLUSH}" fill-opacity=".68"/>`,
        // Blinking pill eyes with catchlights
        `<g><animate attributeName="opacity" values="1;0;1" keyTimes="0;0.95;1" calcMode="discrete" dur="4.2s" repeatCount="indefinite"/>` +
            `<rect x="9.1" y="10.8" width="2.4" height="3.2" rx="1.2" fill="${EYE}"/>` +
            `<rect x="16.5" y="10.9" width="2.4" height="3.2" rx="1.2" fill="${EYE}"/>` +
            `<circle cx="10.7" cy="11.8" r="0.6" fill="#fff8ee"/>` +
            `<circle cx="18.1" cy="11.9" r="0.6" fill="#fff8ee"/></g>`,
        `<g opacity="0"><animate attributeName="opacity" values="0;1;0" keyTimes="0;0.95;1" calcMode="discrete" dur="4.2s" repeatCount="indefinite"/>` +
            `<path d="M8.8 12.6Q10.3 11.4 11.8 12.6M16.2 12.7Q17.7 11.5 19.2 12.7" fill="none" stroke="${EYE}" stroke-width="1.2" stroke-linecap="round"/></g>`,
        // Plush pink nose + tiny :3 mouth
        `<path d="M13.1 13.8Q14 13.4 14.9 13.8Q14.4 14.7 14 14.8Q13.6 14.7 13.1 13.8Z" fill="${noseCol}"/>`,
        `<path d="M12.3 15.6Q13.1 16.5 14 15.7Q14.9 16.5 15.7 15.6" fill="none" stroke="${EYE}" stroke-opacity=".8" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"/>`,
    ];

    // Floating soft blush vector hearts when happy/active
    if (mood === "focused" || mood === "thrilled" || mood === "curious") {
        for (const [beg, hx, sc] of [["0.5s", 19, 0.52], ["2.1s", 23, 0.42]] as Array<[string, number, number]>) {
            cat.push(
                `<g opacity="0"><animateTransform attributeName="transform" type="translate" values="${hx} 2;${hx + 3} -9" dur="2.6s" begin="${beg}" repeatCount="indefinite"/>` +
                    `<animate attributeName="opacity" values="0;0.9;0.9;0" keyTimes="0;0.2;0.7;1" dur="2.6s" begin="${beg}" repeatCount="indefinite"/>` +
                    `<g transform="scale(${sc})"><path d="M0 3C0 0 -5 -2 -5 2C-5 5 0 8 0 10C0 8 5 5 5 2C5 -2 0 0 0 3Z" fill="${BLUSH_DEEP}"/></g></g>`,
            );
        }
    }
    cat.push("</g></g>");
    return cat;
}

export function buildIsoSvg(
    state: string,
    caption: string,
    calendar: Calendar | null,
    palette = "dark",
    attribution = true,
    themeName: IsoThemeName = "primer",
    mochiMeta?: IsoMochiMeta,
): string {
    const isMochi = themeName === "mochi";
    const mode: "dark" | "light" = palette === "light" ? "light" : "dark";
    const pal = isMochi ? { ...MOCHI_ISO_PALETTES[mode] } : { ...PALETTES[palette] };
    if (state === "overheat") pal.body = isMochi ? paintColor("#e86f68") : "#ff7b72";
    const colors = { X: pal.body, p: pal.pink };
    const t = MOCHI_THEMES[mode];
    const parts = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="isometric contribution calendar cat: ${esc(isMochi ? resolveMochiMood(state, mochiMeta?.mood) : state)}">`,
        `<title>isometric contribution calendar cat - ${esc(isMochi ? resolveMochiMood(state, mochiMeta?.mood) : state)}</title>`,
    ];
    if (isMochi) {
        parts.push(
            `<style>${getHankenFontCss()}text{font-family:HG,ui-sans-serif,system-ui,sans-serif;letter-spacing:-.01em}</style>`,
            `<defs><clipPath id="iso-card"><rect width="${WIDTH}" height="${HEIGHT}" rx="14"/></clipPath>${mochiPaperDefs(t, WIDTH, HEIGHT, "iso-")}</defs>`,
            `<g clip-path="url(#iso-card)">`,
            `<rect width="${WIDTH}" height="${HEIGHT}" fill="${t.bg}"/>`,
            `<rect width="${WIDTH}" height="${HEIGHT}" filter="url(#iso-sheet)" opacity="${fmtNum(t.sheet)}"/>`,
        );
    } else {
        parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="${pal.bg}"/>`);
    }

    // day grid indexed [week][day]; missing data renders as flat slabs
    const grid: Array<Array<{ date: string; count: number }>> = [];
    for (let w = 0; w < WEEKS; w++) {
        grid.push(Array.from({ length: DAYS }, () => ({ date: "", count: 0 })));
    }
    let total: number | null = null;
    if (calendar) {
        calendar.days.forEach((d, i) => {
            const w = Math.floor(i / 7), day = i % 7;
            if (w < WEEKS) grid[w][day] = d;
        });
        total = calendar.total;
    }

    // columns far-to-near
    const ls = isMochi ? pal.leftShade : 0.62;
    const rs = isMochi ? pal.rightShade : 0.42;
    for (let w = 0; w < WEEKS; w++) {
        for (let d = 0; d < DAYS; d++) {
            const cell = grid[w][d];
            const h = height(cell.count);
            const tip = cell.date ? `${cell.date}: ${cell.count} contributions` : "no data";
            parts.push(column(groundX(w, d), groundY(w, d) - h, h, pal.cells[level(cell.count)], tip, ls, rs));
        }
    }

    // month labels along the front (d = 6) edge, where a week holds the 1st
    if (calendar) {
        for (let w = 0; w < WEEKS; w++) {
            const first = grid[w].find((c) => c.date && c.date.slice(8, 10) === "01");
            if (first) {
                const m = MONTHS[parseInt(first.date.slice(5, 7), 10) - 1];
                if (isMochi) {
                    parts.push(`<text x="${groundX(w, 6) - 8}" y="${groundY(w, 6) + 2 * HY + FLAT_H + 16}" font-size="10.5" font-weight="500" fill="${pal.text}">${m}</text>`);
                } else {
                    parts.push(`<text x="${groundX(w, 6) - 8}" y="${groundY(w, 6) + 2 * HY + FLAT_H + 16}" font-family="monospace" font-size="10" fill="${pal.text}">${m}</text>`);
                }
            }
        }
    }

    // cat path: the peak (max-count day) of each week
    const path: Array<[number, number]> = [];
    for (let w = 0; w < WEEKS; w++) {
        let best = 0;
        for (let d = 1; d < DAYS; d++) if (grid[w][d].count > grid[w][best].count) best = d;
        path.push([groundX(w, best), groundY(w, best) - height(grid[w][best].count)]);
    }

    if (isMochi) {
        const mochiMood = resolveMochiMood(state, mochiMeta?.mood);
        parts.push(...mochiIsoKitty(state, mochiMood, path));

        const yearTotal = mochiMeta?.total ?? total;
        const footerParts = ["neko's year in commits"];
        if (yearTotal !== null && yearTotal !== undefined) {
            footerParts.push(`${yearTotal.toLocaleString("en-US")} contributions`);
        } else {
            footerParts.push("graph data unavailable");
        }
        if (mochiMeta?.streak && mochiMeta.streak >= 3) {
            footerParts.push(`${mochiMeta.streak}-day streak`);
        }
        footerParts.push("refreshed every 6h");
        if (attribution) footerParts.push("YourTomo");
        const label = footerParts.join(" · ");

        const legendSquares = (pal.cells as string[])
            .map((col: string, i: number) => {
                const sx = WIDTH - 108 + i * 12;
                const strokeAttr = i === 0 ? ` stroke="${t.border}" stroke-width="0.6"` : "";
                return `<rect x="${sx}" y="21.5" width="8" height="8" rx="2.2" fill="${col}"${strokeAttr}/>`;
            })
            .join("");
        parts.push(
            `<g class="mochi-iso-legend" aria-hidden="true">` +
                `<text x="${WIDTH - 114}" y="29" text-anchor="end" font-size="10.5" fill="${pal.text}" fill-opacity=".85">less</text>` +
                legendSquares +
                `<text x="${WIDTH - 46}" y="29" font-size="10.5" fill="${pal.text}" fill-opacity=".85">more</text>` +
                `</g>`,
        );

        parts.push(`<text x="20" y="${HEIGHT - 13}" font-size="12" fill="${pal.text}">${esc(label)}</text>`);
        parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" rx="14" filter="url(#iso-grain)"/>`);
        parts.push(`</g>`);
        parts.push(`<rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${HEIGHT - 1}" rx="13.5" fill="none" stroke="${t.border}"/>`);
    } else {
        parts.push(...kitty(state, pal, colors, path));
        let label = `state: ${state} - ${caption}`;
        label += total !== null ? ` · ${total} contributions this year` : " · graph data unavailable";
        label += " · regenerated every 6h";
        if (attribution) label += " · github-pet by prsdx";
        parts.push(`<text x="16" y="${HEIGHT - 10}" font-family="monospace" font-size="12" fill="${pal.text}">${esc(label)}</text>`);
    }
    parts.push("</svg>");
    return parts.join("\n");
}
