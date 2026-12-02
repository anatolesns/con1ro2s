/** Knobs turn from -135° to +135°, 0° pointing up. */
export const KNOB_START_ANGLE = -135;
export const KNOB_SWEEP = 270;

export function knobAngle(level: number) {
  return KNOB_START_ANGLE + KNOB_SWEEP * Math.min(Math.max(level, 0), 1);
}

function point(center: number, radius: number, angle: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return `${center + radius * Math.cos(radians)} ${center + radius * Math.sin(radians)}`;
}

/** SVG path of the arc drawn from the knob's start to `angle`. */
export function knobArcPath(center: number, radius: number, angle: number) {
  const largeArc = angle - KNOB_START_ANGLE > 180 ? 1 : 0;
  return `M ${point(center, radius, KNOB_START_ANGLE)} A ${radius} ${radius} 0 ${largeArc} 1 ${point(center, radius, angle)}`;
}
