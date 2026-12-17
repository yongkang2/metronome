import { Button } from 'glisse';
import { useRef, type RefObject } from 'react';
import { PauseIcon, PlayIcon } from './icons';

interface TransportProps {
  running: boolean;
  countIn: boolean;
  sessionMain: string;
  sessionClock: string;
  haloRef: RefObject<HTMLSpanElement>;
  onToggle: () => void;
  onTap: () => void;
  onCountIn: () => void;
}

export function Transport({ running, countIn, sessionMain, sessionClock, haloRef, onToggle, onTap, onCountIn }: TransportProps) {
  const tapRef = useRef<HTMLButtonElement>(null);
  const tapTimer = useRef(0);

  const handleTap = () => {
    const el = tapRef.current;
    if (el) {
      el.classList.remove('tapped');
      void el.offsetWidth;
      el.classList.add('tapped');
      clearTimeout(tapTimer.current);
      tapTimer.current = window.setTimeout(() => el.classList.remove('tapped'), 320);
    }
    onTap();
  };

  return (
    <div className="transport">
      <div className="session">
        <b>{sessionMain}</b>
        <span>{sessionClock}</span>
        <button
          className="preptoggle"
          data-press
          type="button"
          role="switch"
          aria-checked={countIn}
          aria-label={countIn ? '关闭开始前预备小节' : '开启开始前预备小节'}
          title="开始前预备一小节"
          onClick={onCountIn}
        >
          <i />
          <span>预备</span>
        </button>
      </div>

      <div className="transportcenter">
        <span className="play-spacer" aria-hidden="true" />
        <div className="playwrap">
          <span className="halo" ref={haloRef} />
          <Button
            data-press
            className={`play${running ? ' running' : ''}`}
            variant="filled"
            tint="#ff9500"
            aria-label={running ? '停止' : '开始'}
            onClick={onToggle}
          >
            <PlayIcon className="ico-play" />
            <PauseIcon className="ico-pause" />
          </Button>
        </div>
        <Button ref={tapRef} data-press className="tap" variant="glass" size="lg" aria-label="按拍速" onClick={handleTap}>
          <b>TAP</b>
          <span>拍速</span>
        </Button>
      </div>
    </div>
  );
}