// Mochi-aesthetic SVG renderers for YourTomo's interactive playground:
// 1. Care Bar (830 x 76) -> neko-care.svg / neko-care-light.svg
// 2. Visitor Stamp Shelf (830 x 184) -> neko-shelf.svg / neko-shelf-light.svg
// 3. Connect-4 vs. Neko (560 x 356) -> connect4.svg / connect4-light.svg

import {
    MOCHI_THEMES,
    CARD_W,
    BLUSH,
    BLUSH_DEEP,
    LAVENDER,
    LAVENDER_DEEP,
    PAPER,
    GREY,
    FRAME,
    LEAD,
    MATCHA,
    MATCHA_DEEP,
    GOLD,
    GOLD_DEEP,
    EYE,
    PINK,
    INDIGO,
    TEAL,
    getHankenFontCss,
    mochiPaperDefs,
    escXml,
    n,
    mix,
    shade,
    paintColor,
    textWidthEm,
    type MochiThemeName,
    type MochiTheme,
} from "./mochiTheme.ts";
import {
    getEffectiveCare,
    SHELF_VISIBLE_MAX,
    C4_ROWS,
    C4_COLS,
    type PlaygroundState,
    type StampProp,
} from "./interactions.ts";

function truncateLabel(text: string, maxChars: number): string {
    const chars = [...text];
    if (chars.length <= maxChars) return text;
    return chars.slice(0, maxChars - 1).join("") + "…";
}

function baseStyle(): string {
    return `${getHankenFontCss()}text{font-family:HG,ui-sans-serif,system-ui,sans-serif;letter-spacing:-.01em}`;
}

function cardSurface(t: MochiTheme, w: number, h: number, p: string, washes = ""): string {
    return [
        `<g clip-path="url(#${p}card)">`,
        `<rect width="${w}" height="${h}" fill="${t.bg}"/>`,
        `<rect width="${w}" height="${h}" filter="url(#${p}sheet)" opacity="${n(t.sheet)}"/>`,
        washes,
        `<rect width="${w}" height="${h}" fill="url(#${p}edge)"/>`,
        `</g>`,
        `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="13.5" fill="none" stroke="${t.border}"/>`,
    ].join("");
}

function cardGrain(w: number, h: number, p: string): string {
    return `<rect width="${w}" height="${h}" rx="14" filter="url(#${p}grain)" pointer-events="none"/>`;
}

// ============================================================================
// 1. Neko Care Bar (830 x 76)
// ============================================================================

function heartIcon(cx: number, cy: number, filled: boolean, t: MochiTheme): string {
    const d = `M0 3.2C0 -1.4 -7.2 -3.6 -7.2 1.8C-7.2 6.2 0 10.6 0 12.2C0 10.6 7.2 6.2 7.2 1.8C7.2 -3.6 0 -1.4 0 3.2Z`;
    if (filled) {
        return (
            `<g transform="translate(${n(cx)} ${n(cy)})">` +
            `<path d="${d}" fill="${BLUSH_DEEP}"/>` +
            `<circle cx="-2.8" cy="1.8" r="1.4" fill="${PAPER}" fill-opacity=".58"/>` +
            `</g>`
        );
    }
    return (
        `<g transform="translate(${n(cx)} ${n(cy)})">` +
        `<path d="${d}" fill="none" stroke="${t.muted}" stroke-opacity=".42" stroke-width="1.65" stroke-linejoin="round"/>` +
        `</g>`
    );
}

function miniCareIcon(kind: "pets" | "fish" | "matcha" | "yarn", x: number, y: number): string {
    if (kind === "pets") {
        // Tiny warm blush pawprint
        return (
            `<g transform="translate(${n(x)} ${n(y)})" fill="${BLUSH_DEEP}">` +
            `<ellipse cx="0" cy="2.2" rx="3.4" ry="2.4"/>` +
            `<circle cx="-3.2" cy="-1.6" r="1.25"/>` +
            `<circle cx="0" cy="-2.8" r="1.3"/>` +
            `<circle cx="3.2" cy="-1.6" r="1.25"/>` +
            `</g>`
        );
    }
    if (kind === "fish") {
        // Tiny golden taiyaki fish
        return (
            `<g transform="translate(${n(x)} ${n(y)})">` +
            `<ellipse cx="-1" cy="0" rx="4.5" ry="3" fill="${GOLD}"/>` +
            `<path d="M2.8 0L6.2 -2.6L5.6 0L6.2 2.6Z" fill="${GOLD_DEEP}"/>` +
            `<circle cx="-3" cy="-0.6" r=".85" fill="${EYE}"/>` +
            `</g>`
        );
    }
    if (kind === "matcha") {
        // Tiny steaming matcha cup
        return (
            `<g transform="translate(${n(x)} ${n(y)})">` +
            `<rect x="-4.5" y="-3.2" width="7.4" height="7.2" rx="2" fill="${PAPER}" stroke="${MATCHA_DEEP}" stroke-width=".9"/>` +
            `<rect x="-4" y="-0.6" width="6.4" height="2.4" fill="${MATCHA}"/>` +
            `<path d="M3 -1.6C5.4 -1.6 5.4 2.2 3 2.2" fill="none" stroke="${MATCHA_DEEP}" stroke-width="1.2" stroke-linecap="round"/>` +
            `</g>`
        );
    }
    // yarn
    return (
        `<g transform="translate(${n(x)} ${n(y)})">` +
        `<circle cx="0" cy="0" r="4.3" fill="${LAVENDER}"/>` +
        `<path d="M-3.2 -1.2Q0 -3 3.2 -0.8M-3.4 1.6Q0 -0.2 3 2.2" fill="none" stroke="${LAVENDER_DEEP}" stroke-width="1.15" stroke-linecap="round"/>` +
        `</g>`
    );
}

