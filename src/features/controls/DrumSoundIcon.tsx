import type { ReactNode } from "react";
import { FileAudioIcon, HandIcon } from "lucide-react";
import type { DrumSound } from "@src/features/app/appState";
import { isCustomSound } from "@src/features/controls/controls";
import { cn } from "@src/lib/utils";

/** Side view of a drum shell: top head centred at `y`, body `height` tall. */
function shell(radius: number, y: number, height: number) {
  return (
    <>
      <ellipse cx="12" cy={y} rx={radius} ry="2.5" />
      <path d={`M${12 - radius} ${y}v${height}a${radius} 2.5 0 0 0 ${2 * radius} 0v-${height}`} />
    </>
  );
}

const hiHatStand = <path d="M12 4v18M8 22h8" />;

/** Drawn on a 24 px grid, like the lucide icons they sit next to. */
const DRUM_ICON_SHAPES: Partial<Record<DrumSound, ReactNode>> = {
  kick: (
    <>
      <circle cx="12" cy="11" r="8" />
      <circle cx="12" cy="11" r="3" />
      <path d="m6.5 17-2 5M17.5 17l2 5" />
    </>
  ),
  kick808: (
    <>
      <circle cx="9" cy="12" r="7" />
      <circle cx="9" cy="12" r="2.5" />
      <path d="M18.5 8.5a5 5 0 0 1 0 7M21.5 5.5a9 9 0 0 1 0 13" />
    </>
  ),
  snare: (
    <>
      {shell(8, 11, 6)}
      <path d="M8 13.4v5.4M16 13.4v5.4M7 2.5l4 6M18 3l-5 5.5" />
    </>
  ),
  tightSnare: (
    <>
      {shell(9, 8, 4)}
      <path d="m4 19 2-1.5L8 19l2-1.5 2 1.5 2-1.5 2 1.5 2-1.5 2 1.5" />
    </>
  ),
  rimshot: (
    <>
      {shell(9, 15, 2)}
      <path d="m5 3 14 11" />
    </>
  ),
  closedHat: (
    <>
      {hiHatStand}
      <path d="M3 9.5c3-2.5 15-2.5 18 0M3 9.5c3 2.5 15 2.5 18 0" />
    </>
  ),
  openHat: (
    <>
      {hiHatStand}
      <path d="M3 7.5c3-2.5 15-2.5 18 0M3 12.5c3 2.5 15 2.5 18 0" />
    </>
  ),
  pedalHat: (
    <>
      <path d="M12 4v11" />
      <path d="M3 8.5c3-2.5 15-2.5 18 0M3 8.5c3 2.5 15 2.5 18 0M6 21h12l-5-5h-2z" />
    </>
  ),
  crash: (
    <>
      <path d="M12 9v13M8 22h8M2.5 3 4 4.5M6 1.5v2" />
      <ellipse cx="12" cy="8" rx="9.5" ry="2.2" transform="rotate(-15 12 8)" />
    </>
  ),
  ride: (
    <>
      <path d="M12 12.5v9.5M8 22h8M9.5 8.5a2.5 2 0 0 1 5 0" />
      <ellipse cx="12" cy="10" rx="10" ry="2.5" />
    </>
  ),
  highTom: (
    <>
      {shell(5, 8, 5)}
      <path d="M12 15.5V22" />
    </>
  ),
  midTom: (
    <>
      {shell(7, 7, 7)}
      <path d="M12 16.5V22" />
    </>
  ),
  lowTom: (
    <>
      {shell(8, 5, 11)}
      <path d="m5 17-1 5M19 17l1 5" />
    </>
  ),
  cowbell: <path d="M8 7h8l3 13H5zM10 7V3.5h4V7" />,
  clave: (
    <>
      <rect x="1" y="9" width="17" height="3.5" rx="1.75" transform="rotate(-40 9.5 10.75)" />
      <rect x="6" y="13" width="17" height="3.5" rx="1.75" transform="rotate(-40 14.5 14.75)" />
    </>
  ),
  shaker: (
    <>
      <ellipse cx="14.5" cy="8.5" rx="4.5" ry="6" transform="rotate(40 14.5 8.5)" />
      <path d="m10.6 13.1-5.6 7.4M4.5 9a7 7 0 0 1 2.5-5M2 7.5a10 10 0 0 1 2.5-5" />
    </>
  ),
  tambourine: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="4" r="1.6" />
      <circle cx="20" cy="12" r="1.6" />
      <circle cx="12" cy="20" r="1.6" />
      <circle cx="4" cy="12" r="1.6" />
    </>
  ),
};

/** Picture of a sound: a drawn instrument, or a file for the user's own sounds. */
export function DrumSoundIcon({ sound, className }: { sound: DrumSound; className?: string }) {
  const classes = cn("size-4 shrink-0", className);
  if (isCustomSound(sound)) return <FileAudioIcon className={classes} aria-hidden />;
  if (sound === "clap") return <HandIcon className={classes} aria-hidden />;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={classes}
      aria-hidden
    >
      {DRUM_ICON_SHAPES[sound]}
    </svg>
  );
}
