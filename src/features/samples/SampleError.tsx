import { useSampleStore } from "@src/features/samples/useSampleStore";

export function SampleError() {
  const error = useSampleStore((state) => state.error);
  if (!error) return null;
  return <p className="m-0 text-xs break-words text-red-400">{error}</p>;
}
