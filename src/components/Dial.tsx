import { useMemo, type RefObject } from 'react';

interface DialProps {
  needleRef: RefObject<SVGGElement>;
  bobRef: RefObject<SVGGElement>;
}

const CX = 180;
const CY = 304;
const R = 174;
const START = -35;
const END = 35;

function point(deg: number, r: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [CX + r * Math.sin(rad), CY - r * Math.cos(rad)];
}

/**
 * The pendulum. Everything that moves is written straight to the DOM by the
 * animation loop, so a 300 BPM swing never touches React.
 */
export function Dial({ needleRef, bobRef }: DialProps) {
  const ticks = useMemo(() => {
    const items: React.ReactNode[] = [];
    const [x1, y1] = point(START, R);
    const [x2, y2] = point(END, R);
    items.push(
      <path
        key="arc"
        className="arc-line"
        d={`M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`}
      />,
    );
    for (let deg = START; deg <= END; deg += 2) {
      const major = Math.abs(deg % 10) < 0.001;
      const [tx1, ty1] = point(deg, R);
      const [tx2, ty2] = point(deg, R - (major ? 14 : 8));
      items.push(
        <line
          key={`t${deg}`}
          className={major ? 'tick major' : 'tick'}
          x1={tx1.toFixed(2)}
          y1={ty1.toFixed(2)}
          x2={tx2.toFixed(2)}
          y2={ty2.toFixed(2)}
        />,
      );
    }
    return items;
  }, []);

  return (
    <svg viewBox="0 0 360 338" aria-hidden="true">
      <defs>
        <linearGradient id="bobFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffbe5c" />
          <stop offset="1" stopColor="#ef8a00" />
        </linearGradient>
      </defs>
      <g>{ticks}</g>
      <line x1="180" y1="306" x2="180" y2="58" stroke="transparent" />
      <g ref={needleRef}>
        <line className="needle-line" x1="180" y1="304" x2="180" y2="92" strokeWidth="2.6" strokeLinecap="round" />
        <g ref={bobRef}>
          <rect x="160" y="84" width="40" height="15" rx="6.5" fill="url(#bobFill)" />
          <rect
            x="160"
            y="84"
            width="40"
            height="15"
            rx="6.5"
            fill="none"
            stroke="#d97b00"
            strokeOpacity=".5"
            strokeWidth=".8"
          />
          <rect x="165" y="87.4" width="30" height="3.4" rx="1.7" fill="#fff" fillOpacity=".5" />
          <circle cx="180" cy="91.5" r="2.2" fill="#8a4d00" fillOpacity=".65" />
        </g>
      </g>
      <ellipse className="stage-shadow" cx="180" cy="311" rx="58" ry="7" />
      <circle className="pivot-base" cx="180" cy="304" r="13" />
      <circle className="pivot-ring" cx="180" cy="304" r="13" />
      <circle className="pivot-dot" cx="180" cy="304" r="5.5" />
      <circle cx="180" cy="304" r="2" fill="#ff9500" />
    </svg>
  );
}