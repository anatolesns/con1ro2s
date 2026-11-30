import { cn } from "@src/lib/utils";
import { useMidiStore } from "@src/features/midi/useMidiStore";
import { noteName, type KeyLayout } from "@src/features/keyboard/keyLayout";

type PianoKeyProps = {
  layout: KeyLayout;
  whiteKeyWidth: number;
  whiteKeyHeight: number;
  blackKeyHeight: number;
};

export function PianoKey({ layout, whiteKeyWidth, whiteKeyHeight, blackKeyHeight }: PianoKeyProps) {
  const velocity = useMidiStore((state) => state.velocities[layout.note]);
  const pressed = velocity > 0;
  const x = layout.x * whiteKeyWidth;
  const width = layout.width * whiteKeyWidth;
  const height = layout.black ? blackKeyHeight : whiteKeyHeight;
  const showLabel = !layout.black && layout.note % 12 === 0;

  return (
    <g>
      <rect
        x={x}
        y={0}
        width={width}
        height={height}
        rx={layout.black ? 2 : 3}
        className={cn(
          "stroke-zinc-800 transition-[fill] duration-75",
          layout.black ? "fill-zinc-900" : "fill-zinc-100",
          pressed && (layout.black ? "fill-sky-500" : "fill-sky-300"),
        )}
        style={pressed ? { fillOpacity: 0.55 + (0.45 * velocity) / 127 } : undefined}
      />
      {showLabel && (
        <text
          x={x + width / 2}
          y={height - 8}
          textAnchor="middle"
          className="pointer-events-none fill-zinc-500 text-[9px] select-none"
        >
          {noteName(layout.note)}
        </text>
      )}
    </g>
  );
}
