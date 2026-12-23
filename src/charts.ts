// Self-generated about-me charts from real GitHub API data. Zero dependencies.
// Every chart is captioned with its data source and window - honest by design.

import {
    MOCHI_THEMES,
    VIOLET,
    getHankenFontCss,
    mochiPaperDefs,
    n as fmtNum,
    paintColor,
} from "./mochiTheme.ts";

const FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

const LANG_COLORS: Record<string, string> = {
    Python: "#3572A5", TypeScript: "#3178c6", JavaScript: "#f1e05a",
    "C++": "#f34b7d", Kotlin: "#A97BFF", HTML: "#e34c26", CSS: "#563d7c",
    C: "#9b9b9b", Shell: "#89e051", Verilog: "#b2b7f8", Java: "#b07219",
    PowerShell: "#5391fe", Go: "#00ADD8", Rust: "#dea584", SCSS: "#c6538c",
    Dockerfile: "#384d54", Makefile: "#427819",
};

function esc(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export type LangsNote = "limit" | "unavailable";
export type ChartThemeName = "primer" | "mochi";

export function langsChart(
    totals: Record<string, number>,
    nRepos: number,
    pal: Record<string, string>,
    note?: LangsNote,
    themeName: ChartThemeName = "primer",
): string {
    const top = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 8);

    if (themeName === "mochi") {
        const bgLower = (pal.bg ?? "").toLowerCase();
        const mode: "light" | "dark" = bgLower === "#ffffff" || bgLower === "#f5f2ec" ? "light" : "dark";
        const t = MOCHI_THEMES[mode];
        const w = 460, rowH = 26, labelW = 104, barMax = 278;
        const h = 54 + rowH * Math.max(top.length, 1) + 26;
        const parts = [
            `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="languages across ${nRepos} public repos">`,
            `<style>${getHankenFontCss()}text{font-family:HG,ui-sans-serif,system-ui,sans-serif;letter-spacing:-.01em}</style>`,
            `<defs><clipPath id="langs-card"><rect width="${w}" height="${h}" rx="14"/></clipPath>${mochiPaperDefs(t, w, h, "langs-")}</defs>`,
            `<g clip-path="url(#langs-card)">`,
            `<rect width="${w}" height="${h}" fill="${t.bg}"/>`,
            `<rect width="${w}" height="${h}" filter="url(#langs-sheet)" opacity="${fmtNum(t.sheet)}"/>`,
            `<text x="20" y="30" font-size="13.5" font-weight="650" fill="${t.ink}">languages across ${nRepos} public repos</text>`,
        ];
        if (top.length === 0) {
            const msg = note === "limit" ? "no language data (api limit)"
                : note === "unavailable" ? "no language data (temporarily unavailable)"
                : "no language data (api limit)";
            parts.push(`<text x="20" y="64" font-size="12" fill="${t.muted}">${msg}</text>`);
        } else {
            const grand = top.reduce((s, [, v]) => s + v, 0);
            top.forEach(([lang, bytes], i) => {
                const y = 48 + i * rowH;
                const share = grand ? bytes / grand : 0;
                const bw = Math.max(Math.round((barMax * bytes) / top[0][1]), 4);
                const color = paintColor(LANG_COLORS[lang] ?? VIOLET);
                parts.push(`<text x="20" y="${y + 12}" font-size="12.5" font-weight="600" fill="${t.ink}">${esc(lang)}</text>`);
                parts.push(`<rect x="${labelW}" y="${y + 1}" width="${barMax}" height="14" rx="5" fill="${t.surface}"/>`);
                parts.push(`<rect x="${labelW}" y="${y + 1}" width="${bw}" height="14" rx="5" fill="${color}"/>`);
                parts.push(`<text x="${labelW + barMax + 10}" y="${y + 12}" font-size="11.5" fill="${t.muted}" style="font-variant-numeric:tabular-nums">${Math.round(share * 100)}%</text>`);
            });
        }
        parts.push(`<text x="${w - 18}" y="${h - 12}" font-size="10.5" fill="${t.muted}" text-anchor="end">live from github api</text>`);
        parts.push(`<rect width="${w}" height="${h}" rx="14" filter="url(#langs-grain)"/>`);
        parts.push(`</g>`);
        parts.push(`<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="13.5" fill="none" stroke="${t.border}"/>`);
        parts.push("</svg>");
        return parts.join("");
    }

    const w = 460, rowH = 24, labelW = 96, barMax = 290;
    const h = 46 + rowH * Math.max(top.length, 1) + 24;
    const parts = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${FONT}">`,
        `<rect width="${w}" height="${h}" rx="10" fill="${pal.bg}"/>`,
        `<text x="16" y="26" font-size="13" fill="${pal.text}">languages across ${nRepos} public repos</text>`,
    ];
    if (top.length === 0) {
        // Honest, reason-specific fallback. The callers that know the cause pass
        // a `note`; otherwise we keep the historical generic text so the
        // Action's own output (which swallows all failures) is unchanged.
        const msg = note === "limit" ? "no language data (api limit)"
            : note === "unavailable" ? "no language data (temporarily unavailable)"
            : "no language data (api limit)";
        parts.push(`<text x="16" y="60" font-size="12" fill="${pal.text}">${msg}</text>`);
    } else {
        const grand = top.reduce((s, [, v]) => s + v, 0);
        top.forEach(([lang, bytes], i) => {
            const y = 44 + i * rowH;
            const share = grand ? bytes / grand : 0;
            const bw = Math.max(Math.round((barMax * bytes) / top[0][1]), 3);
            const color = LANG_COLORS[lang] ?? pal.accent;
            parts.push(`<text x="16" y="${y + 13}" font-size="12" fill="${pal.body}">${esc(lang)}</text>`);
            parts.push(`<rect x="${labelW}" y="${y}" width="${bw}" height="15" rx="3" fill="${color}"/>`);
            parts.push(`<text x="${labelW + bw + 8}" y="${y + 12}" font-size="11" fill="${pal.text}">${Math.round(share * 100)}%</text>`);
        });
    }
    parts.push(`<text x="${w - 12}" y="${h - 10}" font-size="10" fill="${pal.ground}" text-anchor="end">live from github api</text>`);
    parts.push("</svg>");
    return parts.join("");
}