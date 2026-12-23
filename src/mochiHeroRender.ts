// Full Mochi-grade animated SVG Hero Card renderer starring Shubham's smooth vector `neko`.
// Preserves Mochi's exact 830x260 layout, watercolor washes, paper tooth, Hanken Grotesk
// typography, self-relative mood engine, all 5 entrance animations (including the real 1.5x
// optical magnifying glass), and contextual wardrobe + interactive visitor overrides.

import type { Calendar, WeeklyKinds } from "./graphApi.ts";
import {
    MOCHI_THEMES, MOCHI_MOODS, CARD_W, CARD_H, CX, CY, R, GROUND, TEXT_X, ROOM, PEN,
    VIOLET, PINK, BLUE, EYE, BLUSH_DEEP,
    wide, textWidthEm, fitFontSize, n, escXml, mix, paintColor,
    getHankenFontCss, mochiHeroPaints,
    type MochiThemeName, type MochiTheme, type MochiMood,
} from "./mochiTheme.ts";
import {
    nekoBodyPath, nekoInnerEar, nekoInnerEars, nekoTwitchEar, nekoForeheadTuft, nekoTail, nekoPaws, nekoFace,
    accPencil, accScarf, accHat, propMatcha, propYarn, propPetHearts,
    type NekoHeadItem, type NekoItem,
} from "./mochiNeko.ts";

export interface MochiState {
    mood: MochiMood;
    count: number;
    when: "today" | "yesterday";
    week: number;
    year: number;
    items: NekoItem[];
}

export interface MochiLogoMark {
    openTag: string;
    innerAndClose: string;
    aspect: number;
}

export interface MochiHeroOptions {
    name: string;
    role?: string;
    fields?: string;
    logo?: MochiLogoMark | null;
    logoColor?: string;
    south?: boolean;
    forceMood?: MochiMood | "";
    forceItems?: NekoItem[] | null;
    bubbleOverride?: string | null;
    visitorHat?: NekoHeadItem | null;
    visitorProp?: "matcha" | "yarn" | "petted" | null;
    tzOffsetMinutes?: number;
    now?: Date;
}

type EntranceKind = "write" | "bounce" | "drift" | "peek" | "sleep";

const ENTRANCES: Record<EntranceKind, [number, number, number]> = {
    write: [0.2, 1.25, 2.0],
    bounce: [0.2, 1.15, 1.9],
    drift: [0.25, 1.5, 2.3],
    peek: [0.3, 1.5, 2.3],
    sleep: [0, 0, 0],
};

function atShare(sorted: number[], share: number): number {
    if (!sorted.length) return 0;
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
}

function isoDateOffset(baseIso: string, deltaDays: number): string {
    const d = new Date(baseIso + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - deltaDays);
    return d.toISOString().slice(0, 10);
}

