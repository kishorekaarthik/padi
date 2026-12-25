const PETALS = [0, 45, 90, 135, 180, 225, 270, 315];

/** One marigold for each word the learner knows. No number and no text. */
export function Marigolds({ count }: { count: number }) {
  return (
    <span className={count > 16 ? "marigolds many" : "marigolds"} aria-hidden="true">
      {Array.from({ length: count }, (_, number) => (
        <svg key={number} className={number % 2 ? "marigold" : "marigold deep"} viewBox="-12 -12 24 24">
          {PETALS.map((angle) => (
            <circle key={angle} className="outer" cy="-6.5" r="4.3" transform={`rotate(${angle})`} />
          ))}
          <circle className="inner" r="5" />
        </svg>
      ))}
    </span>
  );
}
