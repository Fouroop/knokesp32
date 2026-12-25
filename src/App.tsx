/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ControlRail } from './components/ControlRail';
import { KnobDisplay } from './components/KnobDisplay';
import { SpecDrawer } from './components/SpecDrawer';
import {
  AUDIO_SOURCES,
  AudioSourceId,
  DEFAULT_DIAL_ORDER,
  DEFAULT_DURATIONS,
  DIAL_OPTIONS,
  DialStyle,
  KNOB_MODE_META,
  KnobMode,
  MUSIC_COMMANDS,
  MusicCommandId,
  MusicCommandLog,
  MusicProtocol,
  PLAYLIST_TRACKS,
  PreviewScale,
  SOUND_SCENES,
  ScreenTheme,
  SignalState,
  SoundSceneId,
  formatCommandPayload,
  nextSignal,
} from './types/knob';

const DIAL_ORDER_STORAGE_KEY = 'esp32_knob_dial_order_v1';

function loadSavedDialOrder(): KnobMode[] {
  if (typeof window === 'undefined') return [...DEFAULT_DIAL_ORDER];
  try {
    const raw = window.localStorage.getItem(DIAL_ORDER_STORAGE_KEY);
    if (!raw) return [...DEFAULT_DIAL_ORDER];
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length === DEFAULT_DIAL_ORDER.length &&
      DEFAULT_DIAL_ORDER.every((id) => parsed.includes(id))
    ) {
      return parsed as KnobMode[];
    }
  } catch {
    // Ignore storage read failure
  }
  return [...DEFAULT_DIAL_ORDER];
}

