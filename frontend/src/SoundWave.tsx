import { useEffect, useRef } from "react";

// Five bars on each side of the mic. The ones next to it move the most.
const BARS = [0.35, 0.55, 0.75, 0.9, 1, 1, 0.9, 0.75, 0.55, 0.35];
let context: AudioContext | null = null;

/** Bars that rise and fall with the learner's voice. It only watches the sound. */
export function SoundWave({ microphone }: { microphone: MediaStream }) {
  const bars = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    context ??= new AudioContext();
    void context.resume();
    const source = context.createMediaStreamSource(microphone);
    const meter = context.createAnalyser();
    meter.fftSize = 512;
    source.connect(meter);
    const samples = new Float32Array(meter.fftSize);
    let level = 0;
    let frame = 0;

    function draw() {
      meter.getFloatTimeDomainData(samples);
      const loudness = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
      // The square root makes quiet speech visible. Falling is slower than rising.
      level = Math.max(Math.min(1, Math.sqrt(loudness) * 2.2), level * 0.88);
      [...(bars.current?.children ?? [])].forEach((bar, number) => {
        const ripple = 0.8 + 0.2 * Math.sin(performance.now() / 90 + number * 1.7);
        const height = 10 + 90 * level * BARS[number] * ripple;
        (bar as HTMLElement).style.height = `${height}%`;
      });
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
    };
  }, [microphone]);

  return (
    <span className="sound-wave" ref={bars} aria-hidden="true">
      {BARS.map((_, number) => (
        <i key={number} />
      ))}
    </span>
  );
}