function miniHatGlyph(hat: string, x: number, y: number): string {
    if (hat === "crown") {
        return `<path d="M${n(x - 6)} ${n(y + 3)}L${n(x - 6.5)} ${n(y - 3.5)}L${n(x - 2)} ${n(y - 0.5)}L${n(x)} ${n(y - 4.5)}L${n(x + 2)} ${n(y - 0.5)}L${n(x + 6.5)} ${n(y - 3.5)}L${n(x + 6)} ${n(y + 3)}Z" fill="${GOLD}"/>`;
    }
    if (hat === "headphones") {
        return (
            `<path d="M${n(x - 5)} ${n(y + 1)}A5 5 0 0 1 ${n(x + 5)} ${n(y + 1)}" fill="none" stroke="${FRAME}" stroke-width="1.6" stroke-linecap="round"/>` +
            `<rect x="${n(x - 6.5)}" y="${n(y - 0.5)}" width="2.4" height="4.4" rx="1.1" fill="${BLUSH_DEEP}"/>` +
            `<rect x="${n(x + 4.1)}" y="${n(y - 0.5)}" width="2.4" height="4.4" rx="1.1" fill="${BLUSH_DEEP}"/>`
        );
    }
    if (hat === "party") {
        return (
            `<path d="M${n(x - 4.5)} ${n(y + 3.5)}L${n(x)} ${n(y - 5.5)}L${n(x + 4.5)} ${n(y + 3.5)}Z" fill="${BLUSH_DEEP}"/>` +
            `<circle cx="${n(x)}" cy="${n(y - 5.8)}" r="1.4" fill="${LAVENDER_DEEP}"/>`
        );
    }
    if (hat === "witch") {
        return (
            `<ellipse cx="${n(x)}" cy="${n(y + 3)}" rx="7" ry="1.6" fill="${FRAME}"/>` +
            `<path d="M${n(x - 4.2)} ${n(y + 2.8)}L${n(x + 0.5)} ${n(y - 5.5)}L${n(x + 4.2)} ${n(y + 2.8)}Z" fill="${FRAME}"/>` +
            `<rect x="${n(x - 3.4)}" y="${n(y + 0.6)}" width="6.8" height="1.5" fill="${LAVENDER}"/>`
        );
    }
    if (hat === "nightcap") {
        return (
            `<path d="M${n(x - 5)} ${n(y + 2.5)}Q${n(x - 2)} ${n(y - 5)} ${n(x + 5)} ${n(y - 2)}L${n(x + 4)} ${n(y + 2.5)}Z" fill="${LAVENDER}"/>` +
            `<rect x="${n(x - 5.4)}" y="${n(y + 1.5)}" width="10.2" height="2.2" rx="1.1" fill="${PAPER}"/>` +
            `<circle cx="${n(x + 5.6)}" cy="${n(y - 1.5)}" r="1.4" fill="${LAVENDER_DEEP}"/>`
        );
    }
    if (hat === "beanie") {
        return (
            `<path d="M${n(x - 5)} ${n(y + 2)}A5 4.8 0 0 1 ${n(x + 5)} ${n(y + 2)}Z" fill="${BLUSH_DEEP}"/>` +
            `<rect x="${n(x - 5.5)}" y="${n(y + 1)}" width="11" height="2.4" rx="1.1" fill="${PAPER}"/>` +
            `<circle cx="${n(x)}" cy="${n(y - 3.4)}" r="1.5" fill="${LAVENDER_DEEP}"/>`
        );
    }
    // none -> tiny cat ear silhouette
    return `<path d="M${n(x - 5)} ${n(y + 3)}L${n(x - 3.8)} ${n(y - 3.2)}L${n(x - 0.5)} ${n(y + 0.5)}L${n(x + 0.5)} ${n(y + 0.5)}L${n(x + 3.8)} ${n(y - 3.2)}L${n(x + 5)} ${n(y + 3)}Z" fill="${LAVENDER_DEEP}" fill-opacity=".85"/>`;
}

