// Mochi editorial visual design system for YourTomo.
// Warm paper & soft charcoal surfaces, gouache pigment mixing, Hanken Grotesk
// embedded typography, and painterly SVG filters.
// Visual aesthetic inspired by sohamd22/mochi-github (MIT, Copyright (c) 2026 Soham Daga).
// Hanken Grotesk font is licensed under the SIL Open Font License 1.1 (assets/OFL.txt).

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type MochiThemeName = "light" | "dark";
export type MochiMood = "napping" | "daydreaming" | "curious" | "focused" | "thrilled";

export interface MochiTheme {
    bg: string;
    surface: string;
    border: string;
    ink: string;
    muted: string;
    rim: string;
    shadow: number;
    grain: [number, number];
    sheet: number;
    washes: [number, number, number];
    tint: number;
    edge: number;
    chip: [number, number];
}

export const MOCHI_THEMES: Record<MochiThemeName, MochiTheme> = {
    light: {
        bg: "#f5f2ec",
        surface: "#ece7dd",
        border: "#ddd6ca",
        ink: "#222021",
        muted: "#76726d",
        rim: "#6e655f",
        shadow: 0.2,
        grain: [0.32, 0.22],
        sheet: 0.42,
        washes: [0.38, 0.28, 0.26],
        tint: 0.3,
        edge: 0.03,
        chip: [0.13, 0],
    },
    dark: {
        bg: "#131315",
        surface: "#1c1c20",
        border: "#2a2a30",
        ink: "#eeebe6",
        muted: "#9a9894",
        rim: "#c9c0b6",
        shadow: 0.5,
        grain: [0.4, 0.1],
        sheet: 0.12,
        washes: [0.15, 0.11, 0.09],
        tint: 0.14,
        edge: 0.1,
        chip: [0.24, 0.33],
    },
};

export const VIOLET = "#8f7dff";
export const PINK = "#ff7db6";
export const BLUE = "#58b4f5";
export const TEAL = "#42b8b0";
export const INDIGO = "#6f79bd";
export const EYE = "#16171d";

// Unified muted wardrobe palette (never clashes with any of the 5 mood skins)
export const BLUSH = "#f2b3c3";
export const BLUSH_DEEP = "#e595aa";
export const LAVENDER = "#c6b8f3";
export const LAVENDER_DEEP = "#a996e8";
export const PAPER = "#f8f4ec";
export const GREY = "#c9c0b6";
export const FRAME = "#6e655f";
export const LEAD = "#3a3633";
export const MATCHA = "#9bbf99";
export const MATCHA_DEEP = "#6e936d";
export const GOLD = "#e8c07d";
export const GOLD_DEEP = "#cfa054";

export interface MoodVisualSpec {
    skin: string;
    glow: [string, string];
    open?: number;
    happy?: number;
    wide?: number;
    pupil?: number;
    squash?: number;
    tilt?: number;
}

export const MOCHI_MOODS: Record<MochiMood, MoodVisualSpec> = {
    napping: { skin: INDIGO, glow: [VIOLET, BLUE], open: 0.2, happy: 0.3, wide: 0.92, tilt: 0.5 },
    daydreaming: { skin: VIOLET, glow: [PINK, BLUE], happy: 0.12 },
    curious: { skin: BLUE, glow: [VIOLET, PINK], wide: 1.14, pupil: 1.08, tilt: 0.22 },
    focused: { skin: TEAL, glow: [BLUE, VIOLET], wide: 1.06, squash: 0.58, pupil: 0.9 },
    thrilled: { skin: PINK, glow: [VIOLET, BLUE], happy: 0.95, wide: 1.04 },
};

// Card layout geometry (exact Mochi proportions)
export const CARD_W = 830;
export const CARD_H = 260;
export const CX = 660;
export const CY = 130; // +3px vs blob Mochi so cat ears sit comfortably with headroom
export const K = 2.6;
export const R = 19.5 * K; // 50.7
export const U = R / 7.6; // 6.6711
export const GROUND = CY + R + 13; // 193.7
export const TEXT_X = 44;
export const ROOM = CX - R - 44 - TEXT_X; // 521.3
export const PEN = 0.66;

// Character widths in hundredths of an em for Hanken Grotesk (ASCII 32..126)
const WIDTHS = [
    26, 24, 34, 70, 56, 75, 69, 17, 22, 22, 40, 56, 24, 33, 24, 42, 56, 56, 56, 56, 56, 56, 56, 56, 56, 56,
    24, 24, 56, 56, 56, 52, 87, 64, 60, 70, 68, 58, 56, 73, 68, 25, 55, 63, 50, 84, 68, 75, 55, 77, 60, 56,
    59, 66, 66, 96, 64, 60, 58, 26, 45, 26, 55, 40, 29, 54, 59, 52, 59, 54, 34, 51, 55, 23, 23, 53, 26, 83,
    55, 58, 59, 59, 41, 47, 35, 55, 52, 75, 52, 52, 47, 24, 26, 24, 56,
];