// Compute self-relative mood & wardrobe directly from the user's own 365-day calendar
export function readMochiMood(
    calendar: Calendar | null,
    kinds: WeeklyKinds = { reviews: 0, repos: 0 },
    opts: { south?: boolean; forceMood?: MochiMood | ""; now?: Date; tzOffsetMinutes?: number } = {},
): MochiState {
    const now = opts.now ?? new Date();
    const daysMap = new Map<string, number>();
    if (calendar && calendar.days.length > 0) {
        for (const d of calendar.days) daysMap.set(d.date, d.count);
    }

    const sortedDates = [...daysMap.keys()].sort();
    const todayIso = sortedDates.length
        ? sortedDates[sortedDates.length - 1]
        : new Date(now.getTime() + (opts.tzOffsetMinutes ?? 0) * 60e3).toISOString().slice(0, 10);

    const back = (i: number) => daysMap.get(isoDateOffset(todayIso, i)) ?? 0;

    let gap = 999;
    const totalDays = Math.max(sortedDates.length, 1);
    for (let i = 0; i < totalDays; i++) {
        if (back(i) > 0) {
            gap = i;
            break;
        }
    }

    const count = gap < 999 ? back(gap) : 0;
    const active = [...daysMap.values()].filter((v) => v > 0).sort((a, b) => a - b);
    const usual = atShare(active, 0.5);
    const big = Math.max(atShare(active, 0.9), 2);

    const computedMood: MochiMood =
        gap >= 4
            ? "napping"
            : gap >= 2
              ? "daydreaming"
              : count >= big
                ? "thrilled"
                : count >= usual
                  ? "focused"
                  : "curious";

    const mood: MochiMood = opts.forceMood ? opts.forceMood : computedMood;

    let week = 0;
    for (let i = 0; i < 7; i++) week += back(i);
    const year = calendar ? calendar.total : [...daysMap.values()].reduce((s, v) => s + v, 0);

    const ordered = sortedDates.map((d) => daysMap.get(d) ?? 0);
    const weeks: number[] = [];
    for (let i = 0; i <= ordered.length - 7; i++) {
        let sum = 0;
        for (let j = 0; j < 7; j++) sum += ordered[i + j];
        weeks.push(sum);
    }
    weeks.sort((a, b) => a - b);

    const todayMonth = parseInt(todayIso.slice(5, 7), 10) || now.getUTCMonth() + 1;
    const todayDay = parseInt(todayIso.slice(8, 10), 10) || now.getUTCDate();
    const seasonMonth = opts.south ? ((todayMonth + 5) % 12) + 1 : todayMonth;

    const building = mood === "focused" || mood === "thrilled" || (week > 0 && week >= atShare(weeks, 0.5));
    const returned = gap <= 1 && back(gap + 1) === 0 && back(gap + 2) === 0;

    const items: NekoItem[] = [];
    if (mood === "napping") {
        items.push("nightcap");
    } else if (todayMonth === 10 && todayDay === 31) {
        items.push("witch");
    } else if (building) {
        items.push("pencil");
    } else if (kinds.repos > 0) {
        items.push("party");
    } else if (returned && [10, 11, 12, 1, 2, 3].includes(seasonMonth)) {
        items.push("beanie");
    }

    if (kinds.reviews > 0) items.push("glasses");
    if ([12, 1, 2].includes(seasonMonth)) items.push("scarf");

    // Neko-native subtle props when cozy/idle
    if (mood === "daydreaming" || mood === "curious") items.push("yarn");

    return {
        mood,
        count: opts.forceMood && count === 0 ? (mood === "thrilled" ? Math.max(big, 12) : mood === "focused" ? Math.max(usual, 5) : 2) : count,
        when: gap === 0 || opts.forceMood ? "today" : "yesterday",
        week,
        year,
        items,
    };
}

export function mochiSays(s: MochiState, override?: string | null): string | null {
    if (override) return override;
    const { count, when, mood } = s;
    if (mood === "napping") return null;
    if (mood === "daydreaming") return "loafing... nice.";
    if (mood === "curious") return `mrrp? ${count} ${when}.`;
    if (mood === "focused") return `${count} ${when}. *purr*`;
    return `${count} ${when}! zoomies!`;
}

function chooseEntrance(s: MochiState): EntranceKind {
    if (s.mood === "napping") return "sleep";
    if (s.mood === "thrilled") return "bounce";
    if (s.mood === "curious") return "peek";
    return s.mood === "focused" || s.items.includes("pencil") ? "write" : "drift";
}

