import type { ReactNode } from "react";

/** Small title above a group of options in a popover. */
export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 px-2 text-[11px] tracking-wide text-muted-foreground uppercase">{children}</p>
  );
}