export default function App() {
  const [dialOrder, setDialOrder] = useState<KnobMode[]>(loadSavedDialOrder);
  const [mode, setMode] = useState<KnobMode>(() => loadSavedDialOrder()[0] ?? 'traffic');
  const [dialStyle, setDialStyle] = useState<DialStyle>('arc');
  const [themeId, setThemeId] = useState<ScreenTheme>('obsidian');
  const [previewScale, setPreviewScale] = useState<PreviewScale>('studio');

  // Traffic light state
  const [signal, setSignal] = useState<SignalState>('red');
  const [durations, setDurations] = useState<Record<SignalState, number>>({
    ...DEFAULT_DURATIONS,
  });
  const [remainingSeconds, setRemainingSeconds] = useState<number>(28);
  const [distanceMeters, setDistanceMeters] = useState<number>(160);
  const [autoCycle, setAutoCycle] = useState<boolean>(true);
  const [simApproach, setSimApproach] = useState<boolean>(false);

  // Music command-only state (no local audio decoding)
  const [musicActive, setMusicActive] = useState<boolean>(false);
  const [musicVolume, setMusicVolume] = useState<number>(65);
  const [musicMuted, setMusicMuted] = useState<boolean>(false);
  const [musicProtocol, setMusicProtocol] = useState<MusicProtocol>('ble_hid');
  const [commandLogs, setCommandLogs] = useState<MusicCommandLog[]>([]);

  // Audio source & sound scene state
  const [audioSource, setAudioSource] = useState<AudioSourceId>('bluetooth');
  const [soundScene, setSoundScene] = useState<SoundSceneId>('vocal');

  // Playlist dial state
  const [selectedTrackIndex, setSelectedTrackIndex] = useState<number>(2);
  const [lastTrackAck, setLastTrackAck] = useState<string | null>(null);
  const trackAckTimerRef = useRef<number | null>(null);

  // Hardware & studio toggles
  const [glassReflection, setGlassReflection] = useState<boolean>(true);
  const [detentSound, setDetentSound] = useState<boolean>(false);
  const [specOpen, setSpecOpen] = useState<boolean>(false);

  const lastTickRef = useRef<number | null>(null);
  const signalRef = useRef<SignalState>(signal);
  const durationsRef = useRef(durations);
  const cmdSeqRef = useRef<number>(1);
  const protocolRef = useRef<MusicProtocol>(musicProtocol);

  signalRef.current = signal;
  durationsRef.current = durations;
  protocolRef.current = musicProtocol;

  useEffect(() => {
    try {
      window.localStorage.setItem(DIAL_ORDER_STORAGE_KEY, JSON.stringify(dialOrder));
    } catch {
      // Ignore storage write failure
    }
  }, [dialOrder]);

  const handleMoveDial = useCallback((index: number, direction: -1 | 1) => {
    setDialOrder((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }, []);

  const handleReorderDial = useCallback((fromIndex: number, toIndex: number) => {
    setDialOrder((prev) => {
      if (
        fromIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex < 0 ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleResetDialOrder = useCallback(() => {
    setDialOrder([...DEFAULT_DIAL_ORDER]);
  }, []);

  const handleSelectSignal = useCallback((target: SignalState) => {
    setSignal(target);
    setRemainingSeconds(durationsRef.current[target]);
  }, []);

  const handlePressCycle = useCallback(() => {
    if (mode === 'traffic') {
      const next = nextSignal(signalRef.current);
      setSignal(next);
      setRemainingSeconds(durationsRef.current[next]);
    } else if (mode === 'source') {
      setAudioSource((curr) => {
        const idx = AUDIO_SOURCES.findIndex((s) => s.id === curr);
        return AUDIO_SOURCES[(idx + 1) % AUDIO_SOURCES.length].id;
      });
    } else if (mode === 'scene') {
      setSoundScene((curr) => {
        const idx = SOUND_SCENES.findIndex((s) => s.id === curr);
        return SOUND_SCENES[(idx + 1) % SOUND_SCENES.length].id;
      });
    }
  }, [mode]);

  const pushCommandLog = useCallback((cmd: MusicCommandId) => {
    const now = new Date();
    const timeText = now.toTimeString().slice(0, 8);
    const entry: MusicCommandLog = {
      seq: cmdSeqRef.current++,
      id: cmd,
      label: MUSIC_COMMANDS[cmd].label,
      payload: formatCommandPayload(cmd, protocolRef.current),
      timeText,
    };
    setCommandLogs((prev) => [entry, ...prev].slice(0, 12));
  }, []);

  const handleMusicCommand = useCallback(
    (cmd: MusicCommandId) => {
      if (cmd === 'play_pause') {
        setMusicActive((prev) => !prev);
      } else if (cmd === 'mute') {
        setMusicMuted((prev) => !prev);
      } else if (cmd === 'vol_up') {
        setMusicMuted(false);
        setMusicVolume((prev) => Math.min(100, prev + 5));
      } else if (cmd === 'vol_down') {
        setMusicMuted(false);
        setMusicVolume((prev) => Math.max(0, prev - 5));
      }
      pushCommandLog(cmd);
    },
    [pushCommandLog],
  );

  const handleMusicVolumeSet = useCallback(
    (nextVol: number) => {
      const clamped = Math.max(0, Math.min(100, nextVol));
      setMusicMuted(false);
      setMusicVolume((prev) => {
        if (clamped > prev) pushCommandLog('vol_up');
        else if (clamped < prev) pushCommandLog('vol_down');
        return clamped;
      });
    },
    [pushCommandLog],
  );

  const handleSelectTrack = useCallback((index: number, triggerPlay = false) => {
    const count = PLAYLIST_TRACKS.length;
    const normalized = ((index % count) + count) % count;
    setSelectedTrackIndex(normalized);
    if (triggerPlay) {
      const trk = PLAYLIST_TRACKS[normalized];
      setLastTrackAck(`已发送选曲 · ${trk.uartCmd}`);
      if (trackAckTimerRef.current) {
        window.clearTimeout(trackAckTimerRef.current);
      }
      trackAckTimerRef.current = window.setTimeout(() => {
        setLastTrackAck(null);
      }, 2200);
    }
  }, []);

  const handleRotateStep = useCallback(
    (steps: number) => {
      if (steps === 0) return;
      if (mode === 'traffic') {
        setDistanceMeters((prev) => {
          const stepSize = prev >= 1000 ? 50 : 10;
          return Math.max(0, Math.min(1500, prev + steps * stepSize));
        });
      } else if (mode === 'music') {
        setMusicMuted(false);
        setMusicVolume((prev) => Math.max(0, Math.min(100, prev + steps * 5)));
        pushCommandLog(steps > 0 ? 'vol_up' : 'vol_down');
      } else if (mode === 'source') {
        setAudioSource((curr) => {
          const len = AUDIO_SOURCES.length;
          const idx = AUDIO_SOURCES.findIndex((s) => s.id === curr);
          const nextIdx = (((idx + steps) % len) + len) % len;
          return AUDIO_SOURCES[nextIdx].id;
        });
      } else if (mode === 'scene') {
        setSoundScene((curr) => {
          const len = SOUND_SCENES.length;
          const idx = SOUND_SCENES.findIndex((s) => s.id === curr);
          const nextIdx = (((idx + steps) % len) + len) % len;
          return SOUND_SCENES[nextIdx].id;
        });
      } else if (mode === 'playlist') {
        setSelectedTrackIndex((curr) => {
          const len = PLAYLIST_TRACKS.length;
          return (((curr + steps) % len) + len) % len;
        });
      }
    },
    [mode, pushCommandLog],
  );

  const handleTotalChange = useCallback(
    (value: number) => {
      setDurations((prev) => ({ ...prev, [signal]: value }));
      setRemainingSeconds((prev) => Math.min(prev, value));
    },
    [signal],
  );

  // Smooth live countdown & approach simulation loop
  useEffect(() => {
    if (mode !== 'traffic' || (!autoCycle && !simApproach)) {
      lastTickRef.current = null;
      return;
    }

    const timer = window.setInterval(() => {
      const now = performance.now();
      const prev = lastTickRef.current ?? now;
      lastTickRef.current = now;
      const dt = Math.min(0.25, (now - prev) / 1000);

      if (autoCycle) {
        setRemainingSeconds((curr) => {
          const next = curr - dt;
          if (next <= 0) {
            const nxtSig = nextSignal(signalRef.current);
            setSignal(nxtSig);
            return durationsRef.current[nxtSig];
          }
          return next;
        });
      }

      if (simApproach) {
        setDistanceMeters((dist) => {
          const nextDist = dist - dt * 11;
          if (nextDist <= 0) {
            return 480;
          }
          return nextDist;
        });
      }
    }, 80);

    return () => {
      window.clearInterval(timer);
      lastTickRef.current = null;
    };
  }, [mode, autoCycle, simApproach]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setSpecOpen(false);
        return;
      }
      if (mode === 'traffic') {
        if (e.key === ' ') {
          e.preventDefault();
          setAutoCycle((prev) => !prev);
        } else if (e.key === '1') {
          handleSelectSignal('red');
        } else if (e.key === '2') {
          handleSelectSignal('yellow');
        } else if (e.key === '3') {
          handleSelectSignal('green');
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          setDialStyle((curr) => {
            const idx = DIAL_OPTIONS.findIndex((o) => o.id === curr);
            const dir = e.key === 'ArrowRight' ? 1 : -1;
            const nextIdx = (idx + dir + DIAL_OPTIONS.length) % DIAL_OPTIONS.length;
            return DIAL_OPTIONS[nextIdx].id;
          });
        }
      } else if (mode === 'music') {
        if (e.key === ' ') {
          e.preventDefault();
          handleMusicCommand('play_pause');
        } else if (e.key === 'ArrowLeft') {
          handleMusicCommand('prev');
        } else if (e.key === 'ArrowRight') {
          handleMusicCommand('next');
        }
      } else if (mode === 'source' || mode === 'scene') {
        if (e.key === 'ArrowRight') {
          handleRotateStep(1);
        } else if (e.key === 'ArrowLeft') {
          handleRotateStep(-1);
        }
      } else if (mode === 'playlist') {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          e.preventDefault();
          handleRotateStep(1);
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          handleRotateStep(-1);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleSelectTrack(selectedTrackIndex, true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, handleSelectSignal, handleMusicCommand, handleRotateStep, handleSelectTrack, selectedTrackIndex]);

  const currentTotal = durations[signal];

  return (
    <div className="flex min-h-screen flex-col bg-[#090A0D] text-[#F2F3F5] lg:h-screen lg:overflow-hidden">
      {/* Single-row, three-zone calm top bar ordered by dialOrder */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-8 border-b border-white/[0.06] bg-[#0B0C10]/90 px-6 lg:px-8">
        <span className="shrink-0 whitespace-nowrap text-sm font-medium tracking-wide text-white">
          ESP32 旋钮屏
        </span>

        <nav className="hidden items-center gap-6 md:flex" aria-label="表盘页面切换">
          {dialOrder.map((id) => {
            const item = KNOB_MODE_META[id];
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`relative shrink-0 whitespace-nowrap py-1 text-sm transition-colors ${
                  active ? 'font-medium text-white' : 'text-white/45 hover:text-white/85'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[2px] h-px bg-white/80"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setSpecOpen(true)}
          className="shrink-0 whitespace-nowrap rounded-lg bg-white/[0.08] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/40"
        >
          色值与规范
        </button>
      </header>

      {/* Main studio workspace */}
      <div className="flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
        {/* Dominant circular hardware viewport */}
        <main className="studio-backdrop flex flex-1 items-center justify-center px-6 py-12 lg:py-8">
          <KnobDisplay
            mode={mode}
            signal={signal}
            remainingSeconds={remainingSeconds}
            totalSeconds={currentTotal}
            distanceMeters={distanceMeters}
            dialStyle={dialStyle}
            themeId={themeId}
            previewScale={previewScale}
            glassReflection={glassReflection}
            detentSound={detentSound}
            onPressCycle={handlePressCycle}
            onRotateStep={handleRotateStep}
            musicActive={musicActive}
            musicVolume={musicVolume}
            musicMuted={musicMuted}
            lastCommand={commandLogs[0] ?? null}
            onMusicCommand={handleMusicCommand}
            audioSource={audioSource}
            onSelectSource={setAudioSource}
            soundScene={soundScene}
            onSelectScene={setSoundScene}
            tracks={PLAYLIST_TRACKS}
            selectedTrackIndex={selectedTrackIndex}
            onSelectTrack={handleSelectTrack}
            lastTrackAck={lastTrackAck}
          />
        </main>

        {/* Quiet right-hand parameter rail */}
        <ControlRail
          mode={mode}
          dialOrder={dialOrder}
          onModeChange={setMode}
          onMoveDial={handleMoveDial}
          onReorderDial={handleReorderDial}
          onResetDialOrder={handleResetDialOrder}
          dialStyle={dialStyle}
          onDialStyleChange={setDialStyle}
          signal={signal}
          onSignalChange={handleSelectSignal}
          autoCycle={autoCycle}
          onToggleAutoCycle={() => setAutoCycle((prev) => !prev)}
          remainingSeconds={remainingSeconds}
          totalSeconds={currentTotal}
          onRemainingChange={(val) => setRemainingSeconds(val)}
          onTotalChange={handleTotalChange}
          distanceMeters={distanceMeters}
          onDistanceChange={(m) => setDistanceMeters(m)}
          simApproach={simApproach}
          onToggleSimApproach={() => {
            setSimApproach((prev) => {
              const next = !prev;
              if (next && distanceMeters < 40) {
                setDistanceMeters(480);
              }
              return next;
            });
          }}
          musicActive={musicActive}
          musicVolume={musicVolume}
          musicMuted={musicMuted}
          musicProtocol={musicProtocol}
          commandLogs={commandLogs}
          onMusicProtocolChange={setMusicProtocol}
          onMusicCommand={handleMusicCommand}
          onMusicVolumeSet={handleMusicVolumeSet}
          onClearCommandLogs={() => setCommandLogs([])}
          audioSource={audioSource}
          onSelectSource={setAudioSource}
          soundScene={soundScene}
          onSelectScene={setSoundScene}
          tracks={PLAYLIST_TRACKS}
          selectedTrackIndex={selectedTrackIndex}
          onSelectTrack={handleSelectTrack}
          themeId={themeId}
          onThemeChange={setThemeId}
          previewScale={previewScale}
          onPreviewScaleChange={setPreviewScale}
          glassReflection={glassReflection}
          onToggleGlass={() => setGlassReflection((prev) => !prev)}
          detentSound={detentSound}
          onToggleDetentSound={() => setDetentSound((prev) => !prev)}
        />
      </div>

      {/* ESP32 color & protocol spec drawer */}
      <SpecDrawer
        open={specOpen}
        onClose={() => setSpecOpen(false)}
        mode={mode}
        dialOrder={dialOrder}
        themeId={themeId}
        dialStyle={dialStyle}
        musicProtocol={musicProtocol}
      />
    </div>
  );
}