function buildEntrance(
    kind: EntranceKind,
    t: MochiTheme,
    skin: string,
    text: string,
    size: number,
    base: number,
): { css: string; nameSvg: string; glassSvg: string } {
    const [start, end, home] = ENTRANCES[kind];
    const renderWords = (extraClass: string, extraAttr: string, inner: string) =>
        `<text${extraClass} x="${TEXT_X}" y="${base}" font-size="${size}" font-weight="650" fill="${t.ink}"${extraAttr} style="letter-spacing:-.04em">${inner}</text>`;
    const whole = renderWords("", "", escXml(text));
    if (kind === "sleep" || !text.length) return { css: "", nameSvg: whole, glassSvg: "" };

    let x = TEXT_X;
    const centers: number[] = [];
    for (const ch of text) {
        const w = (wide(ch) - 0.04) * size;
        centers.push(x + w / 2);
        x += w;
    }
    let left = centers[0] - 6;
    let right = centers[centers.length - 1] + 16;
    const y = base - size * 0.36;
    const at = (sec: number) => n((sec / home) * 100);
    const spot = (px: number, py: number, sc: number) =>
        `transform:translate(${n(px - CX)}px,${n(py - CY)}px) scale(${n(sc)})`;

    let css = "";
    let glassSvg = "";
    let nameSvg = whole;
    let last: [number, number];
    const frames: string[] = [];

    if (kind === "peek") {
        const r = 27, big = 1.5, dx = 58, dy = -45;
        left = centers[0] + 2;
        right = centers[centers.length - 1] + 4;
        const ax = left + dx, ay = y + dy;
        const lean = Math.hypot(dx, dy);
        const hx = dx / lean, hy = dy / lean;
        css =
            `.lens{animation:sweep ${n(end - start)}s ${n(start)}s both linear}@keyframes sweep{to{transform:translateX(${n(right - left)}px)}}` +
            `.mag{animation:mag ${n(end - start)}s ${n(start)}s both linear}@keyframes mag{to{transform:translateX(${n(-big * (right - left))}px)}}` +
            `.glass{opacity:0;transform-origin:${n(left)}px ${n(y)}px;animation:glass ${n(home)}s both ease-out}` +
            `@keyframes glass{0%{opacity:0;transform:scale(.4)}${at(start * 0.6)}%,${at(end + 0.12)}%{opacity:1;transform:scale(1)}${at(end + 0.4)}%,100%{opacity:0;transform:scale(.4)}}`;
        const ring = (rad: number, attrs: string) => `<circle cx="${n(left)}" cy="${n(y)}" r="${n(rad)}" ${attrs}/>`;
        glassSvg =
            `<clipPath id="glass">${ring(r - 1, "")}</clipPath><g class="lens"><g class="glass">` +
            `<path d="M${n(left + hx * r)} ${n(y + hy * r)}L${n(left + hx * (r + 30))} ${n(y + hy * (r + 30))}" stroke="${BLUSH_DEEP}" stroke-width="6" stroke-linecap="round"/>` +
            ring(r, `fill="${t.bg}"`) +
            ring(r, `fill="${skin}" fill-opacity=".14"`) +
            `<g clip-path="url(#glass)"><g class="mag"><g transform="translate(${n(left * (1 - big))} ${n(y * (1 - big))}) scale(${n(big)})">${whole}</g></g></g>` +
            ring(r, `fill="none" stroke="${t.rim}" stroke-width="3.2"`) +
            `<path d="M${n(left - r * 0.62)} ${n(y - r * 0.3)}A${n(r * 0.7)} ${n(r * 0.7)} 0 0 1 ${n(left - r * 0.2)} ${n(y - r * 0.66)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/></g></g>`;
        frames.push(`0%,${at(start)}%{${spot(ax, ay, PEN)}}`);
        frames.push(`${at(end)}%{${spot(right + dx, ay, PEN)}}`);
        last = [right + dx, ay];
    } else {
        const steps =
            kind === "write"
                ? Array.from({ length: 8 }, (_, idx) => (idx === 7 ? 0 : (idx + 1) % 2 ? 4 : -4))
                : kind === "bounce"
                  ? Array.from({ length: 16 }, (_, idx) => -28 * [0, 0.75, 1, 0.75][(idx + 1) % 4])
                  : Array.from({ length: 12 }, (_, idx) => -4 - 8 * Math.sin(((idx + 1) / 12) * 3 * Math.PI));

        frames.push(`0%,${at(start)}%{${spot(left, y + (kind === "drift" ? -4 : 0), PEN)}}`);
        steps.forEach((lift, i) => {
            const frac = (i + 1) / steps.length;
            frames.push(`${at(start + (end - start) * frac)}%{${spot(left + (right - left) * frac, y + lift, PEN)}}`);
        });
        last = [right, y + steps[steps.length - 1]];

        const span = Math.max(right - left, 1);
        const chars = [...text];
        const letters = chars
            .map((ch, i) => {
                const when = start + ((centers[i] - left) / span) * (end - start);
                return `<tspan style="animation-delay:${n(when)}s">${escXml(ch)}</tspan>`;
            })
            .join("");

        if (kind === "drift") {
            css = `.name tspan{animation:fade .9s both ease-out}@keyframes fade{from{fill-opacity:0}}`;
            nameSvg = renderWords(' class="name"', "", letters);
        } else {
            const dur = kind === "write" ? "0.75" : "0.55";
            css =
                `.name tspan{stroke-width:1.7;stroke-linejoin:round;stroke-dasharray:400;stroke-opacity:0;animation:ink ${dur}s both ease-out}` +
                `@keyframes ink{0%{stroke-dashoffset:400;fill-opacity:0;stroke-opacity:1}60%{stroke-dashoffset:0;fill-opacity:0;stroke-opacity:1}100%{stroke-dashoffset:0;fill-opacity:1;stroke-opacity:0}}`;
            nameSvg = renderWords(' class="name"', ` stroke="${skin}"`, letters);
        }
    }

    frames.push(`${at(end + 0.12)}%{${spot(last[0], last[1], PEN)};animation-timing-function:ease-in-out}`);
    frames.push(
        `${at((end + 0.12 + home) / 2)}%{${spot((last[0] + CX) / 2, Math.min(last[1], CY) - 14, (PEN + 1) / 2)};animation-timing-function:ease-in-out}`,
    );
    frames.push(`100%{transform:translate(0,0) scale(1)}`);

    css += `.go{transform-origin:${n(CX)}px ${n(CY)}px;animation:go ${n(home)}s both linear}@keyframes go{${frames.join("")}}`;
    return { css, nameSvg, glassSvg };
}

