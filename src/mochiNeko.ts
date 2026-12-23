// Smooth vector Neko cat rig & wardrobe in Mochi's painterly cut-paper style.
// Preserves 100% of Mochi's softness, proportions, and 8-tone editorial palette
// while sculpting Shubham's cat (rounded ears, inner blush, whiskers, nose/mouth,
// loaf paws, wagging tail, and Neko-native cozy props/hats).

import {
    CX, CY, K, R, U, GROUND, EYE,
    BLUSH, BLUSH_DEEP, LAVENDER, LAVENDER_DEEP, PAPER, GREY, FRAME, LEAD,
    MATCHA, MATCHA_DEEP, GOLD, GOLD_DEEP,
    n, mix, shade,
    type MochiMood, type MoodVisualSpec,
} from "./mochiTheme.ts";

export type NekoHeadItem = "beanie" | "nightcap" | "party" | "witch" | "crown" | "headphones";
export type NekoItem = NekoHeadItem | "pencil" | "glasses" | "scarf" | "matcha" | "yarn" | "petted";

const WORN = (inner: string) => `<g transform="translate(${n(CX)} ${n(CY)}) scale(1 -1)">${inner}</g>`;

// Smooth continuous closed polar path: Mochi superellipse (p=2.25) + two soft rounded cat ears.
// Ears peak around -126° (upper-left) and -54° (upper-right), leaving the top crown smooth for hats.
function earBump(theta: number, includeRightEar = true): number {
    const ears = includeRightEar
        ? [(-126 * Math.PI) / 180, (-54 * Math.PI) / 180]
        : [(-126 * Math.PI) / 180];
    let boost = 0;
    for (const center of ears) {
        let d = Math.abs(theta - center);
        if (d > Math.PI) d = 2 * Math.PI - d;
        const w = 0.29;
        if (d < w) {
            // Soft rounded triangular ear profile: steeper base, cushioned tip
            const u = d / w;
            const tri = Math.pow(1 - Math.pow(u, 1.55), 1.85);
            boost += 21.5 * tri;
        }
    }
    return boost;
}

export function nekoBodyPath(cx = CX, cy = CY, includeRightEar = true): string {
    const steps = 128;
    const pts: string[] = [];
    for (let i = 0; i < steps; i++) {
        const t = (i / steps) * 2 * Math.PI - Math.PI; // -pi..pi
        const baseR = Math.pow(Math.pow(Math.abs(Math.cos(t)), 2.25) + Math.pow(Math.abs(Math.sin(t)), 2.25), -1 / 2.25) * R;
        const r = baseR + earBump(t, includeRightEar);
        pts.push(`${n(cx + Math.cos(t) * r)} ${n(cy + Math.sin(t) * r)}`);
    }
    return `M${pts.join("L")}Z`;
}

// Smooth inner ear blush triangle tucked inside one cat ear (side: -1 left, 1 right)
export function nekoInnerEar(skin: string, side: -1 | 1): string {
    const fill = mix(skin, BLUSH, 0.68);
    const tipX = CX + side * 38.5;
    const tipY = CY - 55.5;
    const outerX = CX + side * 43;
    const outerY = CY - 39.5;
    const innerX = CX + side * 24.5;
    const innerY = CY - 45.5;
    const ctrlOutX = CX + side * 44;
    const ctrlOutY = CY - 50;
    const ctrlInX = CX + side * 30;
    const ctrlInY = CY - 54.5;
    return `<g filter="url(#blushBlur)"><path d="M${n(tipX)} ${n(tipY)}Q${n(ctrlOutX)} ${n(ctrlOutY)} ${n(outerX)} ${n(outerY)}Q${n(CX + side * 34)} ${n(CY - 38)} ${n(innerX)} ${n(innerY)}Q${n(ctrlInX)} ${n(ctrlInY)} ${n(tipX)} ${n(tipY)}Z" fill="${fill}" fill-opacity=".72"/></g>`;
}

// Smooth inner ear blush triangles tucked inside the left & right cat ears
export function nekoInnerEars(skin: string): string {
    return nekoInnerEar(skin, -1) + nekoInnerEar(skin, 1);
}