export function buildCareBarSvg(
    state: PlaygroundState,
    theme: MochiThemeName,
    now = new Date(),
): string {
    const w = CARD_W;
    const h = 76;
    const p = "cb-";
    const t = MOCHI_THEMES[theme];
    const care = getEffectiveCare(state.care, now);

    const washOp = theme === "dark" ? 0.08 : 0.16;
    const washes =
        `<ellipse cx="96" cy="38" rx="120" ry="44" fill="${paintColor(BLUSH)}" opacity="${n(washOp)}"/>` +
        `<ellipse cx="744" cy="38" rx="110" ry="44" fill="${paintColor(LAVENDER)}" opacity="${n(washOp)}"/>`;

    const hearts = Array.from({ length: 5 }, (_, i) =>
        heartIcon(32 + i * 24, 21, i < care.hearts, t),
    ).join("");

    const statItems: Array<{ kind: "pets" | "fish" | "matcha" | "yarn"; label: string; x: number }> = [
        { kind: "pets", label: `${care.pets} pets`, x: 204 },
        { kind: "fish", label: `${care.fish} taiyaki`, x: 296 },
        { kind: "matcha", label: `${care.matcha} matcha`, x: 406 },
        { kind: "yarn", label: `${care.yarn} yarn`, x: 520 },
    ];

    const statsSvg = statItems
        .map(
            (item) =>
                miniCareIcon(item.kind, item.x, 27) +
                `<text x="${item.x + 12}" y="31.5" font-size="13.5" font-weight="600" fill="${t.ink}" style="font-variant-numeric:tabular-nums">${escXml(item.label)}</text>`,
        )
        .join("");

    const propCue =
        care.activeProp === "matcha"
            ? " · sipping matcha"
            : care.activeProp === "yarn"
              ? " · chasing yarn"
              : care.activeProp === "petted"
                ? " · purring softly"
                : "";

    const byLine = care.lastCareBy
        ? `last cared for by <tspan font-weight="650" fill="${t.ink}">@${escXml(truncateLabel(care.lastCareBy, 22))}</tspan>${escXml(propCue)}`
        : `click a button below to pet, feed, or dress neko`;

    const hatLabel = care.activeHat === "none" ? "ears free!" : care.activeHat;
    const moodText = care.hearts >= 5 ? "cozy · 5/5" : `happy · ${care.hearts}/5`;
    const pillFill = theme === "dark" ? mix(LAVENDER_DEEP, t.surface, 0.72) : mix(LAVENDER, t.surface, 0.48);
    const pillW = 186;
    const pillX = w - 22 - pillW;

    const hatTextMarkup =
        care.activeHat === "none"
            ? `<text x="${pillX + 36}" y="42.5" font-size="13" font-weight="650" fill="${t.ink}">ears free!</text>`
            : `<text x="${pillX + 36}" y="42.5" font-size="12.5" fill="${t.muted}">wearing: <tspan font-weight="650" fill="${t.ink}">${escXml(hatLabel)}</tspan></text>`;

    const ariaLabel = `Neko care status: ${care.hearts} of 5 hearts, ${care.pets} pets, ${care.fish} taiyaki, ${care.matcha} matcha, ${care.yarn} yarn, ${care.activeHat === "none" ? "ears free" : `wearing ${hatLabel}`}.`;

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${escXml(ariaLabel)}">`,
        `<style>${baseStyle()}</style>`,
        `<defs>`,
        `<clipPath id="${p}card"><rect width="${w}" height="${h}" rx="14"/></clipPath>`,
        mochiPaperDefs(t, w, h, p),
        `</defs>`,
        cardSurface(t, w, h, p, washes),
        // Hearts gauge
        hearts,
        `<text x="25" y="55.5" font-size="11.5" fill="${t.muted}" style="font-variant-numeric:tabular-nums">${escXml(moodText)}</text>`,
        // Divider
        `<line x1="178" y1="18" x2="178" y2="58" stroke="${t.border}" stroke-width="1"/>`,
        // Counters + last cared by
        statsSvg,
        `<text x="198" y="55.5" font-size="11.5" fill="${t.muted}">${byLine}</text>`,
        // Soft wardrobe pill
        `<g filter="url(#${p}scrap)">`,
        `<rect x="${pillX}" y="19" width="${pillW}" height="38" rx="12" fill="${pillFill}"/>`,
        `</g>`,
        miniHatGlyph(care.activeHat, pillX + 20, 38),
        hatTextMarkup,
        cardGrain(w, h, p),
        `</svg>`,
    ].join("");
}

// ============================================================================
// 2. Visitor Stamp Shelf (830 x 184)
// ============================================================================