function buildBubble(text: string | null, color: string, mood: MochiMood): string {
    if (!text) return "";
    const w = Math.max(text.length * 7.6 + 30, 88);
    const x = CX - R * 0.98 - w;
    const y = CY - R - 34;
    const pointer =
        mood === "daydreaming"
            ? `<circle cx="${n(x + w + 7)}" cy="${n(y + 26)}" r="4.2" fill="${color}"/>` +
              `<circle cx="${n(x + w + 15)}" cy="${n(y + 33)}" r="2.6" fill="${color}"/>`
            : `<path d="M${n(x + w - 12)} ${n(y + 28)}Q${n(x + w - 1)} ${n(y + 35)} ${n(x + w + 7)} ${n(y + 36)}Q${n(x + w)} ${n(y + 29)} ${n(x + w - 4)} ${n(y + 22)}Z" fill="${color}"/>`;
    return (
        `<g class="say" style="transform-origin:${n(x + w)}px ${n(y + 32)}px">` +
        `<g filter="url(#scrap)"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="32" rx="16" fill="${color}"/>${pointer}</g>` +
        `<text x="${n(x + w / 2)}" y="${n(y + 21)}" text-anchor="middle" font-size="15" font-weight="650" fill="${EYE}">${escXml(text)}</text></g>`
    );
}

function buildTimeOfDaySky(localHour: number, theme: MochiThemeName, t: MochiTheme): { wash: string; sky: string } {
    // Late night (22..04): tiny twinkling cream stars + faint crescent moon in upper-right
    if (localHour >= 22 || localHour <= 4) {
        const starCol = theme === "dark" ? "#fff6e2" : "#9c9286";
        const moonOp = theme === "dark" ? ".55" : ".38";
        const starOp = theme === "dark" ? ".72" : ".48";
        const star = (cx: number, cy: number, r: number, cls: string) =>
            `<path class="twinkle ${cls}" d="M${n(cx)} ${n(cy - r)}Q${n(cx)} ${n(cy)} ${n(cx + r)} ${n(cy)}Q${n(cx)} ${n(cy)} ${n(cx)} ${n(cy + r)}Q${n(cx)} ${n(cy)} ${n(cx - r)} ${n(cy)}Q${n(cx)} ${n(cy)} ${n(cx)} ${n(cy - r)}Z" fill="${starCol}" opacity="${starOp}"/>`;
        const moon =
            `<path d="M796 24A9.5 9.5 0 1 0 806.5 36.8A7.6 7.6 0 1 1 796 24Z" fill="${starCol}" opacity="${moonOp}"/>`;
        return {
            wash: "",
            sky: `<g class="night-sky">${moon}${star(776, 30, 3.2, "tw0")}${star(810, 48, 2.5, "tw1")}${star(762, 46, 2.1, "tw2")}</g>`,
        };
    }
    // Golden hour (17..19): whisper-warm apricot ambient wash
    if (localHour >= 17 && localHour <= 19) {
        const op = theme === "dark" ? 0.1 : 0.2;
        return {
            wash: `<g filter="url(#wash3)" opacity="${n(op)}"><ellipse cx="785" cy="48" rx="145" ry="90" fill="${mix(paintColor("#f5a97f"), "#ffffff", t.tint)}"/></g>`,
            sky: "",
        };
    }
    return { wash: "", sky: "" };
}

