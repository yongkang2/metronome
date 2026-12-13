import { createSignal, useSignal } from './signal';

/** Values the audio clock pushes several times a second. */
export const activeBeatSignal = createSignal(-1);
export const rhythmSlotSignal = createSignal(-1);
export const sessionSignal = createSignal(
  { main: '准备', clock: '00:00' },
  (a, b) => a.main === b.main && a.clock === b.clock,
);

export const usePulse = useSignal;