// Independent right cat ear for gentle ear-twitch animation (seamlessly shares userSpaceOnUse #skin)
export function nekoTwitchEar(skin: string): string {
    // Matches the exact -54° earBump outer curve, anchored smoothly 8px inside the head crown
    const d =
        `M${n(CX + 16)} ${n(CY - 44)}` +
        `C${n(CX + 26)} ${n(CY - 55)} ${n(CX + 35)} ${n(CY - 65)} ${n(CX + 42)} ${n(CY - 60.5)}` +
        `C${n(CX + 49)} ${n(CY - 56)} ${n(CX + 51)} ${n(CY - 40)} ${n(CX + 47)} ${n(CY - 27)}` +
        `Q${n(CX + 32)} ${n(CY - 31)} ${n(CX + 16)} ${n(CY - 44)}Z`;
    const highlight =
        `<path d="M${n(CX + 34)} ${n(CY - 59)}Q${n(CX + 44)} ${n(CY - 58)} ${n(CX + 46.5)} ${n(CY - 41)}" fill="none" stroke="#fff3d6" stroke-opacity=".35" stroke-width="2.4" stroke-linecap="round"/>`;
    return (
        `<g class="ear-twitch" style="transform-origin:${n(CX + 31)}px ${n(CY - 38)}px">` +
        `<path d="${d}" fill="url(#skin)"/>` +
        highlight +
        nekoInnerEar(skin, 1) +
        `</g>`
    );
}

// Tiny subtle forehead fluff tuft shown when bareheaded (no head hat)
export function nekoForeheadTuft(skin: string): string {
    const col = mix(shade(skin, 0.28), "#fff8ee", 0.3);
    const y0 = CY - R + 2;
    return (
        `<g fill="none" stroke="${col}" stroke-opacity=".75" stroke-width="2.2" stroke-linecap="round">` +
        `<path d="M${n(CX - 3.5)} ${n(y0 + 2)}Q${n(CX - 1)} ${n(y0 - 5.5)} ${n(CX + 3)} ${n(y0 - 3.5)}"/>` +
        `<path d="M${n(CX + 1.5)} ${n(y0 + 3)}Q${n(CX + 4.5)} ${n(y0 - 3)} ${n(CX + 7.5)} ${n(y0 - 0.5)}"/>` +
        `</g>`
    );
}

// Animated curved cat tail drawn BEHIND the body
export function nekoTail(skin: string, mood: MochiMood): string {
    const baseCol = mix(shade(skin, -0.06), "#4a3a6e", 0.14);
    const tipCol = shade(skin, 0.22);
    if (mood === "napping") {
        // Snugly curled tail resting along the lower-right base
        const d = `M${n(CX + 34)} ${n(CY + 38)}C${n(CX + 66)} ${n(CY + 44)} ${n(CX + 72)} ${n(CY + 24)} ${n(CX + 56)} ${n(CY + 22)}`;
        return `<g class="tail-nap"><path d="${d}" fill="none" stroke="${baseCol}" stroke-width="13" stroke-linecap="round"/><circle cx="${n(CX + 56)}" cy="${n(CY + 22)}" r="4.5" fill="${tipCol}"/></g>`;
    }
    const d = `M${n(CX + 36)} ${n(CY + 34)}C${n(CX + 62)} ${n(CY + 34)} ${n(CX + 78)} ${n(CY + 14)} ${n(CX + 68)} ${n(CY - 6)}C${n(CX + 64)} ${n(CY - 14)} ${n(CX + 72)} ${n(CY - 22)} ${n(CX + 78)} ${n(CY - 18)}`;
    return (
        `<g class="tail" style="transform-origin:${n(CX + 36)}px ${n(CY + 34)}px">` +
        `<path d="${d}" fill="none" stroke="${baseCol}" stroke-width="13.5" stroke-linecap="round"/>` +
        `<circle cx="${n(CX + 77)}" cy="${n(CY - 18)}" r="5" fill="${tipCol}" fill-opacity=".85"/></g>`
    );
}