export function wide(ch: string): number {
    const code = ch.charCodeAt(0);
    if (code > 0x2e7f) return 1.0;
    if (code >= 32 && code <= 126) return WIDTHS[code - 32] / 100;
    return 0.55;
}

export function textWidthEm(text: string): number {
    let sum = 0;
    for (const ch of text) sum += wide(ch);
    return sum;
}

export function fitFontSize(text: string, maxSize: number, room = ROOM, least = 11, extraEm = 0): number {
    const em = Math.max(textWidthEm(text) + extraEm, 1);
    return Math.max(least, Math.min(maxSize, Math.floor(room / em)));
}

export function n(v: number): string {
    const s = v.toFixed(2).replace(/\.?0+$/, "");
    return s === "-0" || s === "" ? "0" : s;
}

export function escXml(s: string): string {
    return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function mix(a: string, b: string, t: number): string {
    let out = "#";
    for (const i of [1, 3, 5]) {
        const ca = parseInt(a.slice(i, i + 2), 16);
        const cb = parseInt(b.slice(i, i + 2), 16);
        out += Math.round(ca * (1 - t) + cb * t).toString(16).padStart(2, "0");
    }
    return out;
}

export function shade(color: string, amount: number): string {
    const to = amount >= 0 ? 255 : 0;
    const f = Math.abs(amount);
    let out = "#";
    for (const i of [1, 3, 5]) {
        const c = parseInt(color.slice(i, i + 2), 16);
        out += Math.round(c + (to - c) * f).toString(16).padStart(2, "0");
    }
    return out;
}

// Mix 20% warm taupe-gray so digital colors feel like soft gouache paint
export function paintColor(hex: string): string {
    return mix(hex, "#b7a696", 0.2);
}

let cachedFontCss: string | null = null;

export function getHankenFontCss(): string {
    if (cachedFontCss !== null) return cachedFontCss;
    try {
        const here = dirname(fileURLToPath(import.meta.url));
        const fontPath = join(here, "..", "assets", "HankenGrotesk.woff2");
        if (existsSync(fontPath)) {
            const b64 = readFileSync(fontPath).toString("base64");
            cachedFontCss = `@font-face{font-family:HG;font-weight:400 700;src:url(data:font/woff2;base64,${b64}) format('woff2')}`;
            return cachedFontCss;
        }
    } catch {
        // Cloudflare Worker / browserless fallback safely drops to system UI sans
    }
    cachedFontCss = "";
    return cachedFontCss;
}

export function speckle(
    r: number,
    g: number,
    b: number,
    channel: "R" | "G" | "B" | "A",
    gain: number,
    bias: number,
    name: string,
    source: string,
): string {
    const row = ["0", "0", "0", "0"];
    row["RGBA".indexOf(channel)] = n(gain);
    return `<feColorMatrix in="${source}" type="matrix" values="0 0 0 0 ${n(r)}  0 0 0 0 ${n(g)}  0 0 0 0 ${n(b)}  ${row.join(" ")} ${n(bias)}" result="${name}"/>`;
}

export function mochiPaperDefs(t: MochiTheme, w: number, h: number, idPrefix = ""): string {
    const [dark, light] = t.grain;
    const p = idPrefix;
    const whole = `filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB"`;
    const turb = (bf: string, seed: number, res: string) =>
        `<feTurbulence type="fractalNoise" baseFrequency="${bf}" numOctaves="2" seed="${seed}" result="${res}"/>`;
    const wob = (scale: number) =>
        `<feDisplacementMap in="SourceGraphic" in2="w" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>`;
    return [
        `<filter id="${p}grain" ${whole}>${turb(".87", 2, "g")}` +
            speckle(0.12, 0.1, 0.09, "R", dark, -0.5 * dark, "d", "g") +
            speckle(1, 0.98, 0.95, "G", -light, 0.5 * light, "l", "g") +
            `<feMerge><feMergeNode in="d"/><feMergeNode in="l"/></feMerge><feComposite in2="SourceAlpha" operator="in"/></filter>`,
        `<filter id="${p}sheet" ${whole}>${turb(".005", 5, "p")}` +
            speckle(0.3, 0.27, 0.25, "R", 0.34, -0.16, "pd", "p") +
            turb(".02", 17, "q") +
            speckle(0.75, 0.82, 0.95, "G", 0.3, -0.15, "ql", "q") +
            `<feMerge><feMergeNode in="pd"/><feMergeNode in="ql"/></feMerge><feComposite in2="SourceAlpha" operator="in"/></filter>`,
        `<filter id="${p}scrap" ${whole}>${turb(".04", 3, "w")}${wob(2.6)}</filter>`,
        `<radialGradient id="${p}edge" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#1a0f08" stop-opacity="0"/><stop offset="1" stop-color="#1a0f08" stop-opacity="${n(t.edge)}"/></radialGradient>`,
    ].join("");
}

export function mochiHeroPaints(t: MochiTheme, skin: string, bodyOutline: string): string {
    const box = (x: number, y: number, w: number, h: number) =>
        `filterUnits="userSpaceOnUse" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" color-interpolation-filters="sRGB"`;
    const him = box(CX - R - 80, CY - R - 95, 2 * R + 170, 2 * R + 145);
    const wideBox = box(-120, -120, CARD_W + 240, CARD_H + 240);
    const turb = (bf: string, seed: number, res: string) =>
        `<feTurbulence type="fractalNoise" baseFrequency="${bf}" numOctaves="2" seed="${seed}" result="${res}"/>`;
    const wob = (scale: number, res = "") =>
        `<feDisplacementMap in="SourceGraphic" in2="w" scale="${scale}" xChannelSelector="R" yChannelSelector="G"${res}/>`;

    const washes = (
        [
            ["wash", 12, 44, 26],
            ["wash2", 31, 36, 22],
            ["wash3", 47, 30, 22],
        ] as Array<[string, number, number, number]>
    )
        .map(
            ([name, seed, scale, blur]) =>
                `<filter id="${name}" ${wideBox}>${turb(".009", seed, "w")}${wob(scale)}<feGaussianBlur stdDeviation="${blur}"/></filter>`,
        )
        .join("");

    return [
        mochiPaperDefs(t, CARD_W, CARD_H),
        washes,
        `<filter id="paint" ${him}>${turb(".028", 4, "w")}${wob(4.6, ' result="s"')}${turb(".016", 9, "m")}` +
            speckle(1, 0.96, 0.88, "B", 0.5, -0.23, "lp", "m") +
            `<feComposite in="lp" in2="s" operator="in" result="lpi"/>` +
            speckle(0.17, 0.09, 0.2, "G", 0.45, -0.2, "dp", "m") +
            `<feComposite in="dp" in2="s" operator="in" result="dpi"/>` +
            `<feMerge><feMergeNode in="s"/><feMergeNode in="dpi"/><feMergeNode in="lpi"/></feMerge></filter>`,
        `<filter id="cut" ${him}>${turb(".05", 6, "w")}${wob(2.5)}</filter>`,
        `<filter id="soften" ${him}><feGaussianBlur stdDeviation="3.2"/></filter>`,
        `<filter id="blushBlur" ${him}><feGaussianBlur stdDeviation="1.6"/></filter>`,
        `<filter id="floor" filterUnits="userSpaceOnUse" x="${n(CX - R - 40)}" y="${n(GROUND - 30)}" width="${n(2 * R + 80)}" height="60"><feGaussianBlur stdDeviation="4"/></filter>`,
        `<radialGradient id="skin" gradientUnits="userSpaceOnUse" cx="${n(CX + 0.32 * R)}" cy="${n(CY - R - 21.5 + 0.3 * (2 * R + 21.5))}" r="${n(R * 2.1)}" fx="${n(CX + 0.4 * R)}" fy="${n(CY - R - 21.5 + 0.24 * (2 * R + 21.5))}">` +
            `<stop offset="0" stop-color="${shade(skin, 0.3)}"/>` +
            `<stop offset=".42" stop-color="${skin}"/>` +
            `<stop offset="1" stop-color="${mix(shade(skin, -0.2), "#4a3a6e", 0.28)}"/></radialGradient>`,
        `<linearGradient id="lit" x1=".1" y1=".9" x2=".9" y2=".1"><stop offset=".34" stop-color="#fff3d6" stop-opacity="0"/><stop offset="1" stop-color="#fff3d6" stop-opacity=".95"/></linearGradient>`,
        `<linearGradient id="far" x1=".9" y1=".1" x2=".1" y2=".9"><stop offset=".45" stop-color="#2a1a3a" stop-opacity="0"/><stop offset="1" stop-color="#2a1a3a" stop-opacity=".34"/></linearGradient>`,
        `<clipPath id="within"><path d="${bodyOutline}"/></clipPath>`,
    ].join("");
}
