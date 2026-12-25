// components/mascot/parts.tsx
// The small SVG pieces Dockie is built from. Everything is drawn in the 200 x 210 box.
import type { ReactNode } from "react";
import type { ArmSpec, CheekSpec, Mood, PoseSpec } from "./spec";

export const INK = "#343C4A";
export const SKY = "#B9DDF2";
export const SKY_STRONG = "#7FB9DE";
export const YELLOW = "#FFD36E";
export const PINK = "#F7A8B8";
export const PAPER = "#F3F9FD";

/** Outline weight for body parts, and for face lines. */
export const OUT = 4;
export const FACE = 3.6;

const LX = 80;
const RX = 120;
const EY = 93;

const line = (w: number = FACE) =>
  ({
    stroke: INK,
    strokeWidth: w,
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round",
  }) as const;

/* ------------------------------------------------------------------ */
/* eyes                                                                */
/* ------------------------------------------------------------------ */

function OpenEye({
  cx,
  cy = EY,
  rx = 7.5,
  ry = 9.5,
  hl = 2.8,
  simple,
}: {
  cx: number;
  cy?: number;
  rx?: number;
  ry?: number;
  hl?: number;
  simple: boolean;
}) {
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={INK} />
      <circle cx={cx + 2.8} cy={cy - 4.4} r={hl} fill="#fff" />
      {!simple && <circle cx={cx - 2.4} cy={cy + ry * 0.45} r={hl * 0.5} fill="#fff" opacity="0.85" />}
    </g>
  );
}

function StarShine({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -4.2 Q.8 -.8 4.2 0 Q.8 .8 0 4.2 Q-.8 .8 -4.2 0 Q-.8 -.8 0 -4.2Z"
      fill="#fff"
    />
  );
}

const HEART = "M0 6 C-9 0 -7 -7 -2.6 -6.6 C-1 -6.4 0 -5.2 0 -4.2 C0 -5.2 1 -6.4 2.6 -6.6 C7 -7 9 0 0 6Z";

function Heart({ x, y, s = 1, outline = 2.2 }: { x: number; y: number; s?: number; outline?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d={HEART}
      fill={PINK}
      stroke={INK}
      strokeWidth={outline / s}
      strokeLinejoin="round"
    />
  );
}

const arcUp = (cx: number) => `M${cx - 8} 98 Q${cx} 85 ${cx + 8} 98`;
const arcDown = (cx: number) => `M${cx - 8} 91 Q${cx} 101.5 ${cx + 8} 91`;

type EyeLook = { node: ReactNode; blink: boolean; shift?: string; motion?: string };

