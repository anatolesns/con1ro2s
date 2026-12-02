import type { ReactNode } from "react";

/** A titled group of settings rows. */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="m-0 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      <div className="divide-y rounded-lg border">{children}</div>
    </section>
  );
}
