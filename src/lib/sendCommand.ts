import { invoke, type InvokeArgs } from "@tauri-apps/api/core";

/** Fire-and-forget command: the store already holds the new state, a failure is only logged. */
export function sendCommand(command: string, args: InvokeArgs) {
  invoke(command, args).catch((error: unknown) => console.error(`${command} failed`, error));
}