function eyeLook(mood: Mood, simple: boolean): EyeLook {
  const both = (f: (cx: number) => ReactNode) => (
    <>
      {f(LX)}
      {f(RX)}
    </>
  );
  switch (mood) {
    case "celebrate":
      return { blink: false, node: <g {...line(4)}>{both((cx) => <path d={arcUp(cx)} />)}</g> };
    case "laughing":
      return { blink: false, node: <g {...line(4.2)}>{both((cx) => <path d={arcUp(cx)} />)}</g> };
    case "relieved":
      return { blink: false, node: <g {...line(3.8)}>{both((cx) => <path d={arcDown(cx)} />)}</g> };
    case "sleepy":
      return {
        blink: false,
        node: (
          <g {...line(3.6)}>
            <path d={`M${LX - 8} 95 Q${LX} 98.5 ${LX + 8} 95`} />
            <path d={`M${RX - 8} 95 Q${RX} 98.5 ${RX + 8} 95`} />
            {!simple && (
              <>
                <path d={`M${LX - 8} 95 L${LX - 11} 97.5`} strokeWidth={2.6} />
                <path d={`M${RX + 8} 95 L${RX + 11} 97.5`} strokeWidth={2.6} />
              </>
            )}
          </g>
        ),
      };
    case "love":
      return {
        blink: false,
        node: (
          <g>
            {both((cx) => (
              <g className="mascot-beat">
                <Heart x={cx} y={EY + 1} s={1.55} outline={2.6} />
                <circle cx={cx + 3.6} cy={EY - 3.2} r={1.8} fill="#fff" />
              </g>
            ))}
          </g>
        ),
      };
    case "wink":
      return {
        blink: true,
        node: (
          <>
            <OpenEye cx={LX} simple={simple} />
            <g {...line(4)}>
              <path d={arcUp(RX)} />
            </g>
          </>
        ),
      };
    case "surprised":
      return {
        blink: true,
        node: both((cx) => (
          <g>
            <circle cx={cx} cy={EY} r={10} fill="#fff" stroke={INK} strokeWidth={3.4} />
            <circle cx={cx + 0.5} cy={EY + 0.8} r={4.6} fill={INK} />
            <circle cx={cx + 2} cy={EY - 1} r={1.6} fill="#fff" />
          </g>
        )),
      };
    case "alarmed":
      return {
        blink: true,
        node: both((cx) => <OpenEye cx={cx} rx={8.5} ry={11} hl={3.2} simple={simple} />),
      };
    case "excited":
      return {
        blink: true,
        node: both((cx) => (
          <g>
            <ellipse cx={cx} cy={EY} rx={8.6} ry={10.6} fill={INK} />
            <StarShine x={cx + 3} y={EY - 4} s={1.1} />
            <circle cx={cx - 3} cy={EY + 5} r={1.7} fill="#fff" opacity="0.9" />
          </g>
        )),
      };
    case "curious":
      return {
        blink: true,
        shift: "translate(2.5 -2.5)",
        motion: "mascot-glance",
        node: both((cx) => <OpenEye cx={cx} rx={8} ry={10.2} hl={3.2} simple={simple} />),
      };
    case "thinking":
      return {
        blink: true,
        shift: "translate(4 -3)",
        node: both((cx) => <OpenEye cx={cx} simple={simple} />),
      };
    case "sad":
      return {
        blink: true,
        node: both((cx) => <OpenEye cx={cx} cy={95} rx={7.8} ry={9.6} hl={3.7} simple={simple} />),
      };
    case "shy":
      return {
        blink: true,
        shift: "translate(-3 2.5)",
        node: both((cx) => <OpenEye cx={cx} rx={7} ry={8.8} hl={2.6} simple={simple} />),
      };
    case "confused":
      return {
        blink: true,
        node: (
          <>
            <OpenEye cx={LX} rx={6.2} ry={7.8} hl={2.3} cy={94} simple={simple} />
            <OpenEye cx={RX} rx={8.4} ry={10.4} hl={3.2} simple={simple} />
          </>
        ),
      };
    case "proud":
      return {
        blink: false,
        node: <g {...line(3.8)}>{both((cx) => <path d={`M${cx - 7.5} 96.5 Q${cx} 88 ${cx + 7.5} 96.5`} />)}</g>,
      };
    case "focused":
      return {
        blink: true,
        motion: "mascot-scan",
        node: both((cx) => (
          <g>
            <path
              d={`M${cx - 7.5} 92.5 H${cx + 7.5} V94 Q${cx + 7.5} 102 ${cx} 102 Q${cx - 7.5} 102 ${cx - 7.5} 94 Z`}
              fill={INK}
              stroke={INK}
              strokeWidth={2}
              strokeLinejoin="round"
            />
            <circle cx={cx + 2.6} cy={96.4} r={1.9} fill="#fff" />
          </g>
        )),
      };
    case "determined":
      return {
        blink: true,
        node: both((cx) => <OpenEye cx={cx} cy={95.5} rx={7.5} ry={8.5} hl={2.6} simple={simple} />),
      };
    case "cool":
      return {
        blink: false,
        node: (
          <g>
            <path d="M92 89.5 H108" {...line(3.5)} />
            <path d="M68 89 L62 86.5 M132 89 L138 86.5" {...line(3)} />
            {both((cx) => (
              <g>
                <rect x={cx - 12.5} y={83} width={25} height={17.5} rx={7.5} fill={INK} />
                <rect x={cx - 9} y={85.4} width={12} height={3} rx={1.5} fill="#fff" opacity="0.28" />
                <path d={`M${cx + 3} 97 L${cx + 8} 90`} stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity="0.6" />
              </g>
            ))}
          </g>
        ),
      };
    case "approve":
    case "worried":
    case "happy":
    default:
      return { blink: true, node: both((cx) => <OpenEye cx={cx} simple={simple} />) };
  }
}