function stampSprite(prop: StampProp, theme: MochiThemeName): string {
    const shadowOp = theme === "dark" ? 0.38 : 0.16;
    const shadow = `<ellipse cx="0" cy="0" rx="16" ry="2.6" fill="#1c0d06" fill-opacity="${n(shadowOp)}"/>`;

    if (prop === "coffee") {
        // Steaming ceramic mug with blush band
        return (
            shadow +
            `<path d="M10 -20C18 -20 18 -8 10 -8" fill="none" stroke="${PAPER}" stroke-width="3.4" stroke-linecap="round"/>` +
            `<path d="M10 -20C18 -20 18 -8 10 -8" fill="none" stroke="${GREY}" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/>` +
            `<rect x="-12" y="-25" width="23" height="24" rx="5" fill="${PAPER}"/>` +
            `<rect x="-12" y="-17" width="23" height="7.5" fill="${BLUSH_DEEP}"/>` +
            `<ellipse cx="-0.5" cy="-24" rx="9.5" ry="2.6" fill="${FRAME}"/>` +
            `<ellipse cx="-0.5" cy="-24.3" rx="7.6" ry="1.8" fill="${LEAD}"/>` +
            `<path d="M-5 -30Q-7.5 -35 -4 -40M2 -31Q4.5 -36 1.5 -41" fill="none" stroke="${GREY}" stroke-width="1.8" stroke-linecap="round"/>`
        );
    }

    if (prop === "ramen") {
        // Cozy ramen bowl with noodles, narutomaki, egg, and chopsticks
        const bowl = paintColor(INDIGO);
        const bowlDark = shade(bowl, -0.18);
        return (
            shadow +
            `<rect x="-8" y="-3.5" width="16" height="3.5" rx="1.5" fill="${bowlDark}"/>` +
            `<path d="M-19 -20C-19 -6 -11 -2.5 0 -2.5C11 -2.5 19 -6 19 -20Z" fill="${bowl}"/>` +
            `<path d="M-17.5 -14.5Q0 -11.5 17.5 -14.5" fill="none" stroke="${PAPER}" stroke-opacity=".45" stroke-width="1.5"/>` +
            `<ellipse cx="0" cy="-20" rx="19" ry="5" fill="${PAPER}"/>` +
            `<ellipse cx="0" cy="-20" rx="16.8" ry="3.8" fill="${GOLD}"/>` +
            `<path d="M-11 -19.5Q-6 -22 -1 -19.5Q4 -17.5 9 -20" fill="none" stroke="${PAPER}" stroke-width="1.7" stroke-linecap="round"/>` +
            `<ellipse cx="-6.5" cy="-22.5" rx="4.6" ry="3.4" fill="${PAPER}"/>` +
            `<circle cx="-6.5" cy="-22.5" r="1.9" fill="${GOLD_DEEP}"/>` +
            `<circle cx="6.5" cy="-22" r="4.2" fill="${PAPER}"/>` +
            `<path d="M4.5 -22C4.5 -23.8 8.2 -23.8 8.2 -22C8.2 -20.6 5.6 -20.6 5.6 -22" fill="none" stroke="${BLUSH_DEEP}" stroke-width="1.4" stroke-linecap="round"/>` +
            `<circle cx="0.5" cy="-19.5" r="1.5" fill="${MATCHA_DEEP}"/>` +
            `<circle cx="-11.5" cy="-19.8" r="1.3" fill="${MATCHA}"/>` +
            `<path d="M-15 -27L19 -35M-14 -24.5L20 -30" stroke="${GOLD_DEEP}" stroke-width="2" stroke-linecap="round"/>`
        );
    }

    if (prop === "monstera") {
        // Terracotta pot with lush gouache monstera leaves
        const pot = paintColor("#d98b73");
        const potRim = shade(pot, 0.14);
        const leaf1 = paintColor(MATCHA);
        const leaf2 = paintColor(MATCHA_DEEP);
        const leaf3 = paintColor(TEAL);
        return (
            shadow +
            `<path d="M-9.5 -14L-7.2 -1L7.2 -1L9.5 -14Z" fill="${pot}"/>` +
            `<rect x="-11.2" y="-17" width="22.4" height="4.2" rx="1.8" fill="${potRim}"/>` +
            `<path d="M0 -17C-1 -23 -8 -25 -12 -29M0 -17C1 -25 2 -32 1 -36M0 -17C3 -23 9 -24 12 -28" fill="none" stroke="${leaf2}" stroke-width="1.8" stroke-linecap="round"/>` +
            `<path d="M-10 -24C-18 -26 -19 -36 -11 -37C-5 -37 -3 -30 -7 -25Z" fill="${leaf1}"/>` +
            `<path d="M-13 -31L-9.5 -30" stroke="${PAPER}" stroke-opacity=".42" stroke-width="1" stroke-linecap="round"/>` +
            `<path d="M10 -23C18 -25 19 -35 11 -36C5 -36 3 -29 7 -24Z" fill="${leaf3}"/>` +
            `<path d="M0 -24C-8 -27 -8 -39 0 -41C8 -39 8 -27 0 -24Z" fill="${leaf2}"/>` +
            `<path d="M0 -39L0 -26" fill="none" stroke="${PAPER}" stroke-opacity=".35" stroke-width="1.1" stroke-linecap="round"/>` +
            `<circle cx="-3.2" cy="-33" r="1.2" fill="${leaf1}" fill-opacity=".6"/>` +
            `<circle cx="3.2" cy="-31" r="1.2" fill="${leaf1}" fill-opacity=".6"/>`
        );
    }

    if (prop === "handheld") {
        // Pastel lavender retro handheld with mini cat on sage screen
        return (
            shadow +
            `<rect x="-13" y="-36" width="26" height="35" rx="5.5" fill="${LAVENDER}"/>` +
            `<rect x="-10" y="-33" width="20" height="15" rx="2.8" fill="${FRAME}"/>` +
            `<rect x="-8.2" y="-31.2" width="16.4" height="11.4" rx="1.8" fill="${MATCHA}"/>` +
            // Tiny cat silhouette inside LCD
            `<path d="M-3.5 -22.5L-3.5 -27L-1.8 -25.2L1.8 -25.2L3.5 -27L3.5 -22.5Z" fill="${MATCHA_DEEP}"/>` +
            `<circle cx="-1.3" cy="-24.3" r=".7" fill="${EYE}"/>` +
            `<circle cx="1.3" cy="-24.3" r=".7" fill="${EYE}"/>` +
            // D-pad & blush A/B buttons
            `<rect x="-8.8" y="-12.2" width="6.4" height="2.2" rx=".8" fill="${LEAD}"/>` +
            `<rect x="-6.7" y="-14.3" width="2.2" height="6.4" rx=".8" fill="${LEAD}"/>` +
            `<circle cx="7.4" cy="-12.5" r="2.2" fill="${BLUSH_DEEP}"/>` +
            `<circle cx="3.4" cy="-9.5" r="2.2" fill="${BLUSH_DEEP}"/>` +
            `<rect x="-3" y="-5" width="6" height="1.5" rx=".75" fill="${LAVENDER_DEEP}"/>`
        );
    }

    if (prop === "vinyl") {
        // Pastel blush sleeve with charcoal vinyl disc peeking out
        return (
            shadow +
            `<circle cx="6.5" cy="-18.5" r="14.5" fill="${LEAD}"/>` +
            `<circle cx="6.5" cy="-18.5" r="11" fill="none" stroke="${GREY}" stroke-opacity=".22" stroke-width="1"/>` +
            `<circle cx="6.5" cy="-18.5" r="8" fill="none" stroke="${GREY}" stroke-opacity=".22" stroke-width="1"/>` +
            `<circle cx="6.5" cy="-18.5" r="5" fill="${GOLD}"/>` +
            `<circle cx="6.5" cy="-18.5" r="1.4" fill="${EYE}"/>` +
            `<rect x="-18" y="-33" width="27" height="31" rx="2.6" fill="${BLUSH}"/>` +
            `<rect x="-14" y="-28" width="19" height="12" rx="1.8" fill="${PAPER}"/>` +
            `<circle cx="-4.5" cy="-22" r="3.6" fill="${LAVENDER_DEEP}"/>` +
            `<rect x="-14" y="-12" width="13" height="2.2" rx="1" fill="${BLUSH_DEEP}"/>` +
            `<rect x="-14" y="-8.2" width="8.5" height="1.8" rx=".9" fill="${PAPER}" fill-opacity=".75"/>`
        );
    }

    if (prop === "star") {
        // Puffy Japanese origami lucky star
        return (
            shadow +
            `<path d="M0 -37L4.8 -25.8L16.8 -24.4L7.8 -16.2L10.3 -4.2L0 -10.4L-10.3 -4.2L-7.8 -16.2L-16.8 -24.4L-4.8 -25.8Z" fill="${GOLD}" stroke="${GOLD_DEEP}" stroke-width="1.3" stroke-linejoin="round"/>` +
            `<path d="M0 -37L0 -19L16.8 -24.4M0 -19L10.3 -4.2M0 -19L-10.3 -4.2M0 -19L-16.8 -24.4" fill="none" stroke="${GOLD_DEEP}" stroke-opacity=".42" stroke-width="1.1"/>` +
            `<circle cx="-3.5" cy="-23.5" r="2.2" fill="${PAPER}" fill-opacity=".6"/>` +
            `<circle cx="14" cy="-35" r="2" fill="${BLUSH}"/>` +
            `<circle cx="-15" cy="-32" r="1.5" fill="${LAVENDER}"/>`
        );
    }

    if (prop === "duck") {
        // Plump golden rubber duck
        const bill = paintColor("#eb8c6d");
        return (
            shadow +
            `<path d="M-15 -10C-15 -2 -8 -1 1 -1C11 -1 16 -4 16 -12C16 -16 12 -18 8 -17C5 -16 3 -19 -2 -19C-9 -19 -15 -16 -15 -10Z" fill="${GOLD}"/>` +
            `<circle cx="-4.5" cy="-25" r="8.8" fill="${GOLD}"/>` +
            `<path d="M-12.5 -24.5C-17.8 -24.5 -18.5 -21.2 -13 -20.5Z" fill="${bill}"/>` +
            `<path d="M-1 -13C4 -15 9 -13 10 -9C7 -6 1 -6 -2 -9Z" fill="${GOLD_DEEP}"/>` +
            `<circle cx="-7.2" cy="-26.2" r="1.7" fill="${EYE}"/>` +
            `<circle cx="-6.7" cy="-26.8" r=".6" fill="${PAPER}"/>` +
            `<path d="M-4 -33.5Q-1.5 -36.5 0 -33" fill="none" stroke="${GOLD_DEEP}" stroke-width="1.8" stroke-linecap="round"/>`
        );
    }

    // paperclip: brass paperclip holding a mini cream memo scrap
    return (
        shadow +
        `<g transform="rotate(-5 0 -18)">` +
        `<rect x="-13" y="-31" width="26" height="29" rx="2.5" fill="${PAPER}" stroke="${GREY}" stroke-width="1"/>` +
        `<line x1="-8.5" y1="-20" x2="8.5" y2="-20" stroke="${GREY}" stroke-width="1.5" stroke-linecap="round"/>` +
        `<line x1="-8.5" y1="-14.5" x2="6" y2="-14.5" stroke="${GREY}" stroke-width="1.5" stroke-linecap="round"/>` +
        `<line x1="-8.5" y1="-9" x2="3" y2="-9" stroke="${BLUSH_DEEP}" stroke-opacity=".7" stroke-width="1.5" stroke-linecap="round"/>` +
        `<path d="M4 -26L4 -35.5A4.2 4.2 0 0 1 12.4 -35.5L12.4 -21.5A2.7 2.7 0 0 1 7 -21.5L7 -33.5" fill="none" stroke="${GOLD_DEEP}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M4.6 -26L4.6 -35.5A3.6 3.6 0 0 1 11.8 -35.5" fill="none" stroke="${GOLD}" stroke-width="1" stroke-linecap="round"/>` +
        `</g>`
    );
}

