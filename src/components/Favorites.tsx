import { Glass } from 'glisse';
import { RHYTHMS, SOUND_NAMES, SUB_SHORT, type Favorite } from '../lib/types';
import { StarIcon } from './icons';

export function favoriteLabel(f: Favorite): string {
  return `${f.bpm} · ${f.meter || `${f.beats}/4`}`;
}

export function favoriteDetail(f: Favorite): string {
  const rhythm = RHYTHMS.find((r) => r.id === f.rhythm);
  const base = `${f.bpm} BPM · ${f.meter || `${f.beats}/4`} · ${SUB_SHORT[f.sub]} · ${SOUND_NAMES[f.sound]}`;
  return rhythm ? `${base} · ${rhythm.name}` : base;
}

export function favoriteKey(f: Omit<Favorite, 'id'>): string {
  return [f.bpm, f.beats, f.accents.join(','), f.sub, f.sound, f.meter || '', f.beatUnit || '', f.rhythm || 'none', !!f.rhythmSound].join('|');
}

export function FavoriteToggle({ saved, onToggle }: { saved: boolean; onToggle: () => void }) {
  const label = saved ? '取消收藏当前节拍' : '收藏当前节拍';
  return (
    <button
      className="favtoggle"
      data-press
      type="button"
      aria-pressed={saved}
      aria-label={label}
      title={label}
      onClick={onToggle}
    >
      <StarIcon />
    </button>
  );
}

interface ShelfProps {
  favorites: Favorite[];
  onApply: (index: number) => void;
  onRemove: (id: number) => void;
}

export function FavoriteShelf({ favorites, onApply, onRemove }: ShelfProps) {
  const empty = favorites.length === 0;
  return (
    <div className={`favshelf${empty ? ' is-empty' : ''}`} aria-label="收藏的节拍" aria-hidden={empty}>
      <div className="favlist">
        {favorites.map((f, index) => (
          <Glass key={f.id} variant="clear" className="favchip">
            <button
              type="button"
              data-press
              className="favgo"
              title={`${favoriteDetail(f)}（按 ${index + 1}）`}
              aria-label={`应用收藏 ${favoriteDetail(f)}`}
              onClick={() => onApply(index)}
            >
              {favoriteLabel(f)}
            </button>
            <button
              type="button"
              data-press
              className="favdel"
              title="删除收藏"
              aria-label={`删除收藏 ${favoriteLabel(f)}`}
              onClick={(e) => {
                e.stopPropagation();
                onRemove(f.id);
              }}
            >
              ×
            </button>
          </Glass>
        ))}
      </div>
    </div>
  );
}