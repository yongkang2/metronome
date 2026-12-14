import { Glass, SegmentedControl, Slider, Switch } from 'glisse';
import type { RefObject } from 'react';
import { ACCENT_LABELS, PATTERNS, RHYTHMS, SOUND_NAMES, SUB_SHORT, type Settings, type SoundId } from '../lib/types';
import { slotClass, slotGlyph } from '../lib/rhythm';
import { RhythmSoundIcon } from './icons';

export type SideTab = 'beat' | 'rhythm';

interface SidePanelProps {
  settings: Settings;
  tab: SideTab;
  sideRef: RefObject<HTMLDivElement>;
  onTab: (tab: SideTab) => void;
  onBeats: (n: number) => void;
  onCycleAccent: (index: number) => void;
  onPattern: (index: number) => void;
  onSub: (value: number) => void;
  onSound: (value: SoundId) => void;
  onVolume: (pct: number) => void;
  onTrainer: (on: boolean) => void;
  onEvery: (n: number) => void;
  onStep: (n: number) => void;
  onRhythm: (id: string | null) => void;
  onRhythmSound: (on: boolean) => void;
  onReset: () => void;
}

export function SidePanel(props: SidePanelProps) {
  const { settings, tab } = props;
  return (
    <Glass id="side" className="side" role="region" aria-label="节拍设置" ref={props.sideRef}>
      <div className="side-inner">
        <SegmentedControl
          className="side-tabs"
          size="sm"
          items={[
            { value: 'beat', label: '节拍' },
            { value: 'rhythm', label: '节奏型' },
          ]}
          value={tab}
          onValueChange={(v) => props.onTab(v as SideTab)}
          aria-label="侧栏分类"
        />

        {tab === 'beat' ? (
          <div className="side-panel" role="region" aria-label="节拍">
            <section className="group">
              <div className="grouphead">
                <h2>拍号</h2>
                <div className="stepper">
                  <button data-press className="stepbtn" type="button" aria-label="减少每小节拍数" disabled={settings.beats <= 1} onClick={() => props.onBeats(settings.beats - 1)}>
                    −
                  </button>
                  <b>{settings.beats}</b>
                  <button data-press className="stepbtn" type="button" aria-label="增加每小节拍数" disabled={settings.beats >= 12} onClick={() => props.onBeats(settings.beats + 1)}>
                    +
                  </button>
                </div>
              </div>
              <div className="accents" role="group" aria-label="每拍重音">
                {Array.from({ length: settings.beats }, (_, i) => {
                  const accent = settings.accents[i] ?? 1;
                  return (
                    <button
                      key={i}
                      type="button"
                      data-press
                      className="acc"
                      data-state={accent}
                      aria-label={`第 ${i + 1} 拍：${ACCENT_LABELS[accent] ?? '常规'}`}
                      title={`第 ${i + 1} 拍 · ${ACCENT_LABELS[accent] ?? '常规'}`}
                      onClick={() => props.onCycleAccent(i)}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              <div className="patterns" role="group" aria-label="重音型预设">
                {PATTERNS.map((pattern, index) => {
                  const on =
                    settings.beats === pattern.beats && pattern.accents.every((a, i) => (settings.accents[i] ?? 1) === a);
                  return (
                    <button
                      key={pattern.label}
                      type="button"
                      data-press
                      className={on ? 'pattern on' : 'pattern'}
                      aria-label={`重音型 ${pattern.label}`}
                      aria-pressed={on}
                      onClick={() => props.onPattern(index)}
                    >
                      {pattern.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="group">
              <div className="grouphead">
                <h2>细分</h2>
                <span className="groupvalue">{SUB_SHORT[settings.sub]}</span>
              </div>
              <SegmentedControl
                className="seg"
                size="sm"
                aria-label="拍点细分"
                items={[
                  { value: '1', label: '四分' },
                  { value: '2', label: '八分' },
                  { value: '3', label: '三连' },
                  { value: '4', label: '十六' },
                ]}
                value={String(settings.sub)}
                onValueChange={(v) => props.onSub(Number(v))}
              />
            </section>

            <section className="group">
              <div className="grouphead">
                <h2>音色</h2>
                <span className="groupvalue">{SOUND_NAMES[settings.sound]}</span>
              </div>
              <SegmentedControl
                className="seg"
                size="sm"
                aria-label="节拍音色"
                items={[
                  { value: 'mech', label: '机械' },
                  { value: 'wood', label: '木鱼' },
                  { value: 'beep', label: '电子' },
                  { value: 'drum', label: '低鼓' },
                ]}
                value={settings.sound}
                onValueChange={(v) => props.onSound(v as SoundId)}
              />
            </section>

            <section className="group">
              <div className="grouphead">
                <h2>音量</h2>
                <span className="groupvalue">{Math.round(settings.volume * 100)}%</span>
              </div>
              <Slider
                className="volslider"
                aria-label="音量"
                min={0}
                max={100}
                step={1}
                value={Math.round(settings.volume * 100)}
                onValueChange={(v) => props.onVolume(v)}
              />
            </section>

            <section className="group">
              <div className="grouphead">
                <h2>渐进练习</h2>
                <Switch aria-label="自动提速" checked={settings.trainer} onCheckedChange={props.onTrainer} />
              </div>
              {settings.trainer && (
                <div className="trainer on">
                  <div className="trainerrow">
                    <span>每</span>
                    <SegmentedControl
                      className="seg segsm"
                      size="sm"
                      aria-label="间隔小节"
                      items={[
                        { value: '2', label: '2' },
                        { value: '4', label: '4' },
                        { value: '8', label: '8' },
                        { value: '16', label: '16' },
                      ]}
                      value={String(settings.every)}
                      onValueChange={(v) => props.onEvery(Number(v))}
                    />
                    <span>小节</span>
                  </div>
                  <div className="trainerrow">
                    <span>提速</span>
                    <SegmentedControl
                      className="seg segsm"
                      size="sm"
                      aria-label="每次提速"
                      items={[
                        { value: '1', label: '+1' },
                        { value: '2', label: '+2' },
                        { value: '3', label: '+3' },
                        { value: '5', label: '+5' },
                      ]}
                      value={String(settings.step)}
                      onValueChange={(v) => props.onStep(Number(v))}
                    />
                    <span>BPM</span>
                  </div>
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="side-panel" role="region" aria-label="节奏型">
            <div className="rhythmhead">
              <h2>常用节奏型</h2>
              <div className="rhythmsound">
                <RhythmSoundIcon />
                <Switch aria-label="节奏型声音" checked={settings.rhythmSound} onCheckedChange={props.onRhythmSound} />
              </div>
            </div>
            <div className="rhythm-list">
              <RhythmRow id={null} name="关闭节奏型" slots={null} active={settings.rhythm === null} onSelect={props.onRhythm} />
              {RHYTHMS.map((r, i) => {
                const prev = i > 0 ? RHYTHMS[i - 1] : null;
                const showGroup = !prev || prev.group !== r.group;
                return (
                  <div key={r.id} className="rhythm-entry">
                    {showGroup && <div className="rhythm-group">{r.group}</div>}
                    <RhythmRow
                      id={r.id}
                      name={r.name}
                      slots={r.slots}
                      active={settings.rhythm === r.id}
                      onSelect={props.onRhythm}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="sidebottom">
          <button data-press className="resetbtn" type="button" onClick={props.onReset}>
            恢复默认
          </button>
        </div>
      </div>
    </Glass>
  );
}

interface RhythmRowProps {
  id: string | null;
  name: string;
  slots: string[] | null;
  active: boolean;
  onSelect: (id: string | null) => void;
}

function RhythmRow({ id, name, slots, active, onSelect }: RhythmRowProps) {
  return (
    <button
      type="button"
      data-press
      className={active ? 'rhythm-item on' : 'rhythm-item'}
      aria-pressed={active}
      aria-label={name}
      onClick={() => onSelect(id)}
    >
      <span className="rcheck" aria-hidden="true">
        ✓
      </span>
      <span className="rname">{name}</span>
      {slots && (
        <span className={`rgrid${slots.length > 10 ? ' dense' : ''}`} aria-hidden="true">
          {slots.map((stroke, i) => (
            <span key={i} className={`rslot${slotClass(stroke)}`}>
              {slotGlyph(stroke)}
            </span>
          ))}
        </span>
      )}
    </button>
  );
}