// Tiny sleeping/peeking smooth Mochi-Neko resting peacefully on an empty shelf end
function shelfMiniNeko(theme: MochiThemeName, t: MochiTheme): string {
    const shadowOp = theme === "dark" ? 0.42 : 0.16;
    const fur = paintColor(LAVENDER);
    const furTail = shade(fur, -0.1);
    const furLight = shade(fur, 0.14);
    const whiskerCol = theme === "dark" ? t.rim : EYE;
    const whiskerOp = theme === "dark" ? ".46" : ".34";

    return (
        // Warm contact shadow on wooden plank
        `<ellipse cx="0" cy="0" rx="19" ry="2.8" fill="#1c0d06" fill-opacity="${n(shadowOp)}"/>` +
        // Curled resting tail tucked around the right flank
        `<path d="M12 -4C21 -4 23 -12 17 -14.5" fill="none" stroke="${furTail}" stroke-width="4.5" stroke-linecap="round"/>` +
        `<circle cx="17" cy="-14.5" r="2" fill="${furLight}"/>` +
        // Smooth loafing cat body + rounded cat ears
        `<path d="M-15.5 -2.5C-16.5 -10.5 -14 -18 -11 -21.5L-11.8 -28.5C-11.8 -29.8 -9.5 -30.2 -8.2 -28.6L-4.2 -23.4C-1.5 -24.2 1.5 -24.2 4.2 -23.4L8.2 -28.6C9.5 -30.2 11.8 -29.8 11.8 -28.5L11 -21.5C14 -18 16.5 -10.5 15.5 -2.5C15 -0.6 10 0 0 0C-10 0 -15 -0.6 -15.5 -2.5Z" fill="${fur}"/>` +
        // Soft blush inner ears
        `<path d="M-10.2 -26.4L-9.6 -22.2L-6.2 -23.2Z" fill="${BLUSH}" fill-opacity=".82"/>` +
        `<path d="M10.2 -26.4L9.6 -22.2L6.2 -23.2Z" fill="${BLUSH}" fill-opacity=".82"/>` +
        // Tucked little loaf paws
        `<ellipse cx="-6" cy="-1.2" rx="3.4" ry="1.8" fill="${furLight}"/>` +
        `<ellipse cx="6" cy="-1.2" rx="3.4" ry="1.8" fill="${furLight}"/>` +
        // Cheek blush
        `<ellipse cx="-9" cy="-11.5" rx="2.8" ry="1.5" fill="${BLUSH}" fill-opacity=".62"/>` +
        `<ellipse cx="9" cy="-11.5" rx="2.8" ry="1.5" fill="${BLUSH}" fill-opacity=".62"/>` +
        // Peaceful closed crescent eyes + plush pink nose + tiny :3 mouth
        `<path d="M-7.8 -14.8Q-5.4 -12.6 -3 -14.8" fill="none" stroke="${EYE}" stroke-width="1.55" stroke-linecap="round"/>` +
        `<path d="M3 -14.8Q5.4 -12.6 7.8 -14.8" fill="none" stroke="${EYE}" stroke-width="1.55" stroke-linecap="round"/>` +
        `<path d="M-1.5 -12Q0 -12.8 1.5 -12Q0.7 -10.4 0 -10.4Q-0.7 -10.4 -1.5 -12Z" fill="${BLUSH_DEEP}"/>` +
        `<path d="M-2.2 -9.4Q0 -8 2.2 -9.4" fill="none" stroke="${EYE}" stroke-opacity=".7" stroke-width="1.25" stroke-linecap="round"/>` +
        // Whiskers
        `<path d="M-12 -12.5L-17 -13.2M-11.8 -10.2L-16.5 -9.5M12 -12.5L17 -13.2M11.8 -10.2L16.5 -9.5" fill="none" stroke="${whiskerCol}" stroke-opacity="${whiskerOp}" stroke-width="1.15" stroke-linecap="round"/>` +
        // Tiny drifting sleepy z's
        `<text x="14.5" y="-26.5" font-size="8.5" font-weight="650" fill="${t.muted}" fill-opacity=".75">z</text>` +
        `<text x="20" y="-33" font-size="6.8" font-weight="650" fill="${t.muted}" fill-opacity=".5">z</text>`
    );
}

