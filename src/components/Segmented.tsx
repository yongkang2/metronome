import type { ReactNode } from 'react';

interface SegmentedItem {
  value: string;
  label: ReactNode;
}

interface SegmentedProps {
  items: SegmentedItem[];
  value: string;
  onValueChange: (value: string) => void;
  ariaLabel: string;
  /** Extra class for the wrapper, e.g. `segsm` inside a trainer row. */
  className?: string;
}

/**
 * A segmented control drawn by us: a white thumb slides to the chosen slot
 * with a plain, overshoot-free transition, and the whole control takes the
 * shared press feel. Arrow keys move the choice, as Apple's controls do.
 */
export function Segmented({ items, value, onValueChange, ariaLabel, className }: SegmentedProps) {
  const index = items.findIndex((item) => item.value === value);
  const move = (delta: number) => {
    if (index < 0) return;
    const next = (index + delta + items.length) % items.length;
    onValueChange(items[next].value);
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      data-press
      className={`seg${className ? ` ${className}` : ''}`}
      style={{ '--idx': Math.max(index, 0), '--n': items.length } as React.CSSProperties}
    >
      <span className="seg-thumb" aria-hidden="true" />
      {items.map((item, i) => (
        <button
          key={item.value}
          type="button"
          role="radio"
          aria-checked={i === index}
          tabIndex={i === index ? 0 : -1}
          className="seg-item"
          style={{ '--i': i } as React.CSSProperties}
          onClick={() => onValueChange(item.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
              e.preventDefault();
              move(1);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
              e.preventDefault();
              move(-1);
            }
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}