export function Eyes({ mood, simple }: { mood: Mood; simple: boolean }) {
  const look = eyeLook(mood, simple);
  const inner = look.blink ? <g className="mascot-eyes">{look.node}</g> : look.node;
  const moved = look.motion ? <g className={look.motion}>{inner}</g> : inner;
  return look.shift ? <g transform={look.shift}>{moved}</g> : moved;
}

/* ------------------------------------------------------------------ */
/* brows                                                               */
/* ------------------------------------------------------------------ */

const BROWS: Record<Mood, [string, string]> = {
  happy: ["M71 80 Q80 75 89 79", "M111 79 Q120 75 129 80"],
  celebrate: ["M70 78 Q80 70 90 76", "M110 76 Q120 70 130 78"],
  worried: ["M68 83 Q78 80 90 73", "M110 73 Q122 80 132 83"],
  alarmed: ["M70 76 Q80 67 90 74", "M110 74 Q120 67 130 76"],
  thinking: ["M70 77 L90 77", "M110 73 Q120 66 130 72"],
  love: ["M71 78 Q79 72 88 77", "M112 77 Q121 72 129 78"],
  wink: ["M70 77 Q80 70 90 76", "M111 80 Q120 77 129 81"],
  surprised: ["M69 72 Q80 62 91 70", "M109 70 Q120 62 131 72"],
  curious: ["M70 78 Q80 74 90 78", "M110 70 Q120 64 130 71"],
  sad: ["M67 85 Q78 82 90 77", "M110 77 Q122 82 133 85"],
  sleepy: ["M71 85 Q80 83 89 85", "M111 85 Q120 83 129 85"],
  proud: ["M70 76 Q80 71 90 75", "M110 75 Q120 71 130 76"],
  cool: ["M69 80 Q80 74 91 78", "M109 78 Q120 74 131 80"],
  focused: ["M69 80 L90 82", "M110 82 L131 80"],
  confused: ["M70 76 Q80 70 90 76", "M110 75 L130 80"],
  shy: ["M70 82 Q80 78 89 77", "M111 77 Q120 78 130 82"],
  laughing: ["M70 78 Q80 70 90 76", "M110 76 Q120 70 130 78"],
  determined: ["M68 76 L90 83", "M110 83 L132 76"],
  relieved: ["M71 77 Q80 72 89 77", "M111 77 Q120 72 129 77"],
  excited: ["M70 76 Q80 68 90 74", "M110 74 Q120 68 130 76"],
  approve: ["M70 77 Q80 71 90 76", "M111 79 Q120 76 129 80"],
};

