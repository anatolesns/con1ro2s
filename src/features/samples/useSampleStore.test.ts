import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.fn();
const open = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open }));

const { useSampleStore } = await import("@src/features/samples/useSampleStore");

describe("useSampleStore", () => {
  beforeEach(() => {
    invoke.mockReset().mockResolvedValue(null);
    open.mockReset();
    useSampleStore.setState({ drumSamples: {}, instrument: null, error: null });
  });

  it("keeps the chosen drum file once loaded", async () => {
    open.mockResolvedValue("/kits/snare.wav");
    expect(await useSampleStore.getState().chooseDrumSample("snare")).toBe(true);
    expect(invoke).toHaveBeenCalledWith("set_drum_sample", {
      sound: "snare",
      path: "/kits/snare.wav",
    });
    expect(useSampleStore.getState().drumSamples).toEqual({ snare: "/kits/snare.wav" });
  });

  it("does nothing when the dialog is cancelled", async () => {
    open.mockResolvedValue(null);
    expect(await useSampleStore.getState().chooseDrumSample("kick")).toBe(false);
    expect(invoke).not.toHaveBeenCalled();
  });

  it("reports a file that cannot be read", async () => {
    open.mockResolvedValue("/broken.wav");
    invoke.mockRejectedValue("Format inconnu");
    expect(await useSampleStore.getState().chooseInstrument()).toBe(false);
    expect(useSampleStore.getState()).toMatchObject({ instrument: null, error: "Format inconnu" });
  });

  it("brings back the synthesized drum", () => {
    useSampleStore.setState({ drumSamples: { kick: "/k.wav", clap: "/c.wav" } });
    useSampleStore.getState().clearDrumSample("kick");
    expect(useSampleStore.getState().drumSamples).toEqual({ clap: "/c.wav" });
    expect(invoke).toHaveBeenCalledWith("set_drum_sample", { sound: "kick", path: null });
  });

  it("uses the root note found in the file, then the chosen one", async () => {
    open.mockResolvedValue("/piano.wav");
    invoke.mockResolvedValue({ path: "/piano.wav", rootNote: 48 });
    await useSampleStore.getState().chooseInstrument();
    expect(useSampleStore.getState().instrument).toEqual({ path: "/piano.wav", rootNote: 48 });
    useSampleStore.getState().setRootNote(57);
    expect(useSampleStore.getState().instrument?.rootNote).toBe(57);
    expect(invoke).toHaveBeenLastCalledWith("set_instrument_root", { rootNote: 57 });
  });
});
