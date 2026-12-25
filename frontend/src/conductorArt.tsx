/** The pieces that make up the bus conductor. All of it is drawn here. */
import type { ReactNode } from "react";

const INK = "#3b2c27";
const SKIN = "#b47a52";
const SHADE = "#9a6341";
const HAIR = "#2f2724";
const KHAKI = "#c2a56f";
const DARK_KHAKI = "#a88a55";
const SAREE = "#8e3b46";
const DARK_SAREE = "#74303a";
const GOLD = "#f2a03d";
const ORANGE = "#e8622c";
const WHITE = "#fffaf0";

export type Point = [x: number, y: number];
export type Mouth = "closed" | "half" | "open" | "smile" | "kind";

type LineProps = { d: string; color?: string; width?: number; fill?: string };

const Line = ({ d, color = INK, width = 3.5, fill = "none" }: LineProps) => (
  <path d={d} fill={fill} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
);

/** A thick rounded line with an outline, used for arms and fingers. */
const Tube = ({ d, width, color = SKIN, edge = 5 }: { d: string; width: number; color?: string; edge?: number }) => (
  <>
    <Line d={d} width={width + edge} />
    <Line d={d} width={width} color={color} />
  </>
);

/** Small orange lines that show sound or movement. */
export const Marks = ({ lines }: { lines: string[] }) => (
  <g className="marks">
    {lines.map((d) => (
      <Line key={d} d={d} color={ORANGE} width={4.5} />
    ))}
  </g>
);

// Hands. Each one starts at the wrist (0, 0) and reaches upwards.

const Palm = () => (
  <Line d="M-9 6C-14 -4 -15 -16 -12 -26Q-6 -31 4 -31Q17 -31 17 -20C17 -10 13 -2 9 6" fill={SKIN} width={3.2} />
);

/** First finger up, three fingers folded, thumb across. */
export const PointingHand = () => (
  <>
    <Tube d="M-7 -22V-56" width={10} edge={6.5} />
    <Palm />
    <path d="M-10.4 -24V-34H-3.6V-24Z" fill={SKIN} />
    {[-2, 4.6, 11.2].map((x) => (
      <rect key={x} x={x} y={-33} width={7} height={17} rx={3.5} fill={SKIN} stroke={INK} strokeWidth={2.4} />
    ))}
    <Tube d="M-9 -6Q-4 -14 7 -14" width={7.5} edge={5.5} />
    <Line d="M-10.5 0Q-10 -5 -7 -8" color={SKIN} width={7} />
  </>
);

/** An open hand with the fingers together, cupped behind the ear. */
export const CuppedHand = () => (
  <>
    <Tube d="M-10 -14Q-19 -20 -20 -30" width={7.5} edge={6.5} />
    {[[-7, -50], [0, -55], [7, -53], [13.5, -46]].map(([x, top]) => (
      <Tube key={x} d={`M${x} -20V${top}`} width={7.6} />
    ))}
    <path d="M-9 6C-14 -4 -14 -14 -10 -22H16C18 -12 13 -2 9 6" fill={SKIN} />
    <Line d="M-9 6C-12 0 -13 -5 -12.5 -9M9 6C14 -2 18 -12 17 -24" width={3.2} />
  </>
);

/** An open palm held out, thumb on top: "please, go ahead". */
export const OfferingHand = () => (
  <g transform="scale(-1 1)">
    <CuppedHand />
  </g>
);