function buildExtras(mood: MochiMood, t: MochiTheme): string {
    const top = CY - R - 10;
    if (mood === "napping") {
        const zs = [0, 1, 2]
            .map((i) => {
                const sz = 18 + i * 6;
                const x = CX + R * 0.66 + i * 5;
                const y = top + 6;
                return `<text class="z z${i}" x="${n(x)}" y="${n(y)}" font-size="${sz}" font-weight="650" fill="${t.muted}" style="transform-origin:${n(x + sz * 0.26)}px ${n(y - sz * 0.25)}px">z</text>`;
            })
            .join("");
        return `<g transform="rotate(-10 ${n(CX + R * 0.66)} ${n(top)})">${zs}</g>`;
    }
    if (mood === "curious") {
        const x = CX + R * 1.04;
        const y = top + 4;
        return `<text class="q" x="${n(x)}" y="${n(y)}" font-size="30" font-weight="700" fill="${t.ink}" style="transform-origin:${n(x + 7.5)}px ${n(y - 10.5)}px">?</text>`;
    }
    if (mood === "thrilled") {
        const shapes = [
            `<circle r="6.5"/>`,
            `<path d="M0 -7.5L7 5L-7 5Z"/>`,
            `<path d="M0 3C0 0 -5 -2 -5 2C-5 5 0 8 0 10C0 8 5 5 5 2C5 -2 0 0 0 3Z" fill="${PINK}" stroke="none"/>`,
            `<path d="M0 -7.5L7.5 0L0 7.5L-7.5 0Z"/>`,
            `<circle r="5"/>`,
            `<path d="M0 -6.5L6 4.5L-6 4.5Z"/>`,
        ];
        const spots: Array<[number, string]> = [
            [-148, VIOLET],
            [-112, BLUE],
            [-64, PINK],
            [-28, VIOLET],
            [-172, PINK],
            [-8, BLUE],
        ];
        return spots
            .map(([deg, col], i) => {
                const a = (deg * Math.PI) / 180;
                const x = CX + Math.cos(a) * (R + 16);
                const y = CY + Math.sin(a) * (R + 16);
                return `<g transform="translate(${n(x)} ${n(y)})"><g class="pop p${i % 2}" style="--x:${n(Math.cos(a) * 44)}px;--y:${n(Math.sin(a) * 44)}px" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round">${shapes[i]}</g></g>`;
            })
            .join("");
    }
    return "";
}

const MOTION: Record<MochiMood, string> = {
    napping: `
.breathe{animation:doze 4.4s infinite alternate ease-in-out}
@keyframes doze{from{transform:translateY(-3px) scale(.98,1.03)}to{transform:translateY(4px) scale(1.022,.97)}}
.blink,.look{animation:none}
.z{animation:z 4.5s infinite linear}.z1{animation-delay:-1.5s}.z2{animation-delay:-3s}
@keyframes z{0%{transform:translate(0,0) scale(.7);opacity:0}15%{opacity:.85}100%{transform:translate(34px,-62px) scale(1.25);opacity:0}}`,
    daydreaming: `
.hop{animation:drift 14s infinite ease-in-out}
@keyframes drift{0%,100%{transform:translate(0,0)}25%{transform:translate(9px,-8px)}50%{transform:translate(-7px,-3px)}75%{transform:translate(4px,5px)}}
.look{animation:wander 12s infinite ease-in-out}
@keyframes wander{0%,14%,56%,66%,100%{transform:translate(0,0)}20%,40%{transform:translate(-4px,-3.5px)}46%,52%{transform:translate(-5px,1px)}72%,90%{transform:translate(4.5px,-3px)}}
.tail{animation:tailSway 4.8s infinite ease-in-out}
@keyframes tailSway{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(9deg)}}`,
    curious: `
.hop{animation:tilt 7s infinite ease-in-out}
@keyframes tilt{0%,100%{transform:rotate(0)}12%,40%{transform:rotate(-8deg)}52%,82%{transform:rotate(6.5deg)}}
.look{animation:peek 7s infinite ease-in-out}
@keyframes peek{0%,100%{transform:translate(0,0)}12%,40%{transform:translate(-5px,1px)}52%,82%{transform:translate(4px,-2px)}}
.q{animation:q 7s infinite ease-in-out}
@keyframes q{0%,100%{transform:translate(0,0) rotate(8deg)}12%,40%{transform:translate(-18px,6px) rotate(-10deg)}52%,82%{transform:translate(8px,2px) rotate(14deg)}}
.tail{animation:tailTwitch 3.5s infinite ease-in-out}
@keyframes tailTwitch{0%,70%,100%{transform:rotate(0)}80%{transform:rotate(12deg)}90%{transform:rotate(-6deg)}}`,
    focused: `
.look{animation:scan 3.4s infinite linear}
@keyframes scan{0%{transform:translate(-5px,2px)}84%{transform:translate(5px,2px)}92%,100%{transform:translate(-5px,2px)}}
.tail{animation:tailSway 5.5s infinite ease-in-out}
@keyframes tailSway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(6deg)}}`,
    thrilled: `
.hop{animation:hop 3.4s infinite}
@keyframes hop{0%,60%,100%{transform:translateY(0) scale(1)}6%{transform:translateY(0) scale(1.07,.92);animation-timing-function:ease-out}16%{transform:translateY(-30px) scale(.95,1.07);animation-timing-function:ease-in}26%{transform:translateY(0) scale(1.09,.9)}32%{transform:translateY(0) scale(1)}38%{transform:translateY(0) scale(1.05,.94);animation-timing-function:ease-out}46%{transform:translateY(-18px) scale(.97,1.04);animation-timing-function:ease-in}54%{transform:translateY(0) scale(1.06,.93)}}
.shadow{animation:shadow 3.4s infinite}
@keyframes shadow{0%,6%,26%,38%,54%,100%{transform:scale(1);opacity:1}16%{transform:scale(.7);opacity:.55}46%{transform:scale(.82);opacity:.7}}
.pop{opacity:0;animation:pop 3.4s infinite ease-out}.p1{animation-name:pop2}
@keyframes pop{0%,25%{transform:translate(0,0) scale(.75);opacity:0}28%{opacity:1}40%{opacity:1}52%,100%{transform:translate(var(--x),var(--y)) scale(1) rotate(50deg);opacity:0}}
@keyframes pop2{0%,53%{transform:translate(0,0) scale(.75);opacity:0}56%{opacity:1}68%{opacity:1}80%,100%{transform:translate(var(--x),var(--y)) scale(1) rotate(-50deg);opacity:0}}
.tail{animation:tailWag 1.3s infinite ease-in-out}
@keyframes tailWag{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(14deg)}}`,
};