export function Brows({ mood }: { mood: Mood }) {
  const [l, r] = BROWS[mood];
  const w = mood === "determined" ? 4.2 : 3.4;
  return (
    <g {...line(w)}>
      <path d={l} />
      <path d={r} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* mouths                                                              */
/* ------------------------------------------------------------------ */

const TONGUE = "#F58EA0";

export function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case "celebrate":
      return (
        <g>
          <path d="M87 108 Q100 138 113 108 Z" fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <ellipse cx={100} cy={118.6} rx={6.5} ry={3.8} fill={TONGUE} />
        </g>
      );
    case "excited":
      return (
        <g>
          <path d="M85 108 Q100 140 115 108 Z" fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <path d="M88.6 109.6 H111.4 Q110.6 115 100 115 Q89.4 115 88.6 109.6Z" fill="#fff" />
          <ellipse cx={100} cy={120} rx={6} ry={3.4} fill={TONGUE} />
        </g>
      );
    case "laughing":
      return (
        <g>
          <path d="M84 106 Q100 142 116 106 Z" fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <path d="M87.4 107.6 H112.6 Q111.6 114 100 114 Q88.4 114 87.4 107.6Z" fill="#fff" />
          <ellipse cx={100} cy={120} rx={7} ry={3.6} fill={TONGUE} />
        </g>
      );
    case "worried":
      return <path d="M91 122 Q100 113 109 122" {...line()} />;
    case "alarmed":
      return <ellipse cx={100} cy={120} rx={6} ry={8} fill={INK} />;
    case "surprised":
      return <ellipse cx={100} cy={119} rx={4.6} ry={6} fill={INK} />;
    case "thinking":
      return <path d="M92 119 Q99 122 108 116" {...line()} />;
    case "love":
      return <path d="M92 113 Q96 118.5 100 113 Q104 118.5 108 113" {...line(3.4)} />;
    case "wink":
      return (
        <g>
          <path
            d="M100.5 118 V121 Q100.5 127.5 106 127.5 Q111.5 127.5 111.5 121 V112.8 Z"
            fill={TONGUE}
            stroke={INK}
            strokeWidth={2.6}
            strokeLinejoin="round"
          />
          <path d="M88 112 Q100 124 112 112" {...line()} />
        </g>
      );
    case "curious":
      return <path d="M95 117.5 Q100 124 105 117.5 Q100 113.5 95 117.5 Z" fill={INK} stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />;
    case "sad":
      return <path d="M89 125 Q100 112 111 125" {...line()} />;
    case "sleepy":
      return (
        <ellipse className="mascot-breath" cx={100} cy={118.5} rx={4.2} ry={5} fill={INK} />
      );
    case "proud":
      return <path d="M85 110 Q100 128 115 109" {...line()} />;
    case "cool":
      return <path d="M91 116 Q101 120 112 111.5" {...line()} />;
    case "focused":
      return <path d="M93 118 Q100 119.6 107 116.6" {...line()} />;
    case "confused":
      return <path d="M89 119 Q94.5 113 100 119 T111 119" {...line()} />;
    case "shy":
      return <path d="M95 117.5 Q99 122 104.5 116.5" {...line(3.4)} />;
    case "determined":
      return (
        <g>
          <rect x={87} y={111} width={26} height={12.5} rx={5} fill="#fff" stroke={INK} strokeWidth={3.2} />
          <path d="M93.5 111.6 V122.9 M100 111.6 V122.9 M106.5 111.6 V122.9 M87.6 117.2 H112.4" stroke={INK} strokeWidth={2} strokeLinecap="round" />
        </g>
      );
    case "relieved":
      return <path d="M91 113 Q100 121.5 109 113" {...line()} />;
    case "approve":
      return <path d="M88 112 Q101 126 113 111" {...line()} />;
    case "happy":
    default:
      return <path d="M88 112 Q100 125 112 112" {...line()} />;
  }
}

/* ------------------------------------------------------------------ */
/* cheeks                                                              */
/* ------------------------------------------------------------------ */

