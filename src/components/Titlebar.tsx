import { Button } from 'glisse';
import type { RefObject } from 'react';
import { AppIcon, FullscreenIcon, ExitFullscreenIcon, MoonIcon, SettingsIcon, SoundOffIcon, SoundOnIcon, SunIcon } from './icons';
import type { Theme } from '../lib/types';

interface TitlebarProps {
  theme: Theme;
  muted: boolean;
  drawerOpen: boolean;
  fullscreen: boolean;
  coachVisible: boolean;
  settingsRef: RefObject<HTMLButtonElement>;
  onSettings: () => void;
  onTheme: () => void;
  onMute: () => void;
  onFullscreen: () => void;
  onCoachOpen: () => void;
  onCoachClose: () => void;
}

export function Titlebar({
  theme,
  muted,
  drawerOpen,
  fullscreen,
  coachVisible,
  settingsRef,
  onSettings,
  onTheme,
  onMute,
  onFullscreen,
  onCoachOpen,
  onCoachClose,
}: TitlebarProps) {
  const themeLabel = theme === 'dark' ? '切换到浅色模式' : '切换到深色模式';
  return (
    <header className="titlebar">
      <div className="traffic" aria-hidden="true">
        <i className="red" />
        <i className="yellow" />
        <i className="green" />
      </div>

      <div className="apptitle">
        <span className="appicon" aria-hidden="true">
          <AppIcon />
        </span>
        <span className="titletext">
          <b>METRONOME</b>
          <span>节拍器</span>
        </span>
      </div>

      <div className="tools">
        <Button
          data-press
          ref={settingsRef}
          className={`tool${drawerOpen ? ' active' : ''}`}
          variant="glass"
          size="sm"
          icon={<SettingsIcon />}
          aria-label={drawerOpen ? '关闭设置' : '设置'}
          title={drawerOpen ? '关闭设置' : '设置'}
          aria-expanded={drawerOpen}
          aria-controls="side"
          onClick={onSettings}
        />
        <Button
          data-press
          className="tool"
          variant="glass"
          size="sm"
          icon={theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          aria-label={themeLabel}
          title={themeLabel}
          onClick={onTheme}
        />
        <Button
          data-press
          className={`tool${muted ? ' off' : ''}`}
          variant="glass"
          size="sm"
          icon={muted ? <SoundOffIcon /> : <SoundOnIcon />}
          aria-label={muted ? '取消静音' : '静音'}
          aria-pressed={muted}
          title={muted ? '取消静音' : '静音'}
          onClick={onMute}
        />
        <Button
          className="tool"
          variant="glass"
          size="sm"
          data-press
          icon={fullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
          aria-label={fullscreen ? '退出全屏' : '全屏'}
          title={fullscreen ? '退出全屏' : '全屏'}
          onClick={onFullscreen}
        />
      </div>

      {coachVisible && (
        <div className="coach" role="note">
          <button className="coach-open" type="button" onClick={onCoachOpen}>
            设置与节奏型
          </button>
          <button className="coach-close" type="button" aria-label="关闭引导" onClick={onCoachClose}>
            ×
          </button>
        </div>
      )}
    </header>
  );
}