const CHIP_EM = [0.8, 0.53, 0.35] as const;

function renderLogoChip(
    place: string,
    mark: MochiLogoMark,
    color: string,
    x: number,
    y: number,
    size: number,
    t: MochiTheme,
): string {
    const [tall, pad, gap] = CHIP_EM.map((v) => v * size);
    const across = tall * mark.aspect;
    const nameW = textWidthEm(place) * size;
    const [strength, lighter] = t.chip;
    const logoTag = mark.openTag.replace(
        "<svg",
        `<svg x="${n(x + pad)}" y="${n(y - tall + size * 0.07)}" width="${n(across)}" height="${n(tall)}" color="${mix(color, "#ffffff", lighter)}"`,
    );
    return (
        `<g filter="url(#scrap)"><rect x="${n(x)}" y="${n(y - size * 1.12)}" width="${n(pad + across + gap + nameW + pad)}" height="${n(size * 1.6)}" rx="${n(size * 0.47)}" fill="${color}" opacity="${n(strength)}"/></g>` +
        `${logoTag}${mark.innerAndClose}` +
        `<text x="${n(x + pad + across + gap)}" y="${y}" font-size="${size}" font-weight="650" fill="${t.ink}" textLength="${n(nameW)}">${escXml(place)}</text>`
    );
}

