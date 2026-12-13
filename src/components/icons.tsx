import type { SVGProps } from 'react';

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function SettingsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
      <path d="M4 7h7M15 7h5M4 12h3M11 12h9M4 17h9M17 17h3" />
      <circle cx="13" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="15" cy="17" r="2" />
    </svg>
  );
}

export function MoonIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
      <path d="M20.1 14.3A8.2 8.2 0 1 1 9.7 3.9a6.7 6.7 0 0 0 10.4 10.4Z" />
    </svg>
  );
}

export function SunIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
      <circle cx="12" cy="12" r="4.1" />
      <path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M18.5 5.5l-1.4 1.4M6.9 17.1l-1.4 1.4" />
    </svg>
  );
}

export function SoundOnIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
      <path d="M4 9.6v4.8h3.3l4.2 3.3V6.3L7.3 9.6H4z" fill="currentColor" stroke="none" />
      <path d="M15.4 9.1a4.2 4.2 0 0 1 0 5.8M18.1 6.8a7.6 7.6 0 0 1 0 10.4" />
    </svg>
  );
}

export function SoundOffIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
      <path d="M4 9.6v4.8h3.3l4.2 3.3V6.3L7.3 9.6H4z" fill="currentColor" stroke="none" />
      <path d="m16 9.8 4.2 4.2M20.2 9.8 16 14" />
    </svg>
  );
}

export function FullscreenIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
      <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />
    </svg>
  );
}

export function ExitFullscreenIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
      <path d="M9 4v3.5A1.5 1.5 0 0 1 7.5 9H4M15 9h3.5A1.5 1.5 0 0 0 20 7.5V4M20 15h-3.5A1.5 1.5 0 0 0 15 16.5V20M4 15h3.5A1.5 1.5 0 0 1 9 16.5V20" />
    </svg>
  );
}

export function PlayIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M9.2 6.4c0-1.1 1.2-1.8 2.2-1.2l8.3 5.6c.9.6.9 1.9 0 2.5l-8.3 5.6c-1 .7-2.2 0-2.2-1.2V6.4Z" />
    </svg>
  );
}

export function PauseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="7" y="5.5" width="3.6" height="13" rx="1.8" />
      <rect x="13.4" y="5.5" width="3.6" height="13" rx="1.8" />
    </svg>
  );
}

export function StarIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path
        d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.9L12 3.6Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AppIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M10.1 3.9h3.8l2.8 15.8c.1.8-.5 1.5-1.3 1.5H8.6c-.8 0-1.4-.7-1.3-1.5L10.1 3.9Z" fill="currentColor" />
      <path d="M15.5 5.2 10.3 16.4" stroke="#ffd8a0" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="15.7" cy="7" r="1.1" fill="#ffd8a0" />
    </svg>
  );
}

export function RhythmSoundIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...stroke} {...props}>
      <path d="M4 9.5v5h3.2l4 3.1V6.4L7.2 9.5H4z" fill="currentColor" stroke="none" />
      <path d="M15.3 9.2a4 4 0 0 1 0 5.6M18 6.8a7.2 7.2 0 0 1 0 10.4" />
    </svg>
  );
}