const Whistle = ({ at: [x, y], turn }: { at: Point; turn: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <Line d="M-16 -6H4A10 10 0 1 1 -3 9L-6 3H-16Z" fill="#dfe6e4" width={3} />
    <circle cx={5} cy={4} r={3} fill={INK} />
  </g>
);

/** A closed hand holding up the whistle. */
export const WhistleHand = () => (
  <>
    <Tube d="M0 -6V-14" width={21} edge={6} />
    <Whistle at={[0, -34]} turn={-14} />
    <Line d="M-9 -17q8 -7 17 -1" width={3} />
  </>
);

type ArmProps = {
  shoulder: Point;
  elbow: Point;
  wrist: Point;
  hand?: ReactNode;
  /** Turns the hand at the wrist. */
  handTurn?: number;
  /** Turns the forearm and hand at the elbow, to aim at something. */
  aim?: number;
  className?: string;
};

export function Arm({ shoulder, elbow, wrist, hand, handTurn = 0, aim = 0, className }: ArmProps) {
  const cuff: Point = [
    shoulder[0] + (elbow[0] - shoulder[0]) * 0.8,
    shoulder[1] + (elbow[1] - shoulder[1]) * 0.8,
  ];
  const upper = `M${shoulder}L${elbow}`;
  const fore = `M${elbow}L${wrist}`;
  const turn = { transform: `rotate(${aim}deg)`, transformOrigin: `${elbow[0]}px ${elbow[1]}px` };
  return (
    <>
      <Line d={upper} width={24} />
      <g className="forearm" style={turn}>
        <g className={className} style={{ transformOrigin: `${elbow[0]}px ${elbow[1]}px` }}>
          <Tube d={fore} width={17} edge={7} />
          <g transform={`translate(${wrist}) rotate(${handTurn})`}>{hand}</g>
          <Line d={`M${wrist[0] - 9} ${wrist[1] + 9}q9 5 18 0`} color={GOLD} width={4} />
        </g>
      </g>
      <Line d={upper} width={17} color={SKIN} />
      <Tube d={`M${shoulder}L${cuff}`} width={31} color={KHAKI} edge={7} />
    </>
  );
}

const MOUTHS: Record<Mouth, ReactNode> = {
  closed: <Line d="M147 129Q160 139 173 129" />,
  half: <Line d="M148 128Q160 131 172 128Q170 142 160 142Q150 142 148 128Z" fill="#7a2a2c" width={3} />,
  open: (
    <>
      <Line d="M146 126Q160 130 174 126Q174 149 160 149Q146 149 146 126Z" fill="#7a2a2c" width={3} />
      <path d="M149.5 129Q160 132 170.5 129L169.5 133Q160 136 150.5 133Z" fill={WHITE} />
    </>
  ),
  smile: (
    <>
      <Line d="M142 125Q160 131 178 125Q175 147 160 147Q145 147 142 125Z" fill="#7a2a2c" width={3} />
      <path d="M146 128.5Q160 133 174 128.5L172.5 134Q160 138 147.5 134Z" fill={WHITE} />
    </>
  ),
  kind: <Line d="M144 127Q160 143 176 127" width={3.8} />,
};

const JASMINE: Point[] = [[216, 96], [226, 104], [232, 115], [233, 127], [229, 138], [220, 146]];

type HeadProps = { mouth: Mouth; look?: Point; tilt?: number; brow?: number; laughing?: boolean };

export function Head({ mouth, look = [0, 0], tilt = 0, brow = 0, laughing = false }: HeadProps) {
  return (
    <g transform={`rotate(${tilt} 160 150)`}>
      <ellipse cx={208} cy={122} rx={21} ry={24} fill={HAIR} stroke={INK} strokeWidth={3.5} />
      {JASMINE.map(([x, y]) => (
        <circle key={y} cx={x} cy={y} r={6} fill={WHITE} stroke={INK} strokeWidth={2} />
      ))}
      {[118, 202].map((x) => (
        <g key={x} stroke={INK}>
          <ellipse cx={x} cy={106} rx={8} ry={12} fill={SKIN} strokeWidth={3.5} />
          <circle cx={x} cy={121} r={4.5} fill={GOLD} strokeWidth={2} />
        </g>
      ))}
      <Line d="M119 88C119 52 201 52 201 88C203 130 184 153 160 153C136 153 117 130 119 88Z" fill={SKIN} />
      <Line d="M112 102C104 50 132 28 160 28C188 28 216 50 208 102C203 86 190 74 160 63C130 74 117 86 112 102Z" fill={HAIR} />
      <Line d="M160 30V61" color="#6b5a52" width={2.5} />
      <Line d="M128 66Q134 54 148 45" color="#5b4b44" width={3} />
      {[142, 178].map((x) => {
        const side = x < 160 ? 1 : -1;
        return (
          <g key={x}>
            <Line
              d={`M${x - 11 * side} ${93 - brow}Q${x - 3 * side} ${84 - brow} ${x + 9 * side} ${90 - brow}`}
              color={HAIR}
              width={3.4}
            />
            {laughing ? (
              <Line d={`M${x - 8} 106Q${x} 95 ${x + 8} 106`} width={4} />
            ) : (
              <>
                <Line d={`M${x - 9.5} 103Q${x} 90 ${x + 9.5} 103Q${x} 114 ${x - 9.5} 103Z`} fill={WHITE} width={2} />
                <Line d={`M${x - 10} 103Q${x} 89 ${x + 10} 103`} width={4} />
                <Line d={`M${x - 10 * side} 102l${-4 * side} -4`} width={3} />
                <circle cx={x + look[0]} cy={102.5 + look[1]} r={5.8} fill={INK} />
                <circle cx={x + look[0] + 2} cy={100.5 + look[1]} r={1.7} fill="#ffffff" />
              </>
            )}
          </g>
        );
      })}
      <Line d="M160 104Q156 115 162 117" color={SHADE} width={2.8} />
      <ellipse cx={134} cy={121} rx={8} ry={5} fill="#d0805c" opacity={0.55} />
      <ellipse cx={186} cy={121} rx={8} ry={5} fill="#d0805c" opacity={0.55} />
      <circle cx={160} cy={80} r={4.2} fill="#c23b2e" />
      {MOUTHS[mouth]}
    </g>
  );
}

const PLEATS = [-26, -17, -8, 1, 10, 19];

/** Saree, khaki shirt, ticket bag and whistle. */
export function Body({ whistleInHand }: { whistleInHand: boolean }) {
  return (
    <>
      {/* The pallu comes over her shoulder, under the shirt, and hangs behind her arm */}
      <Line d="M206 214C246 226 268 262 284 420H204Z" fill={SAREE} />
      <Line d="M236 240C254 280 262 340 266 420M224 236C240 280 248 340 250 420" color={DARK_SAREE} width={3} />
      <Line d="M250 236C264 274 272 340 277 420" color={GOLD} width={6} />
      {/* The saree wraps across her, and the front pleats fan out from the waist */}
      <Line d="M98 262L80 420H240L222 262Z" fill={SAREE} />
      <Line d="M102 300Q130 296 146 276M94 332Q128 326 146 292M90 366Q124 356 144 318" color={DARK_SAREE} width={3} />
      <Line d="M134 268H184L206 420H112Z" fill={SAREE} width={3} />
      {PLEATS.map((x) => (
        <Line key={x} d={`M${160 + x * 0.8} 276L${158 + x * 1.75} 420`} color={x % 2 ? DARK_SAREE : GOLD} width={3} />
      ))}
      <Line d="M145 140V178H175V140Z" fill={SKIN} />
      <Line d="M147 152Q160 164 173 152" color={SHADE} width={4} />
      <Line d="M130 168L160 222L190 168Z" fill={SAREE} />
      <path d="M146 172Q160 186 174 172L172 164H148Z" fill={SKIN} />
      <Line
        d="M133 166C114 174 98 180 90 198L97 266Q160 280 223 266L230 198C222 180 206 174 187 166L160 216Z"
        fill={KHAKI}
      />
      <Line d="M160 216V273" color={DARK_KHAKI} width={2.5} />
      <circle cx={166} cy={232} r={2.8} fill={INK} />
      <circle cx={166} cy={256} r={2.8} fill={INK} />
      <Line d="M134 164L119 180L143 208L160 216Z" fill={KHAKI} />
      <Line d="M186 164L201 180L177 208L160 216Z" fill={KHAKI} />
      <Line d="M181 226H211V252Q196 260 181 252Z" fill={KHAKI} width={2.8} />
      <Line d="M180 224H212V233L196 240L180 233Z" fill={DARK_KHAKI} width={2.8} />
      <Line d="M113 226H141V236H113Z" fill={GOLD} width={2.5} />
      <Tube d="M111 180L214 306" width={7} color="#74503a" edge={6} />
      {whistleInHand ? (
        <Line d="M146 176Q170 236 214 210Q246 190 250 140" color={ORANGE} width={3} />
      ) : (
        <>
          <Line d="M146 176Q150 214 158 226Q168 210 174 176" color={ORANGE} width={3} />
          <Whistle at={[162, 236]} turn={20} />
        </>
      )}
      <Line d="M214 300l3 -22 13 2 -2 22Z" fill="#f7d9a0" width={2.5} />
      <Line d="M228 300l5 -17 12 4 -5 16Z" fill="#cfe3da" width={2.5} />
      <Line d="M194 298H252Q256 298 256 303V346Q256 354 248 354H198Q190 354 190 346V303Q190 298 194 298Z" fill="#74503a" />
      <Line d="M190 302H256V318Q223 338 190 318Z" fill="#5d3f2d" />
      <circle cx={223} cy={325} r={4} fill={GOLD} stroke={INK} strokeWidth={2} />
    </>
  );
}

/** Her own hand, closed, resting on her bag or her hip. */
export const RestingHand = ({ turn }: { turn: number }) => (
  <g transform={`rotate(${turn})`}>
    <Tube d="M0 0L-12 6" width={17} edge={7} />
  </g>
);

/** A round arrow that turns above her palm. */
export const AgainArrow = () => (
  <g className="turn" style={{ transformOrigin: "4px 130px" }}>
    <Marks lines={["M22.8 123.2A20 20 0 1 1 7.5 110.3", "M0.8 102.9L7.5 110.3L-1.3 115"]} />
  </g>
);

/** Three moving dots in a cloud beside her head: she is still thinking. */
export const ThoughtBubble = () => (
  <g className="thinking">
    <rect x={-14} y={34} width={104} height={58} rx={29} fill={WHITE} stroke={INK} strokeWidth={4} />
    <circle cx={97} cy={98} r={8} fill={WHITE} stroke={INK} strokeWidth={3.5} />
    <circle cx={109} cy={114} r={4.5} fill={WHITE} stroke={INK} strokeWidth={3} />
    {[12, 38, 64].map((x) => (
      <circle key={x} className="dot" cx={x} cy={63} r={7.5} fill={ORANGE} />
    ))}
  </g>
);
