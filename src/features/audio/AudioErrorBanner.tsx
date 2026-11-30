import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

/** The synth starts with the app, so its status only needs to be read once. */
export function AudioErrorBanner() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    invoke<string | null>("get_audio_error").then((audioError) => {
      if (!stale) setError(audioError);
    });
    return () => {
      stale = true;
    };
  }, []);

  if (!error) return null;
  return (
    <p className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      Son désactivé : {error}
    </p>
  );
}