export function buildStampShelfSvg(state: PlaygroundState, theme: MochiThemeName): string {
    const w = CARD_W;
    const singleTier = state.stamps.length <= 5;
    const h = singleTier ? 126 : 184;
    const slotCount = singleTier ? 6 : SHELF_VISIBLE_MAX;
    const p = "sh-";
    const t = MOCHI_THEMES[theme];
    const visible = state.stamps.slice(0, slotCount);

    const plankFill = theme === "dark" ? "#2e2a28" : "#dfd4c3";
    const plankTop = theme === "dark" ? "#3b3532" : "#ece4d6";
    const plankShadowOp = theme === "dark" ? 0.42 : 0.14;

    const shelfPlank = (y: number) =>
        `<rect x="24" y="${y + 6}" width="${w - 48}" height="5" rx="2.5" fill="#1c0d06" fill-opacity="${n(plankShadowOp)}"/>` +
        `<rect x="24" y="${y}" width="${w - 48}" height="7" rx="3.5" fill="${plankFill}"/>` +
        `<rect x="26" y="${y + 0.8}" width="${w - 52}" height="2" rx="1" fill="${plankTop}" fill-opacity=".65"/>`;

    const colCenters = [89, 219, 349, 479, 609, 739];
    const plankYs = singleTier ? [92] : [81, 157];
    const rowBaseY = singleTier ? [93] : [82, 158];
    const labelY = singleTier ? [113] : [101, 176];

    const hasEmptyRightmost = visible.length < slotCount;
    const slots: string[] = [];

    for (let idx = 0; idx < slotCount; idx++) {
        const row = idx < 6 ? 0 : 1;
        const col = idx % 6;
        const cx = colCenters[col];
        const by = rowBaseY[row];
        const ly = labelY[row];
        const stamp = visible[idx];

        if (stamp) {
            const handle = `@${truncateLabel(stamp.user, 13)}`;
            slots.push(
                `<g transform="translate(${cx} ${by})">${stampSprite(stamp.prop, theme)}</g>` +
                    `<text x="${cx}" y="${ly}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${t.ink}" fill-opacity=".82">${escXml(handle)}</text>`,
            );
        } else if (hasEmptyRightmost && idx === slotCount - 1) {
            slots.push(
                `<g transform="translate(${cx} ${by})">${shelfMiniNeko(theme, t)}</g>` +
                    `<text x="${cx}" y="${ly}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${t.muted}" fill-opacity=".85">leave a trinket!</text>`,
            );
        } else {
            // Soft, airy placeholder cue instead of heavy dashed wireframe boxes
            slots.push(
                `<circle cx="${cx}" cy="${by - 15}" r="2.2" fill="${t.muted}" fill-opacity=".28"/>` +
                    `<rect x="${cx - 14}" y="${by - 2.2}" width="28" height="2" rx="1" fill="${t.border}" fill-opacity=".8"/>`,
            );
        }
    }

    const total = state.stamps.length;
    const countLabel = singleTier
        ? `${total} souvenir${total === 1 ? "" : "s"} · expands as visitors arrive`
        : `${total} souvenir${total === 1 ? "" : "s"} · newest ${SHELF_VISIBLE_MAX} on shelf`;
    const ariaLabel = `Neko's visitor souvenir shelf displaying ${visible.length} of ${total} visitor stamps.`;

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${escXml(ariaLabel)}">`,
        `<style>${baseStyle()}</style>`,
        `<defs>`,
        `<clipPath id="${p}card"><rect width="${w}" height="${h}" rx="14"/></clipPath>`,
        mochiPaperDefs(t, w, h, p),
        `</defs>`,
        cardSurface(t, w, h, p),
        // Header
        `<text x="26" y="23" font-size="12.5" font-weight="650" fill="${t.ink}">neko's visitor shelf</text>`,
        `<text x="${w - 26}" y="23" text-anchor="end" font-size="11" fill="${t.muted}" style="font-variant-numeric:tabular-nums">${escXml(countLabel)}</text>`,
        // Studio shelf plank(s)
        plankYs.map(shelfPlank).join(""),
        // Stamp slots
        slots.join(""),
        cardGrain(w, h, p),
        `</svg>`,
    ].join("");
}

