import { cva } from "class-variance-authority";

// Lit states override base colors: wrap these in `cn` so that the last class wins.

/** Clickable area of a knob or a button, with its label below. */
export const controlArea = cva(
  "flex min-w-0 flex-col items-center gap-1 rounded-lg outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-ring",
  {
    variants: {
      size: { knob: "p-1.5", button: "w-[4.5rem] p-1" },
    },
  },
);

/** A rubber pad, outlined by the transport state it shows. */
export const padVariants = cva(
  "relative flex h-14 min-w-0 items-end overflow-hidden rounded-md border border-zinc-700 bg-zinc-800 p-1.5 text-left outline-none hover:border-zinc-500 focus-visible:ring-2 focus-visible:ring-ring",
  {
    variants: {
      light: {
        play: "border-emerald-400",
        record: "border-red-500",
        metronome: "border-sky-400",
      },
    },
  },
);

/** The cap of a button: arrows are rectangular, the others round; lit by the transport. */
export const buttonCapVariants = cva(
  "flex items-center justify-center border border-zinc-600 bg-zinc-800 text-xs text-zinc-300 transition-colors",
  {
    variants: {
      shape: { arrow: "h-7 w-11 rounded-md", round: "size-8 rounded-full" },
      pressed: { true: "border-zinc-300 bg-zinc-600" },
      light: {
        play: "border-emerald-400 bg-emerald-500/40 text-emerald-100",
        record: "border-red-500 bg-red-500/40 text-red-100",
        metronome: "border-sky-400 bg-sky-500/40 text-sky-100",
      },
    },
  },
);
