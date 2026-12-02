import { cva } from "class-variance-authority";

/** Transport toggle when on; hover keeps the color (the outline button would grey it). */
export const toggleOn = cva("", {
  variants: {
    tone: {
      record:
        "border-red-500 bg-red-500/20 text-red-400 hover:bg-red-500/30 hover:text-red-400 dark:border-red-500 dark:bg-red-500/20 dark:hover:bg-red-500/30",
      metronome:
        "border-sky-400 bg-sky-400/20 text-sky-300 hover:bg-sky-400/30 hover:text-sky-300 dark:border-sky-400 dark:bg-sky-400/20 dark:hover:bg-sky-400/30",
    },
  },
});

/** A step of the grid: beats alternate shades, like the step groups of a TR. */
export const stepVariants = cva(
  "relative h-6 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
  {
    variants: {
      filled: { true: "", false: "" },
      evenBeat: { true: "", false: "" },
      underPlayhead: { true: "", false: "" },
    },
    // One background per case, so that no class has to win over another.
    compoundVariants: [
      { filled: true, underPlayhead: false, className: "bg-sky-400" },
      { filled: true, underPlayhead: true, className: "bg-sky-200" },
      { filled: false, underPlayhead: true, className: "bg-zinc-500" },
      { filled: false, underPlayhead: false, evenBeat: true, className: "bg-zinc-700/70" },
      { filled: false, underPlayhead: false, evenBeat: false, className: "bg-zinc-800" },
    ],
  },
);
