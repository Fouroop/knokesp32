import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AUDIO_SOURCES,
  AudioSourceId,
  DEFAULT_DIAL_ORDER,
  DIAL_OPTIONS,
  DialStyle,
  KNOB_MODE_META,
  KnobMode,
  MUSIC_PROTOCOL_OPTIONS,
  MusicCommandId,
  MusicCommandLog,
  MusicProtocol,
  PREVIEW_SIZES,
  PreviewScale,
  PlaylistTrack,
  SOUND_SCENES,
  ScreenTheme,
  SignalState,
  SoundSceneId,
  THEME_PALETTES,
  formatDistance,
} from '../types/knob';

interface ControlRailProps {
  mode: KnobMode;
  dialOrder: KnobMode[];
  onModeChange: (mode: KnobMode) => void;
  onMoveDial: (index: number, direction: -1 | 1) => void;
  onReorderDial: (fromIndex: number, toIndex: number) => void;
  onResetDialOrder: () => void;
  dialStyle: DialStyle;
  onDialStyleChange: (style: DialStyle) => void;
  signal: SignalState;
  onSignalChange: (signal: SignalState) => void;
  autoCycle: boolean;
  onToggleAutoCycle: () => void;
  remainingSeconds: number;
  totalSeconds: number;
  onRemainingChange: (value: number) => void;
  onTotalChange: (value: number) => void;
  distanceMeters: number;
  onDistanceChange: (meters: number) => void;
  simApproach: boolean;
  onToggleSimApproach: () => void;
  // Music command-only controls
  musicActive: boolean;
  musicVolume: number;
  musicMuted: boolean;
  musicProtocol: MusicProtocol;
  commandLogs: MusicCommandLog[];
  onMusicProtocolChange: (protocol: MusicProtocol) => void;
  onMusicCommand: (cmd: MusicCommandId) => void;
  onMusicVolumeSet: (vol: number) => void;
  onClearCommandLogs: () => void;
  // Source & Scene controls
  audioSource: AudioSourceId;
  onSelectSource: (source: AudioSourceId) => void;
  soundScene: SoundSceneId;
  onSelectScene: (scene: SoundSceneId) => void;
  // Playlist controls
  tracks: PlaylistTrack[];
  selectedTrackIndex: number;
  onSelectTrack: (index: number, triggerPlay?: boolean) => void;
  // Shared appearance
  themeId: ScreenTheme;
  onThemeChange: (theme: ScreenTheme) => void;
  previewScale: PreviewScale;
  onPreviewScaleChange: (scale: PreviewScale) => void;
  glassReflection: boolean;
  onToggleGlass: () => void;
  detentSound: boolean;
  onToggleDetentSound: () => void;
}

const DISTANCE_PRESETS = [
  { label: '30m', value: 30 },
  { label: '120m', value: 120 },
  { label: '350m', value: 350 },
  { label: '1.2km', value: 1200 },
];

