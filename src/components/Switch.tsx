import type { ButtonHTMLAttributes } from 'react';

interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'onClick'> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** `"sm"` is the compact one used beside a rhythm pattern row. */
  size?: 'md' | 'sm';
  label: string;
}

/**
 * A glass switch drawn by us rather than Glisse's: the library lifts its
 * thumb with a per-frame spring, which wobbles under a mouse. This one
 * takes its press from the shared `data-press` feel and only moves on state.
 */
export function Switch({ checked, onCheckedChange, size = 'md', label, className, ...rest }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-press
      className={`sw sw-${size}${checked ? ' on' : ''}${className ? ` ${className}` : ''}`}
      onClick={() => onCheckedChange(!checked)}
      {...rest}
    >
      <i className="sw-fill" aria-hidden="true" />
      <i className="sw-thumb" aria-hidden="true" />
    </button>
  );
}