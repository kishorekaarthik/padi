/** The roadside picture behind the bus board. All of it is drawn here. */

/** Leaves on one side of a palm, from the top one down. The other side mirrors them. */
const FRONDS = [-58, -30, -4, 24, 52];

type PalmProps = { x: number; y: number; height: number; lean: number; size: number };

function Palm({ x, y, height, lean, size }: PalmProps) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        className="trunk"
        d={`M-4 0Q-3 ${-height / 2} ${lean - 2} ${-height}h4Q4 ${-height / 2} 5 0Z`}
      />
      <g transform={`translate(${lean} ${-height}) scale(${size})`}>
        {[1, -1].map((side) =>
          FRONDS.map((angle, number) => (
            <path
              key={`${side} ${angle}`}
              className={number % 2 ? "frond" : "frond dark"}
              d="M0 0C18 -30 58 -30 84 14C56 -8 28 -6 0 6Z"
              transform={`scale(${side} 1) rotate(${angle})`}
            />
          )),
        )}
        <circle className="coconut" cx="-7" cy="8" r="7" />
        <circle className="coconut" cx="7" cy="9" r="7" />
      </g>
    </g>
  );
}

export function Scene() {
  return (
    <svg className="scene-art" viewBox="0 0 390 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle className="sun" cx="212" cy="132" r="36" />
      <path className="hill far" d="M0 430Q70 330 160 390T330 360Q370 350 390 372V600H0Z" />
      <path className="hill" d="M0 470Q90 400 190 446T390 424V600H0Z" />
      <g className="palms">
        <Palm x={124} y={504} height={346} lean={-22} size={0.52} />
        <Palm x={246} y={502} height={336} lean={26} size={0.45} />
      </g>
      <path className="verge" d="M0 500Q190 478 390 500V600H0Z" />
      <path className="road" d="M0 546H390V600H0Z" />
      <path className="road-edge" d="M0 546H390" />
      <path className="road-line" d="M-10 574H400" />
    </svg>
  );
}

type Flower = { x: number; y: number; deep: boolean };

/** Flowers along three hanging loops. */
const FLOWERS: Flower[] = Array.from({ length: 31 }, (_, number) => {
  const along = number / 10; // each loop is 1 long
  const inLoop = along % 1;
  return {
    x: 10 + along * 100,
    y: 12 + 4 * 24 * inLoop * (1 - inLoop),
    deep: number % 2 === 0,
  };
});

/** A marigold garland that drops along the top of the board. */
export function Garland() {
  return (
    <svg className="garland" viewBox="0 0 320 64" role="img" aria-label="Well read">
      {FLOWERS.map(({ x, y, deep }) => (
        <g key={x} className={deep ? "marigold deep" : "marigold"} transform={`translate(${x} ${y})`}>
          <circle className="outer" r="7.5" />
          <circle className="inner" r="4" />
        </g>
      ))}
      {[10, 110, 210, 310].map((x) => (
        <path key={x} className="leaf" d={`M${x} 16q8 14 0 30q-8 -16 0 -30Z`} />
      ))}
    </svg>
  );
}

/** For the start screen: a board with some writing, seen through a camera. */
export const BoardInViewfinder = () => (
  <div className="stand">
    <div className="post" />
    <div className="post right" />
    <div className="board-face">
      <svg className="viewfinder" viewBox="0 0 240 110" aria-hidden="true">
        <path className="writing" d="M52 40h60M130 40h58M52 70h34M104 70h84" />
        <path className="corners" d="M8 30V8h24M208 8h24v22M232 80v22h-24M32 102H8V80" />
      </svg>
    </div>
  </div>
);
