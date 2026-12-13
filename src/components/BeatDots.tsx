import { activeBeatSignal, usePulse } from '../lib/pulse';
import type { Settings } from '../lib/types';

/** The row of beat lamps under the tempo name. */
export function BeatDots({ settings }: { settings: Settings }) {
  const active = usePulse(activeBeatSignal);
  return (
    <div className="beatdots" aria-hidden="true">
      {Array.from({ length: settings.beats }, (_, i) => {
        const accent = settings.accents[i];
        const cls = [
          'beatdot',
          accent === 2 ? 'strong' : '',
          accent === 3 ? 'medium' : '',
          accent === 0 ? 'mute' : '',
          i === active ? 'on' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return <i key={i} className={cls} />;
      })}
    </div>
  );
}