export function Cheeks({ spec, simple }: { spec: CheekSpec; simple: boolean }) {
  const y = 108 + (spec.dy ?? 0);
  const rrx = spec.rx - (spec.asym ?? 0);
  return (
    <g>
      <ellipse cx={63} cy={y} rx={spec.rx} ry={spec.ry} fill={PINK} opacity={spec.op} />
      <ellipse cx={137} cy={y} rx={rrx} ry={spec.ry} fill={PINK} opacity={spec.op} />
      {spec.extra === "hatch" && !simple && (
        <g stroke="#fff" strokeWidth={1.7} strokeLinecap="round" opacity="0.85">
          <path d="M57 105 L60 111 M62 104 L65 110 M67 105 L70 111" />
          <path d="M130 105 L133 111 M135 104 L138 110 M140 105 L143 111" />
        </g>
      )}
      {spec.extra === "dimple" && !simple && (
        <g stroke={INK} strokeWidth={2} strokeLinecap="round" opacity="0.55" fill="none">
          <path d="M116 108.6 Q118.6 111 117 114" />
        </g>
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* small effects                                                       */
/* ------------------------------------------------------------------ */

export function Sparkle({ x, y, delay, s = 1 }: { x: number; y: number; delay: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        className="mascot-sparkle"
        style={{ animationDelay: `${delay}s` }}
        d="M0 -8 Q1.6 -1.6 8 0 Q1.6 1.6 0 8 Q-1.6 1.6 -8 0 Q-1.6 -1.6 0 -8Z"
        fill={YELLOW}
        stroke={INK}
        strokeWidth={1.4 / s}
        strokeLinejoin="round"
      />
    </g>
  );
}

function Drop({ x, y, s = 1, cls, delay = 0 }: { x: number; y: number; s?: number; cls: string; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={cls} style={{ animationDelay: `${delay}s` }}>
        <path d="M0 -8 Q6 1 0 6 Q-6 1 0 -8Z" fill={SKY} stroke={INK} strokeWidth={2.4 / s} strokeLinejoin="round" />
        <circle cx={-1.8} cy={1} r={1.2} fill="#fff" />
      </g>
    </g>
  );
}

function Zed({ x, y, s, delay }: { x: number; y: number; s: number; delay: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="mascot-float-up" style={{ animationDelay: `${delay}s` }}>
        <path d="M-5 -5 H5 L-5 5 H5" {...line(3.2 / s)} />
      </g>
    </g>
  );
}

function FloatHeart({ x, y, s, delay }: { x: number; y: number; s: number; delay: number }) {
  return (
    <g>
      <g className="mascot-float-up" style={{ animationDelay: `${delay}s` }}>
        <Heart x={x} y={y} s={s} />
      </g>
    </g>
  );
}

export function Fx({ mood }: { mood: Mood }) {
  switch (mood) {
    case "celebrate":
    case "excited":
      return (
        <g>
          <Sparkle x={18} y={112} delay={0} />
          <Sparkle x={184} y={114} delay={0.4} />
          <Sparkle x={38} y={22} delay={0.8} />
          <Sparkle x={170} y={18} delay={1.1} />
        </g>
      );
    case "love":
      return (
        <g>
          <FloatHeart x={160} y={40} s={1.15} delay={0} />
          <FloatHeart x={178} y={28} s={0.9} delay={0.9} />
          <FloatHeart x={184} y={52} s={0.8} delay={1.7} />
        </g>
      );
    case "worried":
      return <Drop x={38} y={68} cls="mascot-sweat" />;
    case "alarmed":
      return <Drop x={38} y={66} s={1.1} cls="mascot-sweat mascot-sweat-fast" />;
    case "relieved":
      return (
        <g>
          <Drop x={160} y={70} s={0.9} cls="mascot-sweat" />
          <g className="mascot-puff" {...line(2.6)} opacity="0.55">
            <path d="M118 117 q6 -2 12 0" />
            <path d="M120 124 q5 -1 10 1" />
          </g>
        </g>
      );
    case "sleepy":
      return (
        <g>
          <Zed x={152} y={56} s={0.75} delay={0} />
          <Zed x={166} y={40} s={1} delay={0.9} />
          <Zed x={181} y={22} s={1.3} delay={1.8} />
        </g>
      );
    case "confused":
      return (
        <g transform="translate(166 40) scale(1.25)">
          <g className="mascot-qmark">
            <path d="M-5 -7 Q-5 -14 1 -14 Q8 -14 8 -8 Q8 -3 2 -1 Q0 0 0 4" {...line(3.2)} />
            <circle cx={0} cy={10} r={2.2} fill={INK} />
          </g>
        </g>
      );
    case "surprised":
      return (
        <g {...line(3.2)} className="mascot-burst">
          <path d="M146 30 L153 21" />
          <path d="M156 44 L166 40" />
          <path d="M138 20 L140 9" />
          <path d="M46 38 L37 31" />
          <path d="M40 54 L29 52" />
        </g>
      );
    case "approve":
      return (
        <g transform="translate(166 44)">
          <g className="mascot-pop">
            <circle r={11} fill={YELLOW} stroke={INK} strokeWidth={3} />
            <path d="M-5 0 L-1.5 4 L5.5 -4.5" {...line(3.2)} />
          </g>
        </g>
      );
    case "sad":
      return <Drop x={72} y={110} s={0.85} cls="mascot-tear" />;
    case "laughing":
      return (
        <g>
          <Drop x={62} y={92} s={0.8} cls="mascot-tear-out-l" />
          <Drop x={138} y={92} s={0.8} cls="mascot-tear-out-r" />
        </g>
      );
    case "cool":
      return <Sparkle x={74} y={86} delay={0.5} s={0.7} />;
    case "proud":
      return (
        <g>
          <Sparkle x={24} y={64} delay={0} s={0.8} />
          <Sparkle x={176} y={56} delay={0.7} s={0.8} />
        </g>
      );
    case "wink":
      return <Sparkle x={138} y={80} delay={0.2} s={0.75} />;
    case "thinking":
      return (
        <g fill="#fff" stroke={INK} strokeWidth={2.5}>
          <circle className="mascot-dot-seq" cx={168} cy={42} r={3.5} />
          <circle className="mascot-dot-seq" style={{ animationDelay: "0.25s" }} cx={178} cy={29} r={5} />
          <circle className="mascot-dot-seq" style={{ animationDelay: "0.5s" }} cx={189} cy={14} r={6.5} />
        </g>
      );
    case "focused":
      return (
        <g fill={SKY_STRONG} stroke={INK} strokeWidth={2}>
          <circle className="mascot-dot-seq" cx={162} cy={34} r={3.2} />
          <circle className="mascot-dot-seq" style={{ animationDelay: "0.2s" }} cx={172} cy={34} r={3.2} />
          <circle className="mascot-dot-seq" style={{ animationDelay: "0.4s" }} cx={182} cy={34} r={3.2} />
        </g>
      );
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* arms, hands, props                                                  */
/* ------------------------------------------------------------------ */

function Hand({ arm }: { arm: ArmSpec }) {
  const [hx, hy] = arm.hand;
  return (
    <g>
      {arm.kind === "thumb" && (
        <rect x={hx - 4} y={hy - 21} width={8} height={16} rx={4} fill={SKY} stroke={INK} strokeWidth={3.2} />
      )}
      {arm.kind === "point" && (
        <rect x={hx + 2} y={hy - 4} width={20} height={8} rx={4} fill={SKY} stroke={INK} strokeWidth={3.2} />
      )}
      <circle cx={hx} cy={hy} r={9.5} fill={SKY} stroke={INK} strokeWidth={3.5} />
      <circle cx={hx - 3} cy={hy - 3} r={2.4} fill="#fff" opacity="0.75" />
    </g>
  );
}

export function Limb({ arm }: { arm: ArmSpec }) {
  return (
    <g>
      <path d={arm.d} fill="none" stroke={INK} strokeWidth={15} strokeLinecap="round" />
      <path d={arm.d} fill="none" stroke={SKY} strokeWidth={8} strokeLinecap="round" />
      <Hand arm={arm} />
    </g>
  );
}

function Document() {
  return (
    <g transform="rotate(8 27 -10)">
      <path
        d="M10 -34 H31 L43 -22 V8 a5 5 0 0 1 -5 5 H15 a5 5 0 0 1 -5 -5 Z"
        fill="#fff"
        stroke={INK}
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      <path d="M31 -34 L43 -22 H35 a4 4 0 0 1 -4 -4 Z" fill={SKY} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <path d="M16 -14 H34 M16 -6 H34 M16 2 H26" stroke={SKY_STRONG} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

function ShieldProp() {
  return (
    <g>
      <path
        d="M100 128 L121 134 V148 Q121 162 100 169 Q79 162 79 148 V134 Z"
        fill={SKY_STRONG}
        stroke={INK}
        strokeWidth={3.5}
        strokeLinejoin="round"
      />
      <path d="M86 138 V148 Q86 155 92 160" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" opacity="0.6" />
      <path d="M92 148 L98 154 L109 142" {...line(3.6)} stroke="#fff" />
    </g>
  );
}

const SHOULDER_L = "translate(51 118) scale(-1 1)";
const SHOULDER_R = "translate(149 118)";

/** Arms and held props, drawn in front of the body. */
export function Arms({ pose }: { pose: PoseSpec }) {
  return (
    <>
      {pose.prop === "shield" && <ShieldProp />}
      <g transform={SHOULDER_L}>
        <g className={pose.l.anim}>
          <Limb arm={pose.l} />
        </g>
      </g>
      <g transform={SHOULDER_R}>
        {pose.prop === "document" && <Document />}
        <g className={pose.r.anim}>
          <Limb arm={pose.r} />
        </g>
      </g>
    </>
  );
}