// ============================================================================
// 3. Connect-4 vs. Neko (560 x 356)
// ============================================================================

export function buildConnect4Svg(state: PlaygroundState, theme: MochiThemeName): string {
    const w = 560;
    const h = 356;
    const p = "c4-";
    const t = MOCHI_THEMES[theme];
    const g = state.connect4;

    const boardX = 84;
    const boardY = 66;
    const boardW = 392;
    const boardH = 248;
    const col0X = 124;
    const row0Y = 95;
    const dx = 52;
    const dy = 38;
    const slotR = 15.2;

    const frameFill =
        theme === "dark" ? mix(LAVENDER_DEEP, "#282438", 0.56) : mix(LAVENDER_DEEP, FRAME, 0.44);
    const frameRim = shade(frameFill, theme === "dark" ? 0.14 : 0.12);
    const footFill = shade(frameFill, -0.18);

    const winSet = new Set(g.winnerCells.map(([r, c]) => `${r},${c}`));

    // Column numbers 1..7 along top
    const colHeaders = Array.from({ length: C4_COLS }, (_, c) => {
        const cx = col0X + c * dx;
        const isLast = g.lastMove?.col === c || g.nekoLastMove?.col === c;
        const colColor = isLast ? t.ink : t.muted;
        const weight = isLast ? "700" : "600";
        return `<text x="${cx}" y="57" text-anchor="middle" font-size="11.5" font-weight="${weight}" fill="${colColor}" style="font-variant-numeric:tabular-nums">${c + 1}</text>`;
    }).join("");

    // Render 42 slots + coins
    const cells: string[] = [];
    for (let r = 0; r < C4_ROWS; r++) {
        for (let c = 0; c < C4_COLS; c++) {
            const cx = col0X + c * dx;
            const cy = row0Y + r * dy;
            const val = g.board[r]?.[c] ?? 0;
            const isWin = winSet.has(`${r},${c}`);
            const isHumanLast = g.lastMove?.row === r && g.lastMove?.col === c;
            const isNekoLast = g.nekoLastMove?.row === r && g.nekoLastMove?.col === c;

            // Cutout hole base
            cells.push(
                `<circle cx="${cx}" cy="${cy}" r="${n(slotR)}" fill="${t.bg}"/>` +
                    `<path d="M${n(cx - slotR + 1.5)} ${n(cy - 1)}A${n(slotR - 1.5)} ${n(slotR - 1.5)} 0 0 1 ${n(cx + slotR - 1.5)} ${n(cy - 1)}" fill="none" stroke="#1c0d06" stroke-opacity="${theme === "dark" ? ".35" : ".14"}" stroke-width="2"/>`,
            );

            if (val === 1) {
                // Team Humans gold coin
                cells.push(
                    `<circle cx="${cx}" cy="${cy}" r="${n(slotR - 0.8)}" fill="${GOLD}"/>` +
                        `<circle cx="${cx}" cy="${cy}" r="${n(slotR - 4.4)}" fill="none" stroke="${GOLD_DEEP}" stroke-width="1.9"/>` +
                        `<path d="M${n(cx - 7)} ${n(cy - 6)}A9 9 0 0 1 ${n(cx + 4)} ${n(cy - 8.5)}" fill="none" stroke="${PAPER}" stroke-opacity=".65" stroke-width="1.8" stroke-linecap="round"/>`,
                );
            } else if (val === 2) {
                // Neko blush/pink coin with subtle embossed kitty silhouette
                const coinFill = mix(BLUSH_DEEP, PINK, 0.22);
                const coinRing = shade(coinFill, -0.14);
                cells.push(
                    `<circle cx="${cx}" cy="${cy}" r="${n(slotR - 0.8)}" fill="${coinFill}"/>` +
                        `<circle cx="${cx}" cy="${cy}" r="${n(slotR - 4.4)}" fill="none" stroke="${coinRing}" stroke-width="1.6"/>` +
                        // Subtle cat-ear emblem inside Neko's coin
                        `<path d="M${n(cx - 4.5)} ${n(cy + 3.2)}L${n(cx - 4.5)} ${n(cy - 3.6)}L${n(cx - 1.6)} ${n(cy - 1.2)}L${n(cx + 1.6)} ${n(cy - 1.2)}L${n(cx + 4.5)} ${n(cy - 3.6)}L${n(cx + 4.5)} ${n(cy + 3.2)}Q${n(cx)} ${n(cy + 5.2)} ${n(cx - 4.5)} ${n(cy + 3.2)}Z" fill="${PAPER}" fill-opacity=".55"/>`,
                );
            }

            if (isWin) {
                const ringCol = val === 1 ? "#fff4c2" : "#ffe6f0";
                cells.push(
                    `<circle cx="${cx}" cy="${cy}" r="${n(slotR + 2.2)}" fill="none" stroke="${ringCol}" stroke-width="2.8" stroke-opacity=".95"/>` +
                        `<circle cx="${cx}" cy="${cy}" r="${n(slotR + 4.5)}" fill="none" stroke="${val === 1 ? GOLD : PINK}" stroke-width="1.4" stroke-opacity=".65"/>`,
                );
            } else if (isHumanLast || isNekoLast) {
                cells.push(
                    `<circle cx="${cx}" cy="${cy}" r="${n(slotR + 1.4)}" fill="none" stroke="${PAPER}" stroke-opacity=".75" stroke-width="1.5" stroke-dasharray="3 2.5"/>`,
                );
            }
        }
    }

    // Footer status copy
    let footerLeft = "Fresh board — pick a column [1]–[7] to drop the first piece!";
    if (g.status === "human_won") {
        footerLeft = "Team Humans win! Drop any column for a rematch.";
    } else if (g.status === "neko_won") {
        footerLeft = "Neko wins this round! Drop any column for a rematch.";
    } else if (g.status === "draw") {
        footerLeft = "Draw game! Drop any column for a fresh board.";
    } else if (g.lastMove) {
        const by = truncateLabel(g.lastMove.by, 16);
        const nekoPart = g.nekoLastMove ? ` · neko played col ${g.nekoLastMove.col + 1}` : "";
        footerLeft = `Last drop: col ${g.lastMove.col + 1} by @${by}${nekoPart}`;
    }

    const drawsPart = g.score.draws > 0 ? ` · ${g.score.draws} draws` : "";
    const nekoText = `Neko ${g.score.neko}${drawsPart}`;
    const humansText = `Humans ${g.score.humans}`;
    const scoreFontSize = 12.5;
    const nekoW = textWidthEm(nekoText) * scoreFontSize;
    const humansW = textWidthEm(humansText) * scoreFontSize;
    const rightEdge = w - 24;
    const nekoTextX = rightEdge - nekoW;
    const nekoDotX = nekoTextX - 10;
    const humansTextX = nekoDotX - 20 - humansW;
    const humansDotX = humansTextX - 10;

    const ariaLabel = `Connect-4 versus Neko. Score: Humans ${g.score.humans}, Neko ${g.score.neko}. ${footerLeft}`;

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${escXml(ariaLabel)}">`,
        `<style>${baseStyle()}</style>`,
        `<defs>`,
        `<clipPath id="${p}card"><rect width="${w}" height="${h}" rx="14"/></clipPath>`,
        mochiPaperDefs(t, w, h, p),
        `</defs>`,
        cardSurface(t, w, h, p),
        // Header title & live scoreboard (right-aligned so scores never clip)
        `<text x="24" y="31" font-size="15" font-weight="650" fill="${t.ink}">connect-4 vs. neko</text>`,
        `<circle cx="${n(humansDotX)}" cy="26.5" r="5" fill="${GOLD}" stroke="${GOLD_DEEP}" stroke-width="1"/>`,
        `<text x="${n(humansTextX)}" y="31" font-size="${scoreFontSize}" font-weight="600" fill="${t.ink}" style="font-variant-numeric:tabular-nums">${escXml(humansText)}</text>`,
        `<circle cx="${n(nekoDotX)}" cy="26.5" r="5" fill="${BLUSH_DEEP}" stroke="${shade(BLUSH_DEEP, -0.14)}" stroke-width="1"/>`,
        `<text x="${n(nekoTextX)}" y="31" font-size="${scoreFontSize}" font-weight="600" fill="${t.ink}" style="font-variant-numeric:tabular-nums">${escXml(nekoText)}</text>`,
        // Column numbers
        colHeaders,
        // Tabletop stand shadow + feet
        `<ellipse cx="${w / 2}" cy="317" rx="206" ry="6" fill="#1c0d06" fill-opacity="${theme === "dark" ? ".42" : ".14"}"/>`,
        `<path d="M74 316L84 282L96 282L92 316Z" fill="${footFill}"/>`,
        `<path d="M486 316L476 282L464 282L468 316Z" fill="${footFill}"/>`,
        // Connect-4 frame
        `<g filter="url(#${p}scrap)">`,
        `<rect x="${boardX}" y="${boardY}" width="${boardW}" height="${boardH}" rx="16" fill="${frameFill}"/>`,
        `</g>`,
        `<rect x="${boardX + 1.5}" y="${boardY + 1.5}" width="${boardW - 3}" height="${boardH - 3}" rx="14.5" fill="none" stroke="${frameRim}" stroke-width="1.5" stroke-opacity=".55"/>`,
        // Slots & coins
        cells.join(""),
        // Footer
        `<text x="24" y="340" font-size="11.5" fill="${t.muted}">${escXml(footerLeft)}</text>`,
        `<text x="${w - 24}" y="340" text-anchor="end" font-size="11" fill="${t.muted}" style="font-variant-numeric:tabular-nums">${g.movesCount} moves</text>`,
        cardGrain(w, h, p),
        `</svg>`,
    ].join("");
}
