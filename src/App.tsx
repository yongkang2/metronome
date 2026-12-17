import { Glass, Slider } from 'glisse';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BeatDots } from './components/BeatDots';
import { BpmValue } from './components/BpmValue';
import { Dial } from './components/Dial';
import { FavoriteShelf, FavoriteToggle, favoriteKey, favoriteLabel } from './components/Favorites';
import { RhythmLane } from './components/RhythmLane';
import { SidePanel, type SideTab } from './components/SidePanel';
import { Titlebar } from './components/Titlebar';
import { Toast } from './components/Toast';
import { Transport } from './components/Transport';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useSettings } from './hooks/useSettings';
import { kit } from './lib/audio';
import { Metronome } from './lib/metronome';
import { activeBeatSignal, rhythmSlotSignal, sessionSignal, usePulse } from './lib/pulse';
import { installLiquidPress } from './lib/press';
import { coachSeen, markCoachSeen, readStoredTheme, saveTheme } from './lib/storage';
import { store } from './lib/store';
import {
  MAX_FAVORITES,
  PATTERNS,
  PRESETS,
  RHYTHMS,
  SUB_NAMES,
  clamp,
  getRhythm,
  tempoTerm,
  type Favorite,
} from './lib/types';

function formatClock(sec: number): string {
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function App() {
  const settings = useSettings();
  const reduce = useReducedMotion();
  const reduceRef = useRef(reduce);
  reduceRef.current = reduce;

  const [theme, setTheme] = useState<'light' | 'dark'>(
    () => readStoredTheme() ?? (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
  );
  const [running, setRunning] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState<SideTab>('beat');
  const [coachVisible, setCoachVisible] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const needleRef = useRef<SVGGElement>(null);
  const bobRef = useRef<SVGGElement>(null);
  const haloRef = useRef<HTMLSpanElement>(null);
  const sideRef = useRef<HTMLDivElement>(null);
  const settingsBtnRef = useRef<HTMLButtonElement>(null);
  const bobDy = useRef((1 - (settings.bpm - 20) / 280) * 116);
  const needleAngle = useRef(0);
  const toastTimer = useRef(0);
  const drawerRef = useRef(drawerOpen);
  drawerRef.current = drawerOpen;
  const tapTimes = useRef<number[]>([]);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastVisible(false), 2100);
  }, []);

  const engine = useMemo(
    () =>
      new Metronome(kit, store, {
        onBeat: ({ beat }) => activeBeatSignal.set(beat),
        onCount: ({ beat }) => activeBeatSignal.set(beat),
        onCountEnd: () => undefined,
        onTrainer: (bpm, step) => toast(`渐进提速 +${step} → ${bpm} BPM`),
        onNotice: (msg) => toast(msg),
      }),
    [toast],
  );

  /* ---------------- actions ---------------- */

  const setBpm = useCallback(
    (value: number, opts: { user?: boolean } = {}) => {
      const next = clamp(Math.round(value), 20, 300);
      store.update((s) => {
        s.bpm = next;
      });
      if (opts.user !== false) engine.resetTrainerBars();
    },
    [engine],
  );

  const setBeats = useCallback(
    (value: number) => {
      const next = clamp(Math.round(value), 1, 12);
      const st = store.raw;
      if (next === st.beats) return;
      store.update((s) => {
        if (s.rhythm) s.rhythm = null;
        const old = s.accents.slice();
        s.beats = next;
        s.meter = `${next}/4`;
        s.beatUnit = '四分音符';
        s.accents = Array.from({ length: next }, (_, i) => (old[i] != null ? old[i] : i === 0 ? 2 : 1));
      });
      engine.resetTrainerBars();
    },
    [engine],
  );

  const cycleAccent = useCallback((index: number) => {
    store.update((s) => {
      const a = s.accents[index];
      s.accents[index] = a === 2 ? 3 : a === 3 ? 1 : a === 1 ? 0 : 2;
    });
  }, []);

  const applyPattern = useCallback(
    (index: number) => {
      const pattern = PATTERNS[index];
      if (!pattern) return;
      store.update((s) => {
        s.rhythm = null;
        s.beats = pattern.beats;
        s.accents = pattern.accents.slice();
        s.meter = pattern.meter;
        s.beatUnit = pattern.unit;
      });
      engine.resetTrainerBars();
      toast(`重音型 · ${pattern.label}`);
    },
    [engine, toast],
  );

  const applySub = useCallback(
    (sub: number) => {
      store.update((s) => {
        s.sub = sub;
        if (s.rhythm) s.rhythm = null;
      });
    },
    [],
  );

  const applySound = useCallback((sound: string) => {
    store.update((s) => {
      s.sound = sound as typeof s.sound;
    });
    engine.preview(sound as typeof store.raw.sound, 2);
  }, [engine]);

  const applyVolume = useCallback((pct: number) => {
    const volume = clamp(pct / 100, 0, 1);
    store.update((s) => {
      s.volume = volume;
    });
    kit.setLevel(store.raw.volume, store.raw.muted);
  }, []);

  const applyTrainer = useCallback(
    (on: boolean) => {
      store.update((s) => {
        s.trainer = on;
      });
      engine.resetTrainerBars();
    },
    [engine],
  );

  const applyEvery = useCallback(
    (n: number) => {
      store.update((s) => {
        s.every = n;
      });
      engine.resetTrainerBars();
    },
    [engine],
  );

  const applyStep = useCallback(
    (n: number) => {
      store.update((s) => {
        s.step = n;
      });
      engine.resetTrainerBars();
    },
    [engine],
  );

  const applyRhythm = useCallback(
    (id: string | null) => {
      if (!id) {
        store.update((s) => {
          s.rhythm = null;
        });
        toast('已关闭节奏型');
        return;
      }
      const rhythm = RHYTHMS.find((r) => r.id === id);
      if (!rhythm) return;
      store.update((s) => {
        s.rhythm = rhythm.id;
        s.beats = rhythm.beats;
        s.accents = rhythm.accents.slice();
        s.sub = rhythm.sub;
        s.meter = rhythm.meter;
        s.beatUnit = rhythm.unit;
      });
      engine.resetTrainerBars();
      toast(`节奏型 · ${rhythm.name}`);
    },
    [engine, toast],
  );

  const applyRhythmSound = useCallback((on: boolean) => {
    store.update((s) => {
      s.rhythmSound = on;
    });
  }, []);

  const applyCountIn = useCallback(() => {
    store.update((s) => {
      s.countIn = !s.countIn;
    });
  }, []);

  const toggleMute = useCallback(() => {
    store.update((s) => {
      s.muted = !s.muted;
    });
    kit.setLevel(store.raw.volume, store.raw.muted);
  }, []);

  const start = useCallback(async () => {
    const ok = await engine.start();
    if (!ok) {
      toast('当前浏览器不支持音频播放');
      return;
    }
    setRunning(true);
  }, [engine, toast]);

  const stop = useCallback(() => {
    engine.stop();
    setRunning(false);
    activeBeatSignal.set(-1);
    rhythmSlotSignal.set(-1);
    if (haloRef.current) haloRef.current.style.opacity = '0';
  }, [engine]);

  const toggle = useCallback(() => {
    if (engine.running) stop();
    else void start();
  }, [engine, start, stop]);

  const tap = useCallback(() => {
    const now = performance.now();
    if (tapTimes.current.length && now - tapTimes.current[tapTimes.current.length - 1] > 2200) tapTimes.current = [];
    tapTimes.current.push(now);
    if (tapTimes.current.length > 7) tapTimes.current.shift();
    if (tapTimes.current.length === 1) {
      toast('继续点按，测出你的拍速');
      return;
    }
    const deltas: number[] = [];
    for (let i = 1; i < tapTimes.current.length; i += 1) deltas.push(tapTimes.current[i] - tapTimes.current[i - 1]);
    const recent = deltas.slice(-4);
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
    if (avg > 0) setBpm(60000 / avg);
  }, [setBpm, toast]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      /* fullscreen may be denied */
    }
  }, []);

  /* ---------------- favorites ---------------- */

  const currentKey = favoriteKey({
    bpm: settings.bpm,
    beats: settings.beats,
    accents: settings.accents,
    sub: settings.sub,
    sound: settings.sound,
    meter: settings.meter,
    beatUnit: settings.beatUnit,
    rhythm: settings.rhythm,
    rhythmSound: settings.rhythmSound,
  });
  const savedFavorite = settings.favorites.find((f) => favoriteKey(f) === currentKey) ?? null;

  const addFavorite = useCallback(() => {
    const st = store.raw;
    const item: Favorite = {
      id: Date.now(),
      bpm: st.bpm,
      beats: st.beats,
      accents: st.accents.slice(),
      sub: st.sub,
      sound: st.sound,
      meter: st.meter,
      beatUnit: st.beatUnit,
      rhythm: st.rhythm,
      rhythmSound: st.rhythmSound,
    };
    if (st.favorites.some((f) => favoriteKey(f) === favoriteKey(item))) {
      toast('这个节拍已经在收藏里了');
      return;
    }
    store.update((s) => {
      s.favorites.unshift(item);
      if (s.favorites.length > MAX_FAVORITES) s.favorites.length = MAX_FAVORITES;
    });
    toast(`已收藏 ${favoriteLabel(item)}`);
  }, [toast]);

  const removeFavorite = useCallback(
    (id: number) => {
      const st = store.raw;
      const index = st.favorites.findIndex((f) => f.id === id);
      if (index < 0) return;
      const label = favoriteLabel(st.favorites[index]);
      store.update((s) => {
        s.favorites.splice(index, 1);
      });
      toast(`已移除 ${label}`);
    },
    [toast],
  );

  const applyFavorite = useCallback(
    (index: number) => {
      const f = store.raw.favorites[index];
      if (!f) return;
      store.update((s) => {
        s.bpm = clamp(Math.round(f.bpm), 20, 300);
        s.beats = clamp(Math.round(f.beats), 1, 12);
        s.accents = f.accents.slice(0, s.beats);
        while (s.accents.length < s.beats) s.accents.push(1);
        s.sub = f.sub;
        s.sound = f.sound;
        s.meter = f.meter || `${s.beats}/4`;
        s.beatUnit = f.beatUnit === '八分音符' ? '八分音符' : '四分音符';
        s.rhythm = RHYTHMS.some((r) => r.id === f.rhythm) ? f.rhythm : null;
        s.rhythmSound = f.rhythmSound !== false;
      });
      engine.resetTrainerBars();
      toast(`已应用 ${favoriteLabel(f)}`);
    },
    [engine, toast],
  );

  const toggleFavorite = useCallback(() => {
    if (savedFavorite) removeFavorite(savedFavorite.id);
    else addFavorite();
  }, [addFavorite, removeFavorite, savedFavorite]);

  const resetAll = useCallback(() => {
    if (engine.running) stop();
    store.update((s) => {
      s.bpm = 96;
      s.beats = 4;
      s.accents = [2, 1, 1, 1];
      s.sub = 1;
      s.sound = 'mech';
      s.volume = 0.78;
      s.muted = false;
      s.trainer = false;
      s.every = 4;
      s.step = 2;
      s.countIn = false;
      s.meter = '4/4';
      s.beatUnit = '四分音符';
      s.rhythm = null;
      s.rhythmSound = true;
    });
    tapTimes.current = [];
    engine.resetTrainerBars();
    engine.resetSession();
    bobDy.current = (1 - (96 - 20) / 280) * 116;
    kit.setLevel(store.raw.volume, store.raw.muted);
    toast('已恢复默认设置');
  }, [engine, stop, toast]);

  /* ---------------- drawer + coach ---------------- */

  const dismissCoach = useCallback(() => {
    setCoachVisible(false);
    markCoachSeen();
  }, []);

  const openDrawer = useCallback(
    (open: boolean, focus = true) => {
      setDrawerOpen(open);
      if (open) dismissCoach();
      if (!focus) return;
      if (open) {
        window.setTimeout(() => {
          sideRef.current?.querySelector<HTMLElement>('[aria-checked="true"], [aria-selected="true"]')?.focus();
        }, 70);
      } else {
        settingsBtnRef.current?.focus();
      }
    },
    [dismissCoach],
  );

  useEffect(() => {
    let timer = 0;
    if (!coachSeen()) {
      timer = window.setTimeout(() => {
        if (!drawerRef.current) setCoachVisible(true);
      }, 800);
    }
    return () => clearTimeout(timer);
  }, []);

  /* ---------------- effects ---------------- */

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#1c1c1e' : '#f2ede6');
  }, [theme]);

  useEffect(() => {
    const el = sideRef.current;
    if (!el) return;
    if (drawerOpen) el.removeAttribute('inert');
    else el.setAttribute('inert', '');
    el.setAttribute('aria-hidden', String(!drawerOpen));
  }, [drawerOpen]);

  useEffect(() => {
    // Fullscreen API (our button / F key) sets document.fullscreenElement.
    // Browser-level fullscreen (F11) does not, so it is detected from the
    // window geometry: with no browser chrome around the viewport,
    // outerWidth/outerHeight equal innerWidth/innerHeight.
    const isBrowserFullscreen = () => {
      const w = window;
      return w.outerWidth === w.innerWidth && w.outerHeight === w.innerHeight && w.innerWidth >= 640;
    };
    const update = () => setFullscreen(!!document.fullscreenElement || isBrowserFullscreen());

    document.addEventListener('fullscreenchange', update);
    let timer = 0;
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(update, 120);
    };
    window.addEventListener('resize', onResize);
    update();

    return () => {
      document.removeEventListener('fullscreenchange', update);
      window.removeEventListener('resize', onResize);
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => installLiquidPress(), []);

  useEffect(() => {
    const onPageHide = () => store.persistNow();
    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, []);

  /* ---------------- frame loop ---------------- */

  useEffect(() => {
    let frame = 0;
    let lastUi = 0;

    const loop = (ts: number) => {
      frame = requestAnimationFrame(loop);
      engine.drain();
      const now = kit.now;
      const st = store.raw;

      const tNorm = (st.bpm - 20) / 280;
      const bobTarget = (1 - tNorm) * 116;
      bobDy.current += (bobTarget - bobDy.current) * (reduceRef.current ? 1 : 0.16);
      if (bobRef.current) bobRef.current.setAttribute('transform', `translate(0 ${bobDy.current.toFixed(2)})`);

      if (engine.running && engine.lastBeatTime != null && kit.ctx) {
        const spb = 60 / st.bpm;
        const phase = Math.max(0, (now - engine.lastBeatTime) / spb);
        const amp = reduceRef.current ? 9 : 19;
        needleAngle.current = amp * Math.cos(Math.PI * phase) * engine.lastParity;
      } else {
        needleAngle.current += (0 - needleAngle.current) * 0.1;
      }
      if (needleRef.current) {
        needleRef.current.setAttribute('transform', `rotate(${needleAngle.current.toFixed(2)} 180 304)`);
      }

      const halo = haloRef.current;
      if (halo) {
        if (engine.running && engine.lastBeatTime != null && !reduceRef.current) {
          const since = Math.max(0, now - engine.lastBeatTime);
          const decay = Math.exp(-since * 7);
          halo.style.opacity = (0.28 + 0.4 * decay).toFixed(3);
          halo.style.transform = `scale(${(1 + 0.05 * (1 - decay)).toFixed(3)})`;
        } else if (engine.running) {
          halo.style.opacity = '0.3';
          halo.style.transform = 'scale(1)';
        } else {
          halo.style.opacity = '0';
        }
      }

      const rhythm = getRhythm(st.rhythm);
      let slot = -1;
      if (rhythm && engine.running && !engine.counting && engine.activeBeat >= 0 && kit.ctx) {
        const spb = 60 / st.bpm;
        const since = Math.max(0, now - (engine.lastBeatTime ?? now));
        const inBeat = Math.min(st.sub - 1, Math.floor(since / (spb / st.sub)));
        slot = Math.min(engine.activeBeat * st.sub + inBeat, rhythm.slots.length - 1);
      }
      rhythmSlotSignal.set(slot);

      if (ts - lastUi > 240) {
        lastUi = ts;
        const main = engine.running
          ? engine.counting
            ? `预备 ${Math.max(1, engine.countLeft)}`
            : engine.currentBar > 0
              ? `第 ${engine.currentBar} 小节`
              : '准备'
          : engine.hasSession()
            ? '暂停'
            : '准备';
        sessionSignal.set({ main, clock: formatClock(engine.sessionSeconds()) });
      }
    };

    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [engine]);

  /* ---------------- keyboard ---------------- */

  const actions = useRef({ toggle, stop, setBpm, tap, toggleMute, toggleFullscreen, applyCountIn, applyFavorite, openDrawer, engine });
  actions.current = { toggle, stop, setBpm, tap, toggleMute, toggleFullscreen, applyCountIn, applyFavorite, openDrawer, engine };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = (target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;

      const a = actions.current;
      if (e.code === 'Space') {
        if (tag === 'button') return;
        e.preventDefault();
        a.toggle();
        return;
      }
      if (e.key === 'Escape') {
        if (drawerRef.current) {
          a.openDrawer(false);
          return;
        }
        if (a.engine.running) a.stop();
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 't') {
        a.tap();
        return;
      }
      if (key === 'm') {
        a.toggleMute();
        return;
      }
      if (key === 'f') {
        void a.toggleFullscreen();
        return;
      }
      if (key === 'c') {
        a.applyCountIn();
        return;
      }
      if (/^[1-8]$/.test(e.key)) {
        const index = Number(e.key) - 1;
        if (store.raw.favorites[index]) a.applyFavorite(index);
        return;
      }
      if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 5 : 1;
        if (e.key === 'ArrowUp') a.setBpm(store.raw.bpm + step);
        else if (e.key === 'ArrowDown') a.setBpm(store.raw.bpm - step);
        else if (e.key === 'ArrowRight') a.setBpm(store.raw.bpm + 5);
        else if (e.key === 'ArrowLeft') a.setBpm(store.raw.bpm - 5);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      clearTimeout(toastTimer.current);
      engine.stop();
    };
  }, [engine]);

  /* ---------------- render ---------------- */

  const rhythm = getRhythm(settings.rhythm);
  const [termEn, termZh] = tempoTerm(settings.bpm);
  const meterLabel = `${settings.meter} · ${settings.sub > 1 ? SUB_NAMES[settings.sub] : settings.beatUnit}`;
  const session = usePulse(sessionSignal);

  return (
    <>
      <div className="wallpaper" aria-hidden="true">
        <span className="wash w1" />
        <span className="wash w2" />
        <span className="wash w3" />
        <span className="wash w4" />
        <span className="wash w5" />
        <span className="wash w6" />
      </div>

      <main className="desk">
        <Glass className="window" role="region" aria-label="METRONOME 节拍器">
          <Titlebar
            theme={theme}
            muted={settings.muted}
            drawerOpen={drawerOpen}
            fullscreen={fullscreen}
            coachVisible={coachVisible}
            settingsRef={settingsBtnRef}
            onSettings={() => openDrawer(!drawerOpen)}
            onTheme={toggleTheme}
            onMute={toggleMute}
            onFullscreen={() => void toggleFullscreen()}
            onCoachOpen={() => openDrawer(true)}
            onCoachClose={dismissCoach}
          />

          <div className={drawerOpen ? 'content drawer-open' : 'content'}>
            {/* On narrow screens the drawer slides over the content, so the
                area it covers becomes tappable to close it. */}
            <div
              className={drawerOpen ? 'scrim' : 'scrim off'}
              onClick={() => openDrawer(false)}
            />
            <section className="main">
              <div className="instrument">
                <div className="stage">
                  <Dial needleRef={needleRef} bobRef={bobRef} />
                </div>

                <div className="tempo">
                  <div className="value">
                    <BpmValue value={settings.bpm} />
                    <span className="unit">BPM</span>
                    <FavoriteToggle saved={!!savedFavorite} onToggle={toggleFavorite} />
                  </div>
                  <div className="term">
                    <span id="termEn">{termEn}</span>
                    <i className="term-dot" aria-hidden="true" />
                    <span id="termZh">{termZh}</span>
                    <i className={`live${running ? ' on' : ''}`} aria-hidden="true" />
                  </div>
                  <BeatDots settings={settings} />
                  <div className="meter">{meterLabel}</div>
                  <RhythmLane rhythm={rhythm} rhythmSound={settings.rhythmSound} />
                </div>
              </div>

              <div className="tempoctrl">
                <button className="roundbtn" type="button" data-press aria-label="减速" onClick={() => setBpm(settings.bpm - 1)}>
                  −
                </button>
                <div className="sliderbox">
                  <Slider
                    className="bpmslider"
                    aria-label="速度 BPM"
                    min={20}
                    max={300}
                    step={1}
                    value={settings.bpm}
                    onValueChange={(v) => setBpm(v, { user: true })}
                  />
                  <div className="rangelabels">
                    <span>20</span>
                    <span>300</span>
                  </div>
                </div>
                <button className="roundbtn" type="button" data-press aria-label="加速" onClick={() => setBpm(settings.bpm + 1)}>
                  +
                </button>
              </div>

              <div className="presets" role="group" aria-label="常用速度">
                {PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={v === settings.bpm ? 'chip active' : 'chip'}
                    data-press
                    aria-label={`${v} BPM`}
                    onClick={() => setBpm(v)}
                  >
                    {v}
                  </button>
                ))}
              </div>

              <FavoriteShelf favorites={settings.favorites} onApply={applyFavorite} onRemove={removeFavorite} />

              <Transport
                running={running}
                countIn={settings.countIn}
                sessionMain={session.main}
                sessionClock={session.clock}
                haloRef={haloRef}
                onToggle={toggle}
                onTap={tap}
                onCountIn={applyCountIn}
              />
            </section>

            <SidePanel
              settings={settings}
              tab={tab}
              sideRef={sideRef}
              onTab={setTab}
              onBeats={setBeats}
              onCycleAccent={cycleAccent}
              onPattern={applyPattern}
              onSub={applySub}
              onSound={applySound}
              onVolume={applyVolume}
              onTrainer={applyTrainer}
              onEvery={applyEvery}
              onStep={applyStep}
              onRhythm={applyRhythm}
              onRhythmSound={applyRhythmSound}
              onReset={resetAll}
            />
          </div>
        </Glass>
      </main>

      <Toast message={toastMsg} visible={toastVisible} />
    </>
  );
}