export function buildMochiHeroSvg(
    state: MochiState,
    theme: MochiThemeName,
    opts: MochiHeroOptions,
): string {
    const t = MOCHI_THEMES[theme];
    const m = MOCHI_MOODS[state.mood];
    const skin = paintColor(m.skin);

    // Apply optional visitor playground hat/prop overrides non-destructively
    const items = new Set<NekoItem>(opts.forceItems ?? state.items);
    const HEAD_ITEMS: NekoHeadItem[] = ["beanie", "nightcap", "party", "witch", "crown", "headphones"];
    if (opts.visitorHat) {
        for (const h of HEAD_ITEMS) items.delete(h);
        items.add(opts.visitorHat);
    }
    if (opts.visitorProp) {
        items.add(opts.visitorProp);
    }

    // Subtle owner-local time-of-day ambient warmth (morning auto-shows matcha if no visitor prop)
    const now = opts.now ?? new Date();
    const localHour = new Date(now.getTime() + (opts.tzOffsetMinutes ?? 0) * 60e3).getUTCHours();
    if (localHour >= 6 && localHour <= 10 && !opts.visitorProp && !opts.forceItems) {
        items.add("matcha");
    }

    const head = HEAD_ITEMS.find((h) => items.has(h)) ?? null;
    const showPencil = items.has("pencil") && !head;
    const useEarTwitch = state.mood !== "napping" && head !== "nightcap" && head !== "witch";

    const kind = chooseEntrance({ ...state, items: [...items] });
    const homeSec = ENTRANCES[kind][2];

    const sharedCss = [
        getHankenFontCss(),
        `text{font-family:HG,ui-sans-serif,system-ui,sans-serif;letter-spacing:-.01em}`,
        `.hop{transform-origin:${n(CX)}px ${n(GROUND)}px}`,
        `.breathe{transform-origin:${n(CX)}px ${n(CY)}px;animation:breathe 2.73s infinite alternate ease-in-out}`,
        `@keyframes breathe{from{transform:translateY(-3.5px) scale(.986,1.018)}to{transform:translateY(3.5px) scale(1.014,.982)}}`,
        `.blink,.pop,.shadow{transform-box:fill-box;transform-origin:center}`,
        `.blink{animation:blink 7s infinite}`,
        `@keyframes blink{0%,41%,45%,88%,92%,96%,100%{transform:scaleY(1)}43%,90%,94%{transform:scaleY(.08)}}`,
        `.look{animation:look 11s infinite ease-in-out}`,
        `@keyframes look{0%,20%,52%,70%,94%,100%{transform:translate(0,0)}25%,47%{transform:translate(-5px,1.5px)}75%,89%{transform:translate(4px,-2px)}}`,
        `.ear-twitch{animation:earTwitch 7.4s infinite ease-in-out}`,
        `@keyframes earTwitch{0%,82%,100%{transform:rotate(0deg)}86%{transform:rotate(7deg)}89%{transform:rotate(-2.5deg)}92%{transform:rotate(4deg)}95%{transform:rotate(0deg)}}`,
        `.twinkle{animation:twinkle 3.8s infinite ease-in-out}.tw1{animation-delay:-1.3s}.tw2{animation-delay:-2.5s}`,
        `@keyframes twinkle{0%,100%{opacity:.35}50%{opacity:.9}}`,
        `.say{animation:say .55s ${n(homeSec)}s both cubic-bezier(.3,1.6,.5,1)}`,
        `@keyframes say{from{transform:scale(.5);opacity:0}}`,
        `.steam{opacity:0;animation:steam 3.6s infinite ease-out}.s1{animation-delay:-1.8s}`,
        `@keyframes steam{0%{transform:translateY(4px);opacity:0}30%{opacity:.55}100%{transform:translateY(-10px);opacity:0}}`,
        `.pheart{opacity:0;animation:pheart 3.2s infinite ease-out}.ph1{animation-delay:-1.6s}`,
        `@keyframes pheart{0%{transform:translateY(4px) scale(.75);opacity:0}25%{opacity:.85}100%{transform:translateY(-18px) scale(1.1);opacity:0}}`,
        MOTION[state.mood],
        `.hop,.pop,.shadow,.q{animation-delay:${n(homeSec)}s}`,
        `@media (prefers-reduced-motion:reduce){*{animation:none!important}.z{opacity:.7}.z1{transform:translate(12px,-22px)}.z2{transform:translate(24px,-44px)}.pheart{opacity:.75}}`,
    ].join("");

    // Left-column typography: Name, optional role ("... at Place"), optional fields
    const roleRaw = (opts.role ?? "").trim();
    const fieldsRaw = (opts.fields ?? "").trim();
    const atIdx = roleRaw.lastIndexOf(" at ");
    const doing = atIdx >= 0 ? roleRaw.slice(0, atIdx + 4) : roleRaw;
    const place = atIdx >= 0 ? roleRaw.slice(atIdx + 4) : "";
    const mark = place && opts.logo ? opts.logo : null;

    interface LineSpec {
        maxSize: number;
        color: string;
        marked: string;
        plain: string;
        extraEm: number;
    }
    const lines: LineSpec[] = [];
    if (roleRaw) {
        lines.push({
            maxSize: 17,
            color: t.ink,
            marked: mark
                ? escXml(doing.trimEnd())
                : escXml(doing) + (place ? `<tspan font-weight="650">${escXml(place)}</tspan>` : ""),
            plain: roleRaw,
            extraEm: mark ? CHIP_EM[0] + CHIP_EM[1] * 2 + CHIP_EM[2] + CHIP_EM[0] * (mark.aspect - 1) : 0,
        });
    }
    if (fieldsRaw) {
        lines.push({
            maxSize: 15,
            color: t.muted,
            marked: escXml(fieldsRaw),
            plain: fieldsRaw,
            extraEm: 0,
        });
    }

    const base = 113 + (2 - lines.length) * 12;
    let scrapChip = "";
    if (mark && lines[0]?.plain === roleRaw) {
        const size = fitFontSize(roleRaw, 17, ROOM, 11, lines[0].extraEm);
        const chipX = TEXT_X + 2 + textWidthEm(doing) * size;
        scrapChip = renderLogoChip(place, mark, opts.logoColor || t.ink, chipX, base + 41, size, t);
    }

    const displayName = opts.name.trim() || "knowprasad";
    const nameSize = fitFontSize(displayName, 48, ROOM);
    const { css: arriveCss, nameSvg, glassSvg } = buildEntrance(kind, t, skin, displayName, nameSize, base);

    const outline = nekoBodyPath(CX, CY, !useEarTwitch);
    const whiskerColor = theme === "dark" ? t.rim : EYE;
    const whiskerOpacity = theme === "dark" ? 0.48 : 0.38;
    const { clips: faceClips, markup: faceSvg } = nekoFace(
        state.mood,
        m,
        items.has("glasses"),
        items.has("petted"),
        whiskerColor,
        whiskerOpacity,
    );
    const ambient = buildTimeOfDaySky(localHour, theme, t);

    const statsParts = [
        ...(state.week > 0 ? [`${state.week} this week`] : []),
        `${state.year.toLocaleString("en-US")} this year`,
    ];
    const statsSvg =
        statsParts.length > 1
            ? `${statsParts[0]}<tspan dx="7" fill-opacity=".6">·</tspan><tspan dx="7">${statsParts[1]}</tspan>`
            : statsParts[0];

    const thin = (c: string) => mix(paintColor(c), "#ffffff", t.tint);
    const washEl = (id: string, op: number, cx: number, cy: number, rx: number, ry: number, fill: string) =>
        `<g filter="url(#${id})" opacity="${n(op)}"><ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${rx}" ry="${ry}" fill="${fill}"/></g>`;
    const edgeRim = (grad: "far" | "lit", width: number) =>
        `<g clip-path="url(#within)"><g filter="url(#soften)"><path d="${outline}" fill="none" stroke="url(#${grad})" stroke-width="${width}"/></g></g>`;

    const label = `${displayName}. ${roleRaw ? roleRaw + ". " : ""}neko is ${state.mood}; mood and accessories follow recent GitHub activity.`;

    const groundProp = items.has("matcha") ? propMatcha() : items.has("yarn") ? propYarn() : "";

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}" width="${CARD_W}" height="${CARD_H}" role="img" aria-label="${escXml(label)}">`,
        `<style>${sharedCss}${arriveCss}</style>`,
        `<defs>`,
        `<clipPath id="card"><rect width="${CARD_W}" height="${CARD_H}" rx="14"/></clipPath>`,
        mochiHeroPaints(t, skin, outline),
        faceClips,
        `</defs>`,
        `<g clip-path="url(#card)">`,
        `<rect width="${CARD_W}" height="${CARD_H}" fill="${t.bg}"/>`,
        `<rect width="${CARD_W}" height="${CARD_H}" filter="url(#sheet)" opacity="${n(t.sheet)}"/>`,
        washEl("wash3", t.washes[2], 800, 20, 110, 80, thin(m.glow[1])),
        washEl("wash", t.washes[0], CX + 30, CY + 40, 170, 112, thin(m.skin)),
        washEl("wash2", t.washes[1], CX - 150, CY + 100, 120, 64, thin(m.glow[0])),
        ambient.wash,
        ambient.sky,
        `<rect width="${CARD_W}" height="${CARD_H}" fill="url(#edge)"/>`,
        `</g>`,
        nameSvg,
        lines
            .map((l, i) => {
                const sz = fitFontSize(l.plain, l.maxSize, ROOM, 11, l.extraEm);
                return `<text x="${TEXT_X + 2}" y="${base + 41 + i * 25}" font-size="${sz}" fill="${l.color}">${l.marked}</text>`;
            })
            .join(""),
        scrapChip,
        `<text x="${n(CX)}" y="${n(GROUND + 29)}" text-anchor="middle" font-size="13" fill="${t.ink}" fill-opacity=".8" style="font-variant-numeric:tabular-nums">${statsSvg}</text>`,
        glassSvg,
        groundProp,
        `<g class="go">`,
        `<g filter="url(#floor)"><ellipse class="shadow" cx="${n(CX - 5)}" cy="${n(GROUND + 2)}" rx="${n(R * 0.78)}" ry="5.5" fill="#1c0d06" fill-opacity="${n(t.shadow)}"/></g>`,
        `<g class="hop"><g class="breathe">`,
        `<g filter="url(#paint)">${nekoTail(skin, state.mood)}</g>`,
        showPencil ? `<g filter="url(#cut)">${accPencil()}</g>` : "",
        `<g filter="url(#paint)"><path d="${outline}" fill="url(#skin)"/>${edgeRim("far", 18)}${edgeRim("lit", 20)}${useEarTwitch ? nekoInnerEar(skin, -1) + nekoTwitchEar(skin) : nekoInnerEars(skin)}${!head ? nekoForeheadTuft(skin) : ""}${nekoPaws(skin)}</g>`,
        faceSvg,
        `<g filter="url(#cut)">${items.has("scarf") ? accScarf() : ""}${head ? accHat(head) : ""}</g>`,
        `</g></g>`,
        buildExtras(state.mood, t),
        items.has("petted") ? propPetHearts() : "",
        `</g>`,
        buildBubble(mochiSays(state, opts.bubbleOverride), mix(skin, "#fff3dc", 0.25), state.mood),
        `<rect width="${CARD_W}" height="${CARD_H}" rx="14" filter="url(#grain)"/>`,
        `</svg>`,
    ].join("");
}
