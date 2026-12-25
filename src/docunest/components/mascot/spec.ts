// components/mascot/spec.ts
// Plain data for Dockie: the list of moods and poses, and small lookup tables.
// No React in here, so it is easy to read and to test.

export const MOODS = [
  // original moods (kept)
  "happy",
  "celebrate",
  "worried",
  "alarmed",
  "thinking",
  // new moods
  "love",
  "wink",
  "surprised",
  "curious",
  "sad",
  "sleepy",
  "proud",
  "cool",
  "focused",
  "confused",
  "shy",
  "laughing",
  "determined",
  "relieved",
  "excited",
  "approve",
] as const;

/** Facial expression. */
export type Mood = (typeof MOODS)[number];

export const POSES = [
  // original poses (kept)
  "rest",
  "wave",
  "point",
  "cheer",
  "think",
  "alarm",
  // new poses
  "thumbs-up",
  "shrug",
  "hold-document",
  "think-chin",
  "clap",
  "shield",
] as const;

/** Arm / body pose. */
export type Pose = (typeof POSES)[number];

/** The arm pose used when only a mood is given. */
export const DEFAULT_POSE: Record<Mood, Pose> = {
  happy: "rest",
  celebrate: "cheer",
  worried: "rest",
  alarmed: "alarm",
  thinking: "think",
  love: "rest",
  wink: "rest",
  surprised: "rest",
  curious: "rest",
  sad: "rest",
  sleepy: "rest",
  proud: "rest",
  cool: "rest",
  focused: "rest",
  confused: "shrug",
  shy: "rest",
  laughing: "rest",
  determined: "rest",
  relieved: "rest",
  excited: "cheer",
  approve: "thumbs-up",
};

export function isMood(v: unknown): v is Mood {
  return typeof v === "string" && (MOODS as readonly string[]).includes(v);
}
export function isPose(v: unknown): v is Pose {
  return typeof v === "string" && (POSES as readonly string[]).includes(v);
}

/* ---------------- cheeks ---------------- */

export type CheekSpec = {
  rx: number;
  ry: number;
  /** opacity 0..1 */
  op: number;
  /** vertical shift */
  dy?: number;
  /** the right cheek is this much smaller (confused) */
  asym?: number;
  extra?: "hatch" | "dimple";
};

export const CHEEKS: Record<Mood, CheekSpec> = {
  happy: { rx: 8, ry: 5, op: 0.7 },
  celebrate: { rx: 9, ry: 5.6, op: 0.95 },
  worried: { rx: 7, ry: 4.4, op: 0.4 },
  alarmed: { rx: 6.2, ry: 3.8, op: 0.25 },
  thinking: { rx: 7.5, ry: 4.8, op: 0.55 },
  love: { rx: 9.5, ry: 6, op: 1 },
  wink: { rx: 8.5, ry: 5.4, op: 0.85 },
  surprised: { rx: 6, ry: 3.8, op: 0.32 },
  curious: { rx: 7.5, ry: 4.8, op: 0.6 },
  sad: { rx: 7, ry: 4.2, op: 0.38, dy: 3 },
  sleepy: { rx: 8.5, ry: 5.2, op: 0.5, dy: 2 },
  proud: { rx: 8.5, ry: 5.4, op: 0.85, extra: "dimple" },
  cool: { rx: 5.5, ry: 3.6, op: 0.4 },
  focused: { rx: 6.5, ry: 3.8, op: 0.4 },
  confused: { rx: 7.2, ry: 4.6, op: 0.5, asym: 1.8 },
  shy: { rx: 10, ry: 6.4, op: 1, extra: "hatch" },
  laughing: { rx: 9.5, ry: 6, op: 0.95 },
  determined: { rx: 6.2, ry: 3.8, op: 0.4 },
  relieved: { rx: 8.5, ry: 5.2, op: 0.6 },
  excited: { rx: 9.2, ry: 5.8, op: 0.95 },
  approve: { rx: 8, ry: 5, op: 0.7, extra: "dimple" },
};

/* ---------------- antenna + body rhythm ---------------- */

export type AntennaSpec = {
  /** static lean in degrees (positive = droops to the right) */
  tilt: number;
  bulb: string;
  /** glow ring opacity */
  glow: number;
};

const YELLOW = "#FFD36E";
const PINK = "#F7A8B8";

