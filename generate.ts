// YourTomo generator: builds dist/*.svg from live GitHub data.
// Zero-dependency TypeScript - runs on Bun (CI) or Node 24+ (type stripping).

import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fetchEvents, fetchRepos, fetchLanguages, fetchCiStatus, fetchProfile, fetchOpenIssues } from "./src/githubApi.ts";
import { fetchCalendar, fetchActivity, fetchWeeklyKinds } from "./src/graphApi.ts";
import { decide, applyForceState, greetingFor, ownerHour, currentStreak, isBirthday, lastPushedRepo, milestone, isWeekend, season, weeklyDigest } from "./src/state.ts";
import { buildSvg, PALETTES } from "./src/render.ts";
import { buildGraphSvg } from "./src/graphRender.ts";
import { buildIsoSvg, type IsoThemeName } from "./src/isoRender.ts";
import { buildBadgeSvg } from "./src/badgeRender.ts";
import { langsChart, type ChartThemeName } from "./src/charts.ts";
import { readMochiMood, buildMochiHeroSvg } from "./src/mochiHeroRender.ts";
import type { MochiMood } from "./src/mochiTheme.ts";
import type { NekoHeadItem, NekoItem } from "./src/mochiNeko.ts";

const USER = process.env.PET_USER || "knowprasad";
const OUT_DIR = process.env.PET_OUTPUT_DIR || "dist";
const CONTACT = process.env.PET_CONTACT || "";
const ATTRIBUTION = !["0", "false", "no"].includes((process.env.PET_ATTRIBUTION ?? "").toLowerCase());

const VALID_MOODS = new Set<MochiMood>(["napping", "daydreaming", "curious", "focused", "thrilled"]);
const VALID_HEADS = new Set<NekoHeadItem>(["beanie", "nightcap", "party", "witch", "crown", "headphones"]);
const VALID_PROPS = new Set<"matcha" | "yarn" | "petted">(["matcha", "yarn", "petted"]);
const VALID_ITEMS = new Set<NekoItem>([
    "beanie", "nightcap", "party", "witch", "crown", "headphones",
    "pencil", "glasses", "scarf", "matcha", "yarn", "petted",
]);

interface VisitorOverrides {
    visitorHat: NekoHeadItem | null;
    visitorProp: "matcha" | "yarn" | "petted" | null;
    bubbleOverride: string | null;
}

function isWithinWindow(untilIso: unknown, fallbackIso: unknown, nowMs: number, windowMs = 2 * 3600e3): boolean {
    if (typeof untilIso === "string" && untilIso) {
        const untilMs = Date.parse(untilIso);
        if (!Number.isNaN(untilMs)) return untilMs > nowMs;
    }
    if (typeof fallbackIso === "string" && fallbackIso) {
        const ts = Date.parse(fallbackIso);
        if (!Number.isNaN(ts)) return nowMs - ts <= windowMs && ts <= nowMs + 60e3;
    }
    return false;
}

function readInteractionOverrides(filePath: string, now: Date): VisitorOverrides {
    const empty: VisitorOverrides = { visitorHat: null, visitorProp: null, bubbleOverride: null };
    if (!filePath || !existsSync(filePath)) return empty;
    try {
        const raw = JSON.parse(readFileSync(filePath, "utf-8"));
        const care = raw && typeof raw === "object" ? (raw.care ?? raw) : null;
        if (!care || typeof care !== "object") return empty;
        const nowMs = now.getTime();

        let visitorHat: NekoHeadItem | null = null;
        if (typeof care.activeHat === "string" && VALID_HEADS.has(care.activeHat as NekoHeadItem)) {
            if (!care.activeHatUntil || isWithinWindow(care.activeHatUntil, care.lastCareAt, nowMs)) {
                visitorHat = care.activeHat as NekoHeadItem;
            }
        }

        let visitorProp: "matcha" | "yarn" | "petted" | null = null;
        if (
            typeof care.activeProp === "string" &&
            VALID_PROPS.has(care.activeProp as "matcha" | "yarn" | "petted") &&
            isWithinWindow(care.activePropUntil, care.lastCareAt, nowMs)
        ) {
            visitorProp = care.activeProp as "matcha" | "yarn" | "petted";
        }

        let bubbleOverride: string | null = null;
        if (
            typeof care.bubbleOverride === "string" &&
            care.bubbleOverride.trim().length > 0 &&
            isWithinWindow(care.bubbleUntil, care.lastCareAt, nowMs)
        ) {
            bubbleOverride = care.bubbleOverride.trim().slice(0, 48);
        }

        return { visitorHat, visitorProp, bubbleOverride };
    } catch {
        return empty;
    }
}

