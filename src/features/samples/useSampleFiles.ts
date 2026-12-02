import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useSampleStore } from "@src/features/samples/useSampleStore";

export type SampleFiles =
  | { status: "noFolder" }
  | { status: "loading" }
  | { status: "error"; error: string }
  | { status: "ready"; folder: string; files: string[] };

/** WAV files of the samples folder, read again (keeping the last list) when `active` turns on. */
export function useSampleFiles(active: boolean): SampleFiles {
  const folder = useSampleStore((state) => state.samplesFolder);
  const [result, setResult] = useState<SampleFiles>({ status: "loading" });

  useEffect(() => {
    if (!active || !folder) return;
    let stale = false;
    invoke<string[]>("list_samples").then(
      (files) => {
        if (!stale) setResult({ status: "ready", folder, files });
      },
      (error: unknown) => {
        if (!stale) setResult({ status: "error", error: String(error) });
      },
    );
    return () => {
      stale = true;
    };
  }, [active, folder]);

  if (!folder) return { status: "noFolder" };
  // A list read from the previous folder.
  if (result.status === "ready" && result.folder !== folder) return { status: "loading" };
  return result;
}