export const ANTENNA: Record<Mood, AntennaSpec> = {
  happy: { tilt: 0, bulb: YELLOW, glow: 0.35 },
  celebrate: { tilt: -4, bulb: YELLOW, glow: 0.6 },
  worried: { tilt: 8, bulb: YELLOW, glow: 0.2 },
  alarmed: { tilt: -6, bulb: PINK, glow: 0.6 },
  thinking: { tilt: 3, bulb: YELLOW, glow: 0.45 },
  love: { tilt: 0, bulb: PINK, glow: 0.5 },
  wink: { tilt: -3, bulb: YELLOW, glow: 0.4 },
  surprised: { tilt: -8, bulb: YELLOW, glow: 0.6 },
  curious: { tilt: 6, bulb: YELLOW, glow: 0.5 },
  sad: { tilt: 18, bulb: YELLOW, glow: 0.1 },
  sleepy: { tilt: 24, bulb: YELLOW, glow: 0.06 },
  proud: { tilt: -3, bulb: YELLOW, glow: 0.5 },
  cool: { tilt: 0, bulb: YELLOW, glow: 0.35 },
  focused: { tilt: 0, bulb: YELLOW, glow: 0.55 },
  confused: { tilt: 10, bulb: YELLOW, glow: 0.3 },
  shy: { tilt: 6, bulb: PINK, glow: 0.3 },
  laughing: { tilt: -2, bulb: YELLOW, glow: 0.5 },
  determined: { tilt: -4, bulb: YELLOW, glow: 0.55 },
  relieved: { tilt: 4, bulb: YELLOW, glow: 0.3 },
  excited: { tilt: -4, bulb: YELLOW, glow: 0.65 },
  approve: { tilt: -2, bulb: YELLOW, glow: 0.45 },
};

/** Bob length in seconds and height in px: calm for sleepy, bouncy for excited. */
export const BOB: Partial<Record<Mood, { dur: number; amp: number }>> = {
  sleepy: { dur: 5, amp: 1.6 },
  sad: { dur: 4.4, amp: 1.2 },
  celebrate: { dur: 1.5, amp: 3.4 },
  excited: { dur: 1.3, amp: 3.6 },
  laughing: { dur: 1.2, amp: 2.4 },
  determined: { dur: 2.6, amp: 2 },
};

/* ---------------- poses ---------------- */

export type HandKind = "mitten" | "thumb" | "point";

/** An arm drawn from the shoulder (0,0). x grows outward from the body. */
export type ArmSpec = {
  d: string;
  hand: [number, number];
  kind?: HandKind;
  /** css class on the arm group (motion) */
  anim?: string;
};

export type PoseSpec = {
  r: ArmSpec;
  l: ArmSpec;
  /** a prop held in the hand, drawn behind the hands */
  prop?: "document" | "shield";
};

const REST: ArmSpec = { d: "M0 0 Q15 10 13 30", hand: [13, 32] };
const CHEER: ArmSpec = { d: "M0 0 Q24 -10 22 -36", hand: [22, -40] };
const ALARM: ArmSpec = { d: "M0 0 Q12 -10 -6 -22", hand: [-7, -23] };

export const POSE_SPECS: Record<Pose, PoseSpec> = {
  rest: { r: REST, l: REST },
  wave: {
    r: { d: "M0 0 Q22 -4 25 -28", hand: [25, -32], anim: "mascot-arm-wave" },
    l: REST,
  },
  point: {
    r: { d: "M0 0 Q18 -2 28 -10", hand: [29, -11], kind: "point", anim: "mascot-arm-point" },
    l: REST,
  },
  cheer: {
    r: { ...CHEER, anim: "mascot-arm-cheer" },
    l: { ...CHEER, anim: "mascot-arm-cheer mascot-arm-cheer-b" },
  },
  think: { r: { d: "M0 0 Q-6 20 -24 14", hand: [-26, 14] }, l: REST },
  alarm: { r: ALARM, l: ALARM },
  "thumbs-up": {
    r: { d: "M0 0 Q20 0 27 -18", hand: [28, -22], kind: "thumb", anim: "mascot-arm-nod" },
    l: REST,
  },
  shrug: {
    r: { d: "M0 0 Q16 6 27 -8", hand: [29, -11], anim: "mascot-arm-shrug" },
    l: { d: "M0 0 Q16 6 27 -8", hand: [29, -11], anim: "mascot-arm-shrug" },
  },
  "hold-document": {
    r: { d: "M0 0 Q12 10 22 4", hand: [23, 3] },
    l: REST,
    prop: "document",
  },
  "think-chin": {
    r: { d: "M0 0 Q-8 22 -35 13", hand: [-35, 13] },
    l: REST,
  },
  clap: {
    r: { d: "M0 0 Q-16 16 -46 25", hand: [-47, 26], anim: "mascot-arm-clap" },
    l: { d: "M0 0 Q-16 16 -46 25", hand: [-47, 26], anim: "mascot-arm-clap" },
  },
  shield: {
    r: { d: "M0 0 Q-6 30 -28 28", hand: [-28, 28] },
    l: { d: "M0 0 Q-6 30 -28 28", hand: [-28, 28] },
    prop: "shield",
  },
};