function parseForceMood(raw: string): MochiMood | "" {
    const val = raw.trim().toLowerCase() as MochiMood;
    return VALID_MOODS.has(val) ? val : "";
}

function parseForceItems(raw: string): NekoItem[] | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const list = trimmed
        .split(",")
        .map((s) => s.trim().toLowerCase() as NekoItem)
        .filter((s) => VALID_ITEMS.has(s));
    return list.length ? list : null;
}

async function main(): Promise<void> {
    const token = process.env.GITHUB_TOKEN || process.env.PET_GITHUB_TOKEN;
    const now = new Date();
    const [events, repos, profile] = await Promise.all([fetchEvents(USER), fetchRepos(USER), fetchProfile(USER)]);
    const langs = await fetchLanguages(USER, repos);
    const [calendar, activity, weeklyKinds] = await Promise.all([
        fetchCalendar(token, USER),
        fetchActivity(token, USER),
        fetchWeeklyKinds(token, USER, now),
    ]);
    const ci = await fetchCiStatus(USER);
    const openIssues = await fetchOpenIssues(USER);
    const catName = process.env.PET_CAT_NAME || "";
    let status = decide(events, {
        lastPush: activity?.lastPush ?? null,
        merged24h: activity?.merged24h ?? 0,
    }, ci, now, catName, {
        openIssues,
        hibernateUntil: process.env.PET_HIBERNATE_UNTIL || "",
    });
    // preview-only override: PET_FORCE_STATE forces any state for
    // screenshots/testing (validation list shared with the preview worker)
    status = applyForceState(status, process.env.PET_FORCE_STATE || "");

    // state.json delta memory: enables milestone reactions (stars/followers).
    // read the previous run's snapshot (committed by the workflow), compare, rewrite.
    const statePath = join(OUT_DIR, "state.json");
    let prev: { stars?: number; followers?: number } = {};
    try {
        if (existsSync(statePath)) prev = JSON.parse(readFileSync(statePath, "utf-8"));
    } catch { /* corrupt state file is not worth dying over */ }
    const stars = repos.reduce((s, r) => s + (r.stargazers_count ?? 0), 0);
    const followers = profile?.followers ?? 0;
    const starMilestone = milestone(prev.stars, stars);
    const followerMilestone = milestone(prev.followers, followers);

    const streak = currentStreak(calendar?.days ?? null);
    const week = weeklyDigest(events, now);
    const labelExtra: string[] = [];
    if (week.pushes || week.merged) labelExtra.push(`${week.pushes} pushes · ${week.merged} prs this week`);
    if (calendar) labelExtra.push(`${calendar.total} contributions this year`);
    if (starMilestone) labelExtra.push(`just hit ${starMilestone} stars!!`);
    if (followerMilestone) labelExtra.push(`just hit ${followerMilestone} followers!!`);

    // scene signals - all derived from real data
    const scene = {
        hackingOn: lastPushedRepo(events) ?? "",
        streakDays: streak,
        birthday: isBirthday(profile?.createdAt, now),
        hour: ownerHour(now),
        accent: process.env.PET_ACCENT || "",
        weekend: isWeekend(now),
        topLang: Object.entries(langs).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "",
        seasonal: season(now),
        touchGrass: streak >= 21,
        confetti: starMilestone !== null || followerMilestone !== null,
        labelExtra,
    };

    const rawStyle = (process.env.PET_STYLE || "pixel").trim().toLowerCase();
    const petStyle = rawStyle === "mochi" || rawStyle === "both" ? rawStyle : "pixel";
    const rawTheme = (process.env.PET_THEME || "primer").trim().toLowerCase();
    const chartTheme: IsoThemeName & ChartThemeName = rawTheme === "mochi" ? "mochi" : "primer";

    const tzRaw = parseInt(process.env.PET_TZ_OFFSET_MINUTES ?? "0", 10);
    const tzOffsetMinutes = Number.isFinite(tzRaw) ? tzRaw : 0;
    const south = (process.env.PET_SOUTH || "").trim().toLowerCase() === "true";
    const forceMood = parseForceMood(process.env.PET_FORCE_MOOD || "");
    const forceItems = parseForceItems(process.env.PET_FORCE_ITEMS || "");
    const needMochiState = petStyle === "mochi" || petStyle === "both" || chartTheme === "mochi";
    const mochiState = needMochiState
        ? readMochiMood(calendar, weeklyKinds, { south, forceMood, now, tzOffsetMinutes })
        : null;
    const isoMeta = mochiState
        ? { mood: mochiState.mood, total: calendar ? calendar.total : undefined, streak }
        : undefined;

    mkdirSync(OUT_DIR, { recursive: true });
    const name = process.env.PET_NAME || profile?.name?.split(" ")[0]?.toLowerCase() || "";
    const greeting = greetingFor(now, name);
    const outputs: Record<string, string> = {
        "pet.svg": buildSvg(status.state, status.caption, "dark", greeting, CONTACT, ATTRIBUTION, scene),
        "pet-light.svg": buildSvg(status.state, status.caption, "light", greeting, CONTACT, ATTRIBUTION, scene),
        "graph.svg": buildGraphSvg(status.state, status.caption, calendar, "dark", ATTRIBUTION),
        "graph-light.svg": buildGraphSvg(status.state, status.caption, calendar, "light", ATTRIBUTION),
        "isocat.svg": buildIsoSvg(status.state, status.caption, calendar, "dark", ATTRIBUTION, chartTheme, isoMeta),
        "isocat-light.svg": buildIsoSvg(status.state, status.caption, calendar, "light", ATTRIBUTION, chartTheme, isoMeta),
        "langs.svg": langsChart(langs, repos.length, PALETTES.dark, undefined, chartTheme),
        "langs-light.svg": langsChart(langs, repos.length, PALETTES.light, undefined, chartTheme),
        "pet-badge.svg": buildBadgeSvg(status.state, status.caption),
    };

    if ((petStyle === "mochi" || petStyle === "both") && mochiState) {
        const visitor = readInteractionOverrides(process.env.PET_INTERACTION_FILE || "", now);
        const heroOpts = {
            name: (process.env.PET_HERO_NAME || process.env.PET_NAME || profile?.name || USER).trim(),
            role: process.env.PET_HERO_ROLE || "",
            fields: process.env.PET_HERO_FIELDS || "",
            south,
            forceMood,
            forceItems,
            visitorHat: visitor.visitorHat,
            visitorProp: visitor.visitorProp,
            bubbleOverride: visitor.bubbleOverride,
            tzOffsetMinutes,
            now,
        };
        outputs["neko-hero.svg"] = buildMochiHeroSvg(mochiState, "dark", heroOpts);
        outputs["neko-hero-light.svg"] = buildMochiHeroSvg(mochiState, "light", heroOpts);
        console.log(`mochi mood=${mochiState.mood} | items=[${mochiState.items.join(",")}] | week=${mochiState.week} | year=${mochiState.year}`);
    }

    for (const [outName, svg] of Object.entries(outputs)) {
        writeFileSync(join(OUT_DIR, outName), svg, "utf-8");
        console.log(`wrote ${OUT_DIR}/${outName} (${svg.length} bytes)`);
    }
    writeFileSync(statePath, JSON.stringify({ stars, followers, updatedAt: now.toISOString() }, null, 2) + "\n", "utf-8");
    console.log(`wrote ${statePath} (stars=${stars} followers=${followers})`);
    console.log(`state=${status.state} | caption='${status.caption}' | apiOk=${status.apiOk} | ci_failed=${ci.failed} | openIssues=${openIssues} | streak=${streak}`);
    console.log(`calendar=${calendar ? calendar.total + " contributions" : "unavailable"} | lastPush=${activity?.lastPush ?? "?"} | events=${events.length} repos=${repos.length} langs=${Object.keys(langs).length}`);
}

main();