// Cozy seated loaf paws tucked at the bottom front edge
export function nekoPaws(skin: string): string {
    const pawFill = shade(skin, 0.16);
    const pawShade = mix(shade(skin, -0.14), "#4a3a6e", 0.2);
    const paw = (side: -1 | 1) => {
        const px = CX + side * 20;
        const py = CY + 45.5;
        return (
            `<ellipse cx="${n(px)}" cy="${n(py + 1.5)}" rx="10" ry="5.2" fill="${pawShade}" fill-opacity=".45"/>` +
            `<ellipse cx="${n(px)}" cy="${n(py)}" rx="9.2" ry="4.8" fill="${pawFill}"/>`
        );
    };
    return `<g>${paw(-1)}${paw(1)}</g>`;
}

// Expressive cat face: Mochi's exact pill eyes (with +1.3px right-eye charm),
// soft catchlights, cheek blush, whiskers, tiny nose, and mood-reactive cat mouth.
export function nekoFace(
    mood: MochiMood,
    m: MoodVisualSpec,
    glasses: boolean,
    petted: boolean,
    whiskerColor = EYE,
    whiskerOpacity = 0.38,
): { clips: string; markup: string } {
    const open = m.open ?? 1;
    const happy = m.happy ?? 0;
    const wide = m.wide ?? 1;
    const pupil = m.pupil ?? 1;
    const squash = m.squash ?? 1;
    const w = 6.9 * wide * pupil * K;
    const h = 8.9 * wide * pupil * squash * K;
    const spread = 9.0 * Math.max(0.85, wide) * K;
    const ey = CY - K * 0.6;

    const clips: string[] = [];
    const eyesOut: string[] = [];

    for (const side of [-1, 1] as const) {
        const ex = CX + side * spread;
        const y = ey + (side > 0 ? 0.45 * K : 0);
        if (petted && mood !== "napping") {
            // Blissful happy-arc crescent eyes (◠ ◠) when a visitor recently petted Neko!
            const arcHalf = Math.max(7.2, w * 0.42);
            eyesOut.push(
                `<path class="bliss-eye" d="M${n(ex - arcHalf)} ${n(y + 2.4)}Q${n(ex)} ${n(y - 7.4)} ${n(ex + arcHalf)} ${n(y + 2.4)}" fill="none" stroke="${EYE}" stroke-width="3.6" stroke-linecap="round"/>`,
            );
            continue;
        }
        const bottom = y + h / 2 - happy * h * 0.5;
        const show = Math.max(1.5 * K, h - happy * h * 0.5 - (1 - Math.min(open, 1)) * h * 0.92);
        const id = `lid${side + 1}`;
        clips.push(
            `<clipPath id="${id}"><rect x="${n(ex - w / 2 - 2)}" y="${n(bottom - show)}" width="${n(w + 4)}" height="${n(show)}" rx="${n(show < 6 ? 1.2 : 0)}"/></clipPath>`,
        );
        // Subtle specular catchlight when eyes are open (not napping)
        const glint =
            mood !== "napping" && show > 7
                ? `<circle cx="${n(ex + w * 0.16)}" cy="${n(bottom - show + Math.min(show * 0.34, h * 0.28))}" r="2.3" fill="#fff8ee" fill-opacity=".86"/>`
                : "";
        eyesOut.push(
            `<g class="blink"><g clip-path="url(#${id})">` +
                `<rect x="${n(ex - w / 2)}" y="${n(y - h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(w / 2)}" ry="${n(Math.min(h / 2, w / 2))}" fill="${EYE}"/>` +
                glint +
                `</g></g>`,
        );
    }

    // Soft cheek blush
    const blushOp = mood === "thrilled" || petted ? ".68" : ".44";
    const blush =
        `<g filter="url(#blushBlur)" opacity="${blushOp}">` +
        `<ellipse cx="${n(CX - 30)}" cy="${n(CY + 8.5)}" rx="8" ry="4.4" fill="${BLUSH}"/>` +
        `<ellipse cx="${n(CX + 30)}" cy="${n(CY + 9.2)}" rx="8" ry="4.4" fill="${BLUSH}"/></g>`;

    // Delicate cat whiskers (2 curved strokes per cheek)
    const whiskers =
        `<g fill="none" stroke="${whiskerColor}" stroke-opacity="${n(whiskerOpacity)}" stroke-width="2" stroke-linecap="round">` +
        `<path d="M${n(CX - 36)} ${n(CY + 4)}Q${n(CX - 46)} ${n(CY + 2)} ${n(CX - 54)} ${n(CY + 4.5)}"/>` +
        `<path d="M${n(CX - 35)} ${n(CY + 10.5)}Q${n(CX - 45)} ${n(CY + 11.5)} ${n(CX - 52)} ${n(CY + 15)}"/>` +
        `<path d="M${n(CX + 36)} ${n(CY + 4.5)}Q${n(CX + 46)} ${n(CY + 2.5)} ${n(CX + 54)} ${n(CY + 5)}"/>` +
        `<path d="M${n(CX + 35)} ${n(CY + 11)}Q${n(CX + 45)} ${n(CY + 12)} ${n(CX + 52)} ${n(CY + 15.5)}"/>` +
        `</g>`;

    // Tiny soft plush pink cat nose (warm berry on pink thrilled mood so it stays crisp) + mood-reactive mouth
    const ny = CY + 6.5;
    const noseColor = mood === "thrilled" ? "#c96b85" : BLUSH_DEEP;
    const nose = `<path d="M${n(CX - 3.0)} ${n(ny - 1.2)}Q${n(CX)} ${n(ny - 2.3)} ${n(CX + 3.0)} ${n(ny - 1.2)}Q${n(CX + 1.5)} ${n(ny + 1.9)} ${n(CX)} ${n(ny + 2.1)}Q${n(CX - 1.5)} ${n(ny + 1.9)} ${n(CX - 3.0)} ${n(ny - 1.2)}Z" fill="${noseColor}"/>`;
    let mouth = "";
    if (mood === "napping") {
        mouth = `<path d="M${n(CX - 3.5)} ${n(ny + 4.8)}Q${n(CX)} ${n(ny + 6.6)} ${n(CX + 3.5)} ${n(ny + 4.8)}" fill="none" stroke="${EYE}" stroke-opacity=".65" stroke-width="1.9" stroke-linecap="round"/>`;
    } else if (mood === "curious") {
        mouth = `<circle cx="${n(CX)}" cy="${n(ny + 6.2)}" r="2.4" fill="none" stroke="${EYE}" stroke-opacity=".82" stroke-width="2"/>`;
    } else if (mood === "thrilled") {
        mouth =
            `<path d="M${n(CX - 4.2)} ${n(ny + 5.2)}Q${n(CX)} ${n(ny + 11.5)} ${n(CX + 4.2)} ${n(ny + 5.2)}Z" fill="${BLUSH_DEEP}"/>` +
            `<path d="M${n(CX - 6)} ${n(ny + 4.2)}Q${n(CX - 3)} ${n(ny + 8)} ${n(CX)} ${n(ny + 4.4)}Q${n(CX + 3)} ${n(ny + 8)} ${n(CX + 6)} ${n(ny + 4.2)}" fill="none" stroke="${EYE}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (mood === "focused") {
        mouth = `<path d="M${n(CX - 4.8)} ${n(ny + 5)}Q${n(CX - 2.4)} ${n(ny + 7.2)} ${n(CX)} ${n(ny + 5.1)}Q${n(CX + 2.4)} ${n(ny + 7.2)} ${n(CX + 4.8)} ${n(ny + 5)}" fill="none" stroke="${EYE}" stroke-opacity=".8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else {
        // daydreaming
        mouth = `<path d="M${n(CX - 5.4)} ${n(ny + 4.5)}Q${n(CX - 2.7)} ${n(ny + 7.8)} ${n(CX)} ${n(ny + 4.8)}Q${n(CX + 2.7)} ${n(ny + 7.8)} ${n(CX + 5.4)} ${n(ny + 4.5)}" fill="none" stroke="${EYE}" stroke-opacity=".82" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round"/>`;
    }

    const turn = -((m.tilt ?? 0) * 0.35 * 180) / Math.PI;
    let lenses = "";
    let rims = "";
    if (glasses) {
        const k = 1.6 * K;
        const r = 5.96 * K;
        const spots: Array<[number, number]> = [
            [CX - spread, ey],
            [CX + spread, ey + 0.45 * K],
        ];
        lenses = spots
            .map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#fff" fill-opacity=".34"/>`)
            .join("");
        rims =
            `<g fill="none" stroke="${FRAME}" stroke-width="${n(0.8 * k)}" stroke-linecap="round">` +
            spots.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`).join("") +
            `<path d="M${n(CX - spread + r)} ${n(ey - 0.3 * k)}Q${n(CX)} ${n(ey - 1.5 * k)} ${n(CX + spread - r)} ${n(ey + 0.1 * k)}"/></g>`;
    }

    return {
        clips: clips.join(""),
        markup: `<g transform="rotate(${n(turn)} ${CX} ${n(ey)})">${blush}${lenses}<g class="look">${eyesOut.join("")}${nose}${mouth}${whiskers}</g>${rims}</g>`,
    };
}

// ------------------------------------------------------------------ Accessories

export function accPencil(): string {
    const x0 = R * 0.58, y0 = R * 1.18, x1 = R * 1.52, y1 = -R * 0.34;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const w = 3.2 * U;
    const u = U;
    const box = (x: number, wide: number, color: string, h = w, y = -w / 2, r = 0) =>
        `<rect x="${n(x)}" y="${n(y)}" width="${n(wide)}" height="${n(h)}" rx="${n(r)}" fill="${color}"/>`;
    const tip = (back: number, half: number, color: string) =>
        `<path d="M${n(len - back)} ${n(-half)}L${n(len)} 0L${n(len - back)} ${n(half)}Z" fill="${color}"/>`;
    const deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
    return WORN(
        `<g transform="translate(${n(x0)} ${n(y0)}) rotate(${n(deg)})">` +
            box(-0.2 * u, 3 * u, BLUSH_DEEP, w, -w / 2, 1.1 * u) +
            box(2.5 * u, 1.3 * u, GREY) +
            box(3.8 * u, len - 7.4 * u, LAVENDER_DEEP) +
            box(3.8 * u, len - 7.4 * u, LAVENDER, w * 0.45) +
            tip(3.6 * u, w / 2, PAPER) +
            tip(1.3 * u, 0.6 * u, LEAD) +
            `</g>`,
    );
}

export function accScarf(): string {
    const u = U, y = -R * 0.6, th = 3.4 * U;
    const wrap =
        `M${n(-R - 2 * u)} ${n(y + th / 2 + 0.8 * u)}Q0 ${n(y - th / 2 - 0.6 * u)} ${n(R + 2 * u)} ${n(y + th / 2 + 0.8 * u)}` +
        `L${n(R + 2 * u)} ${n(y - th / 2 + 0.4 * u)}Q0 ${n(y - th * 1.5 - 0.6 * u)} ${n(-R - 2 * u)} ${n(y - th / 2 + 0.4 * u)}Z`;
    const stripes = [-3.9, -2.8]
        .map((atY) => `<rect x="${n(-1.7 * u)}" y="${n(atY * u)}" width="${n(3.6 * u)}" height="${n(0.65 * u)}" fill="${PAPER}"/>`)
        .join("");
    const tail =
        `<g transform="translate(${n(R * 0.48)} ${n(y - th * 0.45)}) rotate(8.02)">` +
        `<rect x="${n(-1.7 * u)}" y="${n(-5.2 * u)}" width="${n(3.6 * u)}" height="${n(5.4 * u)}" rx="${n(0.8 * u)}" fill="${BLUSH}"/>${stripes}</g>`;
    return WORN(
        `<clipPath id="neck"><path transform="scale(1.09 1.06)" d="${nekoBodyPath(0, 0)}"/></clipPath>` +
            `<path clip-path="url(#neck)" d="${wrap}" fill="${BLUSH_DEEP}"/>${tail}`,
    );
}

function domePath(cx: number, cy: number, w: number, h: number): string {
    const k = 0.552;
    const vals = [cx - w, cy, cx - w, cy + h * k, cx - w * k, cy + h, cx, cy + h, cx + w * k, cy + h, cx + w, cy + h * k, cx + w, cy].map(n);
    return `M${vals[0]} ${vals[1]}C${vals[2]} ${vals[3]} ${vals[4]} ${vals[5]} ${vals[6]} ${vals[7]}C${vals[8]} ${vals[9]} ${vals[10]} ${vals[11]} ${vals[12]} ${vals[13]}Z`;
}

export function accHat(which: NekoHeadItem): string {
    const u = U;
    const fill = (d: string, color: string) => `<path d="${d}" fill="${color}"/>`;
    const dot = (x: number, y: number, r: number, color: string) =>
        `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${color}"/>`;

    if (which === "beanie") {
        // Snug knit beanie perched neatly between both cat ears so ear tips frame it cleanly
        const y0 = R * 0.64, cuff = 2.2 * u, hw = R * 0.66, top = R + 2.4 * u;
        let ribs = "";
        for (let x = -hw + 1.1 * u; x < hw - 0.6 * u; x += 1.7 * u) {
            ribs += `<rect x="${n(x)}" y="${n(y0)}" width="${n(0.45 * u)}" height="${n(cuff)}" fill="${GREY}"/>`;
        }
        return WORN(
            fill(domePath(0, y0 + cuff - 0.4 * u, hw * 0.92, top - y0 - cuff + 0.4 * u), BLUSH_DEEP) +
                `<rect x="${n(-hw)}" y="${n(y0)}" width="${n(hw * 2)}" height="${n(cuff)}" rx="${n(1.1 * u)}" fill="${PAPER}"/>` +
                ribs +
                dot(0, top + 0.5 * u, 1.65 * u, LAVENDER_DEEP),
        );
    }
    if (which === "nightcap") {
        const y0 = R * 0.64, hw = R * 0.76, bandH = 2.0 * u;
        const capVals = [
            -hw, y0 + 1.1 * u, -hw * 0.82, R + 2.6 * u, -R * 0.06, R + 4.4 * u, R * 0.58, R + 4.0 * u,
            R * 1.22, R + 3.4 * u, R + 2.9 * u, R * 1.05, R + 2.4 * u, R * 0.24,
            R + 0.9 * u, R * 0.82, hw + 0.4 * u, R + 0.45 * u, hw, y0 + 1.1 * u,
        ].map(n);
        const cap = `M${capVals[0]} ${capVals[1]}C${capVals[2]} ${capVals[3]} ${capVals[4]} ${capVals[5]} ${capVals[6]} ${capVals[7]}C${capVals[8]} ${capVals[9]} ${capVals[10]} ${capVals[11]} ${capVals[12]} ${capVals[13]}C${capVals[14]} ${capVals[15]} ${capVals[16]} ${capVals[17]} ${capVals[18]} ${capVals[19]}Z`;
        // Softly curved brow-hugging cuff (arches gently upward in Y-flipped WORN space)
        const cw = hw + 0.35 * u;
        const cuffD =
            `M${n(-cw)} ${n(y0 + 0.1 * u)}` +
            `Q0 ${n(y0 + 1.25 * u)} ${n(cw)} ${n(y0 + 0.1 * u)}` +
            `Q${n(cw + 0.55 * u)} ${n(y0 + bandH * 0.5)} ${n(cw)} ${n(y0 + bandH + 0.1 * u)}` +
            `Q0 ${n(y0 + bandH + 1.25 * u)} ${n(-cw)} ${n(y0 + bandH + 0.1 * u)}` +
            `Q${n(-cw - 0.55 * u)} ${n(y0 + bandH * 0.5)} ${n(-cw)} ${n(y0 + 0.1 * u)}Z`;
        return WORN(
            fill(cap, LAVENDER) +
                fill(cuffD, PAPER) +
                dot(R + 2.4 * u, R * 0.24 - 0.85 * u, 1.55 * u, LAVENDER_DEEP),
        );
    }
    if (which === "party") {
        // Perched playfully right between Neko's two cat ears!
        const w = 2.6 * u, h = 6.6 * u;
        const cone = `M${n(-w)} 0L0 ${n(h)}L${n(w)} 0Q0 ${n(-0.9 * u)} ${n(-w)} 0Z`;
        const stripes = [1.7 * u, 3.9 * u]
            .map((y) => `<path d="M${n(-w)} ${n(y - 0.8 * u)}L${n(w)} ${n(y + 0.8 * u)}"/>`)
            .join("");
        return WORN(
            `<g transform="translate(${n(R * 0.04)} ${n(R * 0.88)}) rotate(-10)">` +
                `<clipPath id="cone"><path d="${cone}"/></clipPath>${fill(cone, BLUSH_DEEP)}` +
                `<g clip-path="url(#cone)" stroke="${PAPER}" stroke-width="${n(0.95 * u)}">${stripes}</g>` +
                dot(0, h + 0.35 * u, 1.25 * u, LAVENDER_DEEP) +
                `</g>`,
        );
    }
    if (which === "crown") {
        // Editorial paper crown sitting right between the two cat ears
        const w = 2.7 * u, h = 3.5 * u;
        const crownD = `M${n(-w)} 0L${n(-w * 1.08)} ${n(h)}L${n(-w * 0.38)} ${n(h * 0.48)}L0 ${n(h * 1.15)}L${n(w * 0.38)} ${n(h * 0.48)}L${n(w * 1.08)} ${n(h)}L${n(w)} 0Q0 ${n(-0.5 * u)} ${n(-w)} 0Z`;
        return WORN(
            `<g transform="translate(0 ${n(R * 0.88)}) rotate(-5)">` +
                fill(crownD, GOLD) +
                `<rect x="${n(-w)}" y="${n(-0.15 * u)}" width="${n(w * 2)}" height="${n(0.75 * u)}" rx="${n(0.35 * u)}" fill="${GOLD_DEEP}"/>` +
                dot(0, h * 1.15, 0.48 * u, BLUSH_DEEP) +
                dot(-w * 1.08, h, 0.38 * u, LAVENDER) +
                dot(w * 1.08, h, 0.38 * u, LAVENDER) +
                `</g>`,
        );
    }
    if (which === "headphones") {
        // Cozy studio headphones arching cleanly OVER the head (sweep-flag 0 in Y-flipped WORN space)
        const arcR = R * 1.04;
        const band = `<path d="M${n(-arcR)} ${n(-0.2 * u)}A${n(arcR)} ${n(R * 1.08)} 0 0 0 ${n(arcR)} ${n(-0.2 * u)}" fill="none" stroke="${FRAME}" stroke-width="${n(1.15 * u)}" stroke-linecap="round"/>`;
        const cup = (side: -1 | 1) =>
            `<rect x="${n(side < 0 ? -R - 1.55 * u : R - 0.55 * u)}" y="${n(-2.3 * u)}" width="${n(2.1 * u)}" height="${n(4.4 * u)}" rx="${n(1.05 * u)}" fill="${BLUSH_DEEP}"/>` +
            `<rect x="${n(side < 0 ? -R - 0.5 * u : R - 0.65 * u)}" y="${n(-1.7 * u)}" width="${n(1.15 * u)}" height="${n(3.2 * u)}" rx="${n(0.55 * u)}" fill="${PAPER}"/>`;
        return WORN(band + cup(-1) + cup(1));
    }
    // witch hat
    const cv = [
        -3.6, 0.2, -2.4, 3.4, -0.5, 6.6, 1.1, 7.9, 3.0, 8.5, 4.3, 6.6,
        2.8, 7.1, 1.9, 6.2, 2.4, 4.4, 3.0, 1.9, 3.6, 0.2,
    ].map((v) => n(v * u));
    const cone = `M${cv[0]} ${cv[1]}C${cv[2]} ${cv[3]} ${cv[4]} ${cv[5]} ${cv[6]} ${cv[7]}Q${cv[8]} ${cv[9]} ${cv[10]} ${cv[11]}Q${cv[12]} ${cv[13]} ${cv[14]} ${cv[15]}C${cv[16]} ${cv[17]} ${cv[18]} ${cv[19]} ${cv[20]} ${cv[21]}Z`;
    return WORN(
        `<g transform="translate(${n(R * 0.05)} ${n(R * 0.84)}) rotate(-5.73)">` +
            `<ellipse cx="0" cy="0" rx="${n(R * 1.06)}" ry="${n(1.35 * u)}" fill="${FRAME}"/>` +
            `<clipPath id="cone"><path d="${cone}"/></clipPath>${fill(cone, FRAME)}` +
            `<rect clip-path="url(#cone)" x="${n(-4.5 * u)}" y="${n(0.65 * u)}" width="${n(9 * u)}" height="${n(1.4 * u)}" fill="${LAVENDER}"/></g>`,
    );
}

// Cozy ground props sitting beside Neko's left paw (drawn in card space)
export function propMatcha(): string {
    const mx = CX - R - 20;
    const my = GROUND - 20;
    return (
        `<g class="prop-cup">` +
        `<g filter="url(#cut)">` +
        `<path d="M${n(mx + 18)} ${n(my + 5)}C${n(mx + 25)} ${n(my + 5)} ${n(mx + 25)} ${n(my + 15)} ${n(mx + 18)} ${n(my + 15)}" fill="none" stroke="${PAPER}" stroke-width="3.2" stroke-linecap="round"/>` +
        `<rect x="${n(mx)}" y="${n(my + 1)}" width="19" height="19" rx="4.5" fill="${PAPER}"/>` +
        `<rect x="${n(mx)}" y="${n(my + 7)}" width="19" height="5" fill="${MATCHA}"/>` +
        `<ellipse cx="${n(mx + 9.5)}" cy="${n(my + 2)}" rx="7.5" ry="2.2" fill="${MATCHA_DEEP}"/>` +
        `</g>` +
        `<path class="steam s0" d="M${n(mx + 6)} ${n(my - 3)}Q${n(mx + 3)} ${n(my - 9)} ${n(mx + 7)} ${n(my - 15)}" fill="none" stroke="${GREY}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<path class="steam s1" d="M${n(mx + 13)} ${n(my - 4)}Q${n(mx + 16)} ${n(my - 10)} ${n(mx + 12)} ${n(my - 16)}" fill="none" stroke="${GREY}" stroke-width="1.8" stroke-linecap="round"/>` +
        `</g>`
    );
}

export function propYarn(): string {
    const yx = CX - R - 14;
    const yy = GROUND - 10;
    return (
        `<g filter="url(#cut)">` +
        `<circle cx="${n(yx)}" cy="${n(yy)}" r="12" fill="${LAVENDER}"/>` +
        `<path d="M${n(yx - 9)} ${n(yy - 4)}Q${n(yx)} ${n(yy - 9)} ${n(yx + 9)} ${n(yy - 2)}" fill="none" stroke="${PAPER}" stroke-opacity=".8" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M${n(yx - 10)} ${n(yy + 3)}Q${n(yx - 1)} ${n(yy - 2)} ${n(yx + 8)} ${n(yy + 5)}" fill="none" stroke="${BLUSH_DEEP}" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M${n(yx - 4)} ${n(yy + 10)}Q${n(yx + 2)} ${n(yy + 3)} ${n(yx + 6)} ${n(yy - 9)}" fill="none" stroke="${LAVENDER_DEEP}" stroke-opacity=".7" stroke-width="1.8" stroke-linecap="round"/>` +
        `<path d="M${n(yx - 11)} ${n(yy + 7)}Q${n(yx - 20)} ${n(yy + 11)} ${n(yx - 28)} ${n(yy + 8)}" fill="none" stroke="${LAVENDER_DEEP}" stroke-width="2.2" stroke-linecap="round"/>` +
        `</g>`
    );
}

export function propPetHearts(): string {
    const heart = (x: number, y: number, sc: number, cls: string, col: string) =>
        `<g transform="translate(${n(x)} ${n(y)}) scale(${n(sc)})"><path class="pheart ${cls}" d="M0 3C0 0 -5 -2 -5 2C-5 5 0 8 0 10C0 8 5 5 5 2C5 -2 0 0 0 3Z" fill="${col}"/></g>`;
    return (
        heart(CX - 54, CY - 52, 1.05, "ph0", BLUSH_DEEP) +
        heart(CX + 56, CY - 46, 0.85, "ph1", LAVENDER_DEEP)
    );
}