export function ControlRail({
  mode,
  dialOrder,
  onModeChange,
  onMoveDial,
  onReorderDial,
  onResetDialOrder,
  dialStyle,
  onDialStyleChange,
  signal,
  onSignalChange,
  autoCycle,
  onToggleAutoCycle,
  remainingSeconds,
  totalSeconds,
  onRemainingChange,
  onTotalChange,
  distanceMeters,
  onDistanceChange,
  simApproach,
  onToggleSimApproach,
  musicActive,
  musicVolume,
  musicMuted,
  musicProtocol,
  commandLogs,
  onMusicProtocolChange,
  onMusicCommand,
  onMusicVolumeSet,
  onClearCommandLogs,
  audioSource,
  onSelectSource,
  soundScene,
  onSelectScene,
  tracks,
  selectedTrackIndex,
  onSelectTrack,
  themeId,
  onThemeChange,
  previewScale,
  onPreviewScaleChange,
  glassReflection,
  onToggleGlass,
  detentSound,
  onToggleDetentSound,
}: ControlRailProps) {
  const theme = THEME_PALETTES[themeId];
  const formattedDist = formatDistance(distanceMeters);
  const displaySec = Math.max(0, Math.ceil(remainingSeconds));
  const activeSourceSpec = AUDIO_SOURCES.find((s) => s.id === audioSource) ?? AUDIO_SOURCES[0];
  const activeSceneSpec = SOUND_SCENES.find((s) => s.id === soundScene) ?? SOUND_SCENES[0];
  const activeTrack = tracks[selectedTrackIndex] ?? tracks[0];

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const isCustomOrder = dialOrder.some((id, idx) => id !== DEFAULT_DIAL_ORDER[idx]);

  return (
    <aside
      aria-label="界面参数调节"
      className="flex w-full shrink-0 flex-col border-t border-white/[0.06] bg-[#0F1116] px-7 py-6 lg:h-full lg:w-[356px] lg:overflow-y-auto lg:border-l lg:border-t-0"
    >
      {/* Reorderable Dial Pages */}
      <section className="pb-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xs font-medium text-white/55">表盘页面与顺序</h2>
          {isCustomOrder ? (
            <button
              type="button"
              onClick={onResetDialOrder}
              className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] text-white/45 transition-colors hover:text-white/85"
            >
              <RotateCcw className="h-3 w-3" />
              <span>重置顺序</span>
            </button>
          ) : (
            <span className="text-xs text-white/35">拖拽或箭头调序</span>
          )}
        </div>

        <div className="divide-y divide-white/[0.05] rounded-lg bg-white/[0.03] p-1">
          {dialOrder.map((pageId, index) => {
            const meta = KNOB_MODE_META[pageId];
            const active = mode === pageId;
            const isOver = dragOverIndex === index && dragIndex !== index;

            return (
              <div
                key={pageId}
                draggable
                onDragStart={(e) => {
                  setDragIndex(index);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverIndex !== index) setDragOverIndex(index);
                }}
                onDragLeave={() => {
                  if (dragOverIndex === index) setDragOverIndex(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIndex !== null && dragIndex !== index) {
                    onReorderDial(dragIndex, index);
                  }
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                className={`flex items-center justify-between rounded-md px-2 py-1.5 transition-colors ${
                  active ? 'bg-white/[0.11] text-white' : 'text-white/60 hover:bg-white/[0.04]'
                } ${isOver ? 'ring-1 ring-white/30' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => onModeChange(pageId)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 py-1 text-left"
                >
                  <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-white/25" />
                  <span className="font-spec w-4 text-[11px] text-white/35">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="truncate text-xs font-medium">{meta.label}</span>
                  <span className="truncate text-[11px] text-white/35">{meta.desc}</span>
                </button>

                <div className="ml-2 flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onMoveDial(index, -1)}
                    aria-label={`上移${meta.label}`}
                    className="flex h-7 w-7 items-center justify-center rounded text-white/40 transition-colors hover:bg-white/[0.08] hover:text-white disabled:pointer-events-none disabled:opacity-20"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === dialOrder.length - 1}
                    onClick={() => onMoveDial(index, 1)}
                    aria-label={`下移${meta.label}`}
                    className="flex h-7 w-7 items-center justify-center rounded text-white/40 transition-colors hover:bg-white/[0.08] hover:text-white disabled:pointer-events-none disabled:opacity-20"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="h-px w-full bg-white/[0.06]" />

      {mode === 'traffic' && (
        <>
          <section className="py-6">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xs font-medium text-white/55">表盘布局</h2>
              <span className="text-xs text-white/35">
                {DIAL_OPTIONS.find((item) => item.id === dialStyle)?.desc}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/[0.04] p-1">
              {DIAL_OPTIONS.map((option) => {
                const active = dialStyle === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onDialStyleChange(option.id)}
                    className={`whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white/[0.12] text-white'
                        : 'text-white/55 hover:text-white/90'
                    }`}
                  >
                    {option.name}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="h-px w-full bg-white/[0.06]" />

          <section className="py-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-medium text-white/55">信号状态</h2>
              <button
                type="button"
                onClick={onToggleAutoCycle}
                className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-white/70 transition-colors hover:text-white"
              >
                {autoCycle ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{autoCycle ? '暂停循环' : '继续循环'}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['red', 'yellow', 'green'] as SignalState[]).map((state) => {
                const active = signal === state;
                const pal = theme.signals[state];
                return (
                  <button
                    key={state}
                    type="button"
                    onClick={() => onSignalChange(state)}
                    className={`flex items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white/[0.11] text-white'
                        : 'bg-white/[0.03] text-white/50 hover:bg-white/[0.06] hover:text-white/85'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: pal.primary,
                        opacity: active ? 1 : 0.45,
                      }}
                    />
                    <span>{pal.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="h-px w-full bg-white/[0.06]" />

          <section className="py-6">
            <div className="mb-2 flex items-baseline justify-between">
              <label htmlFor="countdown-slider" className="text-xs font-medium text-white/55">
                倒计时
              </label>
              <span className="font-num text-sm font-medium text-white/90">
                {displaySec} <span className="text-xs font-normal text-white/40">/ {totalSeconds} s</span>
              </span>
            </div>
            <input
              id="countdown-slider"
              type="range"
              min={0}
              max={totalSeconds}
              step={1}
              value={Math.min(totalSeconds, displaySec)}
              onChange={(e) => onRemainingChange(Number(e.target.value))}
              className="knob-slider"
            />

            <div className="mt-4 flex items-center justify-between">
              <label htmlFor="duration-slider" className="text-xs text-white/42">
                当前灯相位总时长
              </label>
              <span className="font-num text-xs text-white/65">{totalSeconds} s</span>
            </div>
            <input
              id="duration-slider"
              type="range"
              min={3}
              max={99}
              step={1}
              value={totalSeconds}
              onChange={(e) => onTotalChange(Number(e.target.value))}
              className="knob-slider"
            />
          </section>

          <div className="h-px w-full bg-white/[0.06]" />

          <section className="py-6">
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="distance-slider" className="text-xs font-medium text-white/55">
                路口距离
              </label>
              <span className="font-num text-sm font-medium text-white/90">
                {formattedDist.value}
                <span className="ml-1 text-xs font-normal text-white/40">{formattedDist.unit}</span>
              </span>
            </div>
            <input
              id="distance-slider"
              type="range"
              min={0}
              max={1500}
              step={10}
              value={Math.round(distanceMeters)}
              onChange={(e) => onDistanceChange(Number(e.target.value))}
              className="knob-slider"
            />

            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {DISTANCE_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onDistanceChange(preset.value)}
                    className={`whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      Math.abs(distanceMeters - preset.value) < 5
                        ? 'bg-white/[0.12] text-white'
                        : 'text-white/45 hover:bg-white/[0.05] hover:text-white/85'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onToggleSimApproach}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  simApproach
                    ? 'bg-white/[0.16] text-white'
                    : 'text-white/55 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {simApproach ? '停止靠近' : '模拟靠近'}
              </button>
            </div>
          </section>
        </>
      )}

      {mode === 'music' && (
        <>
          <section className="py-6">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xs font-medium text-white/55">指令通道</h2>
              <span className="text-xs text-white/35">
                {MUSIC_PROTOCOL_OPTIONS.find((item) => item.id === musicProtocol)?.desc}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/[0.04] p-1">
              {MUSIC_PROTOCOL_OPTIONS.map((option) => {
                const active = musicProtocol === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onMusicProtocolChange(option.id)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white/[0.12] text-white'
                        : 'text-white/55 hover:text-white/90'
                    }`}
                  >
                    {option.name}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="h-px w-full bg-white/[0.06]" />

          <section className="py-6">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xs font-medium text-white/55">播放指令触发</h2>
              <span className="text-xs text-white/35">不本地解码音频</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onMusicCommand('prev')}
                className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/[0.10] hover:text-white"
              >
                <SkipBack className="h-3.5 w-3.5" />
                <span>上一曲</span>
              </button>
              <button
                type="button"
                onClick={() => onMusicCommand('play_pause')}
                className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white/[0.12] px-3 py-2.5 text-xs font-medium text-white transition-colors hover:bg-white/[0.18]"
              >
                {musicActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{musicActive ? '暂停' : '播放'}</span>
              </button>
              <button
                type="button"
                onClick={() => onMusicCommand('next')}
                className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/[0.10] hover:text-white"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>下一曲</span>
              </button>
            </div>
          </section>

          <div className="h-px w-full bg-white/[0.06]" />

          <section className="py-6">
            <div className="mb-2 flex items-baseline justify-between">
              <label htmlFor="volume-slider" className="text-xs font-medium text-white/55">
                音量指令步进
              </label>
              <span className="font-num text-sm font-medium text-white/90">
                {musicMuted ? '静音' : `${musicVolume} %`}
              </span>
            </div>
            <input
              id="volume-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={musicMuted ? 0 : musicVolume}
              onChange={(e) => onMusicVolumeSet(Number(e.target.value))}
              className="knob-slider"
            />
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onMusicCommand('vol_down')}
                className="flex items-center justify-center gap-1 whitespace-nowrap rounded-md bg-white/[0.04] px-2 py-1.5 text-[11px] font-medium text-white/75 transition-colors hover:bg-white/[0.09] hover:text-white"
              >
                <Volume1 className="h-3.5 w-3.5" />
                <span>音量 -</span>
              </button>
              <button
                type="button"
                onClick={() => onMusicCommand('mute')}
                className={`flex items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors ${
                  musicMuted
                    ? 'bg-white/[0.14] text-white'
                    : 'bg-white/[0.04] text-white/75 hover:bg-white/[0.09] hover:text-white'
                }`}
              >
                <VolumeX className="h-3.5 w-3.5" />
                <span>{musicMuted ? '取消静音' : '静音'}</span>
              </button>
              <button
                type="button"
                onClick={() => onMusicCommand('vol_up')}
                className="flex items-center justify-center gap-1 whitespace-nowrap rounded-md bg-white/[0.04] px-2 py-1.5 text-[11px] font-medium text-white/75 transition-colors hover:bg-white/[0.09] hover:text-white"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>音量 +</span>
              </button>
            </div>
          </section>

          <div className="h-px w-full bg-white/[0.06]" />

          <section className="py-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-medium text-white/55">已发指令记录</h2>
              {commandLogs.length > 0 && (
                <button
                  type="button"
                  onClick={onClearCommandLogs}
                  className="text-[11px] text-white/40 transition-colors hover:text-white/80"
                >
                  清空
                </button>
              )}
            </div>
            {commandLogs.length === 0 ? (
              <p className="text-xs text-white/35">点击屏幕或旋转外环，仅输出标准控制指令。</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {commandLogs.slice(0, 4).map((item) => (
                  <div key={item.seq} className="flex items-center justify-between py-2 text-xs">
                    <span className="text-white/80">{item.label}</span>
                    <span className="font-spec text-[11px] text-white/45">{item.payload}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {mode === 'source' && (
        <>
          <section className="py-6">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xs font-medium text-white/55">输入音源选择</h2>
              <span className="font-spec text-xs text-white/40">{activeSourceSpec.uartCmd}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {AUDIO_SOURCES.map((src) => {
                const active = src.id === audioSource;
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => onSelectSource(src.id)}
                    className={`flex items-center justify-center whitespace-nowrap rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white/[0.12] text-white'
                        : 'bg-white/[0.03] text-white/55 hover:bg-white/[0.07] hover:text-white/90'
                    }`}
                  >
                    {src.label}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="h-px w-full bg-white/[0.06]" />

          <section className="py-6">
            <h2 className="mb-3 text-xs font-medium text-white/55">当前通道报文</h2>
            <div className="divide-y divide-white/[0.06] text-xs">
              <div className="flex items-center justify-between py-2.5">
                <span className="text-white/50">音源通道</span>
                <span className="text-white/85">{activeSourceSpec.label}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-white/50">串口指令</span>
                <span className="font-spec text-white/75">{activeSourceSpec.uartCmd}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-white/50">DSP 寄存器</span>
                <span className="font-spec text-white/75">{activeSourceSpec.dspReg}</span>
              </div>
            </div>
          </section>
        </>
      )}

      {mode === 'scene' && (
        <>
          <section className="py-6">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xs font-medium text-white/55">声场场景预设</h2>
              <span className="font-spec text-xs text-white/40">{activeSceneSpec.uartCmd}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SOUND_SCENES.map((scn) => {
                const active = scn.id === soundScene;
                return (
                  <button
                    key={scn.id}
                    type="button"
                    onClick={() => onSelectScene(scn.id)}
                    className={`flex items-center justify-center whitespace-nowrap rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white/[0.12] text-white'
                        : 'bg-white/[0.03] text-white/55 hover:bg-white/[0.07] hover:text-white/90'
                    }`}
                  >
                    {scn.label}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="h-px w-full bg-white/[0.06]" />

          <section className="py-6">
            <h2 className="mb-3 text-xs font-medium text-white/55">当前声场参数</h2>
            <div className="divide-y divide-white/[0.06] text-xs">
              <div className="flex items-center justify-between py-2.5">
                <span className="text-white/50">预设名称</span>
                <span className="text-white/85">{activeSceneSpec.label}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-white/50">串口指令</span>
                <span className="font-spec text-white/75">{activeSceneSpec.uartCmd}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-white/50">DSP 索引</span>
                <span className="font-spec text-white/75">{activeSceneSpec.dspReg}</span>
              </div>
            </div>
          </section>
        </>
      )}

      {mode === 'playlist' && (
        <>
          <section className="py-6">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xs font-medium text-white/55">歌曲列表（仅选曲指令）</h2>
              <span className="font-spec text-xs text-white/40">{activeTrack.uartCmd}</span>
            </div>
            <div className="max-h-[240px] divide-y divide-white/[0.05] overflow-y-auto pr-1">
              {tracks.map((track, idx) => {
                const active = idx === selectedTrackIndex;
                return (
                  <button
                    key={track.index}
                    type="button"
                    onClick={() => onSelectTrack(idx, true)}
                    className={`flex w-full items-center justify-between py-2.5 text-left text-xs transition-colors ${
                      active ? 'text-white' : 'text-white/55 hover:text-white/85'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="font-spec w-5 shrink-0 text-[11px] text-white/35">
                        {String(track.index).padStart(2, '0')}
                      </span>
                      <span className={`truncate ${active ? 'font-medium' : ''}`}>
                        {track.title}
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 text-[11px] text-white/40">{track.artist}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}

      <div className="h-px w-full bg-white/[0.06]" />

      {/* Palette theme */}
      <section className="py-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xs font-medium text-white/55">屏幕配色</h2>
          <span className="text-xs text-white/35">
            {themeId === 'daylight' ? '强光日间' : themeId === 'obsidian' ? '纯黑省电' : '柔和夜航'}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/[0.04] p-1">
          {(['obsidian', 'slate', 'daylight'] as ScreenTheme[]).map((id) => {
            const active = themeId === id;
            const item = THEME_PALETTES[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => onThemeChange(id)}
                className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white/[0.12] text-white'
                    : 'text-white/55 hover:text-white/90'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full border border-white/20"
                  style={{ backgroundColor: item.bg }}
                />
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="h-px w-full bg-white/[0.06]" />

      {/* Display scale & subtle hardware toggles */}
      <section className="pt-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xs font-medium text-white/55">预览尺寸</h2>
          <span className="font-spec text-[11px] text-white/35">
            {PREVIEW_SIZES[previewScale].screenPx}px
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/[0.04] p-1">
          {(['studio', '480', '240'] as PreviewScale[]).map((scale) => {
            const active = previewScale === scale;
            return (
              <button
                key={scale}
                type="button"
                onClick={() => onPreviewScaleChange(scale)}
                className={`whitespace-nowrap rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white/[0.12] text-white'
                    : 'text-white/55 hover:text-white/90'
                }`}
              >
                {PREVIEW_SIZES[scale].label}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <button
            type="button"
            onClick={onToggleGlass}
            className={`whitespace-nowrap text-xs transition-colors ${
              glassReflection ? 'text-white/85' : 'text-white/40 hover:text-white/75'
            }`}
          >
            玻璃反光：{glassReflection ? '开' : '关'}
          </button>

          <button
            type="button"
            onClick={onToggleDetentSound}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs transition-colors ${
              detentSound ? 'text-white/85' : 'text-white/40 hover:text-white/75'
            }`}
          >
            {detentSound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>旋钮阻尼音：{detentSound ? '开' : '关'}</span>
          </button>
        </div>
      </section>
    </aside>
  );
}
