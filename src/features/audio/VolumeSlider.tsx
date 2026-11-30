import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Volume2Icon } from "lucide-react";
import { Slider } from "@src/components/ui/slider";

// Same default as the Rust synth.
const DEFAULT_VOLUME = 80;

export function VolumeSlider() {
  const [volume, setVolume] = useState(DEFAULT_VOLUME);

  const changeVolume = ([value]: number[]) => {
    setVolume(value);
    invoke("set_volume", { volume: value / 100 });
  };

  return (
    <label className="flex items-center gap-2 text-muted-foreground">
      <Volume2Icon className="size-4" aria-label="Volume" />
      <Slider className="w-32" value={[volume]} max={100} step={1} onValueChange={changeVolume} />
    </label>
  );
}
