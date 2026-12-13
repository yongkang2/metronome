import { rhythmSlotSignal, usePulse } from '../lib/pulse';
import { slotClass, slotGlyph } from '../lib/rhythm';
import type { Rhythm } from '../lib/types';

/** The strum lane under the meter, with the current slot lit. */
export function RhythmLane({ rhythm, rhythmSound }: { rhythm: Rhythm | null; rhythmSound: boolean }) {
  const slot = usePulse(rhythmSlotSignal);
  if (!rhythm) return null;
  return (
    <div className={rhythmSound ? 'rhythmlane' : 'rhythmlane muted'}>
      <span className="rhythmname">{rhythm.name}</span>
      <div className={`rhythmslots${rhythm.slots.length > 10 ? ' dense' : ''}`} aria-hidden="true">
        {rhythm.slots.map((stroke, i) => (
          <span key={i} className={`rslot${slotClass(stroke)}${i === slot ? ' on' : ''}`}>
            {slotGlyph(stroke)}
          </span>
        ))}
      </div>
    </div>
  );
}