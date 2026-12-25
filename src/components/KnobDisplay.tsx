import React, { useMemo, useRef, useState } from 'react';
import {
  AUDIO_SOURCES,
  AudioSourceId,
  DialStyle,
  KnobMode,
  MusicCommandId,
  MusicCommandLog,
  PLAYLIST_TRACKS,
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

interface KnobDisplayProps {
  mode: KnobMode;
  signal: SignalState;
  remainingSeconds: number;
  totalSeconds: number;
  distanceMeters: number;
  dialStyle: DialStyle;
  themeId: ScreenTheme;
  previewScale: PreviewScale;
  glassReflection: boolean;
  detentSound: boolean;
  onPressCycle: () => void;
  onRotateStep: (deltaSteps: number) => void;
  // Music command-only props
  musicActive: boolean;
  musicVolume: number;
  musicMuted: boolean;
  lastCommand: MusicCommandLog | null;
  onMusicCommand: (cmd: MusicCommandId) => void;
  // Source & Scene props
  audioSource: AudioSourceId;
  onSelectSource: (source: AudioSourceId) => void;
  soundScene: SoundSceneId;
  onSelectScene: (scene: SoundSceneId) => void;
  // Playlist dial props
  tracks: PlaylistTrack[];
  selectedTrackIndex: number;
  onSelectTrack: (index: number, triggerPlay?: boolean) => void;
  lastTrackAck: string | null;
}

const DIAL_TICKS = Array.from({ length: 60 }, (_, index) => {
  const angleDeg = index * 6;
  const isMajor = index % 5 === 0;
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const outerR = 228;
  const innerR = isMajor ? 218 : 222;
  return {
    index,
    isMajor,
    x1: 240 + Math.cos(rad) * innerR,
    y1: 240 + Math.sin(rad) * innerR,
    x2: 240 + Math.cos(rad) * outerR,
    y2: 240 + Math.sin(rad) * outerR,
  };
});

const VOLUME_TICKS = Array.from({ length: 37 }, (_, index) => {
  const degFromTop = -135 + (index / 36) * 270;
  const rad = ((degFromTop - 90) * Math.PI) / 180;
  const isMajor = index % 6 === 0;
  const outerR = 224;
  const innerR = isMajor ? 213 : 218;
  return {
    index,
    isMajor,
    x1: 240 + Math.cos(rad) * innerR,
    y1: 240 + Math.sin(rad) * innerR,
    x2: 240 + Math.cos(rad) * outerR,
    y2: 240 + Math.sin(rad) * outerR,
  };
});

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngleFromTop: number,
  endAngleFromTop: number,
): string {
  const startRad = ((startAngleFromTop - 90) * Math.PI) / 180;
  const endRad = ((endAngleFromTop - 90) * Math.PI) / 180;
  const x1 = cx + Math.cos(startRad) * r;
  const y1 = cy + Math.sin(startRad) * r;
  const x2 = cx + Math.cos(endRad) * r;
  const y2 = cy + Math.sin(endRad) * r;
  const sweep = endAngleFromTop - startAngleFromTop;
  const largeArc = Math.abs(sweep) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function polarPoint(cx: number, cy: number, r: number, angleFromTop: number) {
  const rad = ((angleFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + Math.cos(rad) * r,
    y: cy + Math.sin(rad) * r,
  };
}

function truncateLabel(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars - 1) + '…';
}

export function KnobDisplay({
  mode,
  signal,
  remainingSeconds,
  totalSeconds,
  distanceMeters,
  dialStyle,
  themeId,
  previewScale,
  glassReflection,
  detentSound,
  onPressCycle,
  onRotateStep,
  musicActive,
  musicVolume,
  musicMuted,
  lastCommand,
  onMusicCommand,
  audioSource,
  onSelectSource,
  soundScene,
  onSelectScene,
  tracks,
  selectedTrackIndex,
  onSelectTrack,
  lastTrackAck,
}: KnobDisplayProps) {
  const theme = THEME_PALETTES[themeId];
  const activeSignal = theme.signals[signal];
  const sizeSpec = PREVIEW_SIZES[previewScale];
  const outerPx = sizeSpec.screenPx + sizeSpec.bezelPx * 2;

  const [knobAngle, setKnobAngle] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [pressedZone, setPressedZone] = useState<MusicCommandId | null>(null);

  const ringRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{ lastAngle: number; accum: number }>({
    lastAngle: 0,
    accum: 0,
  });
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playDetent = (isClick = false) => {
    if (!detentSound || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isClick ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isClick ? 520 : 1200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(
        isClick ? 180 : 420,
        ctx.currentTime + (isClick ? 0.045 : 0.018),
      );
      gain.gain.setValueAtTime(isClick ? 0.09 : 0.035, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (isClick ? 0.05 : 0.02));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (isClick ? 0.055 : 0.022));
    } catch {
      // Audio playback blocked or unavailable
    }
  };

  const progress = useMemo(() => {
    if (totalSeconds <= 0) return 0;
    return Math.max(0, Math.min(1, remainingSeconds / totalSeconds));
  }, [remainingSeconds, totalSeconds]);

  const displaySeconds = Math.max(0, Math.ceil(remainingSeconds));
  const formattedDistance = formatDistance(distanceMeters);
  const isUrgent = signal === 'yellow' || (displaySeconds > 0 && displaySeconds <= 3);

  const getPointerAngle = (clientX: number, clientY: number) => {
    const rect = ringRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handleBezelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStateRef.current = {
      lastAngle: getPointerAngle(e.clientX, e.clientY),
      accum: 0,
    };
  };

  const handleBezelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const angle = getPointerAngle(e.clientX, e.clientY);
    let delta = angle - dragStateRef.current.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    dragStateRef.current.lastAngle = angle;
    dragStateRef.current.accum += delta;

    setKnobAngle((prev) => prev + delta);

    const stepDeg = mode === 'source' || mode === 'scene' ? 28 : mode === 'playlist' ? 22 : 16;
    if (Math.abs(dragStateRef.current.accum) >= stepDeg) {
      const steps = Math.trunc(dragStateRef.current.accum / stepDeg);
      dragStateRef.current.accum -= steps * stepDeg;
      onRotateStep(steps);
      playDetent(false);
    }
  };

  const handleBezelPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    setKnobAngle((prev) => prev + dir * 12);
    onRotateStep(dir);
    playDetent(false);
  };

  const handleScreenCycleClick = () => {
    playDetent(true);
    onPressCycle();
  };

  const triggerMusicZone = (cmd: MusicCommandId) => {
    playDetent(true);
    setPressedZone(cmd);
    window.setTimeout(() => setPressedZone(null), 150);
    onMusicCommand(cmd);
  };

  const renderArcGeometry = (radius: number) => {
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - progress);
    const tipAngleRad = (progress * 360 - 90) * (Math.PI / 180);
    return {
      circumference,
      dashOffset,
      tipX: 240 + Math.cos(tipAngleRad) * radius,
      tipY: 240 + Math.sin(tipAngleRad) * radius,
    };
  };

  const arcMain = renderArcGeometry(200);
  const arcTri = renderArcGeometry(212);
  const arcZenith = renderArcGeometry(212);

  // Music volume arc geometry (-135° to +135° from top)
  const volClamped = musicMuted ? 0 : Math.max(0, Math.min(100, musicVolume));
  const volEndAngle = -135 + (volClamped / 100) * 270;
  const volTrackPath = describeArc(240, 240, 198, -135, 135);
  const volActivePath = volClamped > 0.5 ? describeArc(240, 240, 198, -135, volEndAngle) : '';
  const volTipRad = ((volEndAngle - 90) * Math.PI) / 180;
  const volTipX = 240 + Math.cos(volTipRad) * 198;
  const volTipY = 240 + Math.sin(volTipRad) * 198;

  const audioAccent = themeId === 'daylight' ? '#181B22' : '#E8ECF2';
  const audioGold = themeId === 'daylight' ? '#9C6D1E' : '#DEC084';
  const audioGlow =
    themeId === 'daylight' ? 'rgba(24, 27, 34, 0.08)' : 'rgba(222, 192, 132, 0.16)';

  const activeSourceIndex = AUDIO_SOURCES.findIndex((s) => s.id === audioSource);
  const activeSourceSpec = AUDIO_SOURCES[activeSourceIndex] ?? AUDIO_SOURCES[0];

  const activeSceneIndex = SOUND_SCENES.findIndex((s) => s.id === soundScene);
  const activeSceneSpec = SOUND_SCENES[activeSceneIndex] ?? SOUND_SCENES[0];

  const eqPoints = activeSceneSpec.bands.map((val, i) => ({
    x: 196 + i * 22,
    y: 194 - val * 36,
  }));

  // Playlist geometry
  const safeTracks = tracks.length > 0 ? tracks : PLAYLIST_TRACKS;
  const trackCount = safeTracks.length;
  const curIdx = ((selectedTrackIndex % trackCount) + trackCount) % trackCount;
  const prevIdx = (curIdx - 1 + trackCount) % trackCount;
  const nextIdx = (curIdx + 1) % trackCount;
  const prevTrack = safeTracks[prevIdx];
  const curTrack = safeTracks[curIdx];
  const nextTrack = safeTracks[nextIdx];

  // Playlist right-side curved scrollbar arc (from +40° to +140° on right side of circle)
  const scrollTrackStart = 35;
  const scrollTrackEnd = 145;
  const scrollSpan = scrollTrackEnd - scrollTrackStart;
  const thumbSpan = Math.max(16, scrollSpan / trackCount);
  const thumbStart =
    scrollTrackStart +
    (trackCount > 1 ? (curIdx / (trackCount - 1)) * (scrollSpan - thumbSpan) : 0);
  const scrollTrackArc = describeArc(240, 240, 214, scrollTrackStart, scrollTrackEnd);
  const scrollThumbArc = describeArc(240, 240, 214, thumbStart, thumbStart + thumbSpan);

  const screenInner = (
    <>
      <svg viewBox="0 0 480 480" className="h-full w-full" role="img" aria-hidden="true">
        <defs>
          <filter id="signalGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="orbGlow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="11" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <radialGradient id="activeLensGrad" cx="38%" cy="32%" r="72%">
            <stop offset="0%" stopColor={activeSignal.core} />
            <stop offset="58%" stopColor={activeSignal.primary} />
            <stop offset="100%" stopColor={activeSignal.primary} stopOpacity="0.92" />
          </radialGradient>

          <radialGradient id="zenithAmbient" cx="50%" cy="28%" r="65%">
            <stop
              offset="0%"
              stopColor={activeSignal.primary}
              stopOpacity={themeId === 'daylight' ? '0.16' : '0.26'}
            />
            <stop
              offset="48%"
              stopColor={activeSignal.primary}
              stopOpacity={themeId === 'daylight' ? '0.05' : '0.07'}
            />
            <stop offset="100%" stopColor={activeSignal.primary} stopOpacity="0" />
          </radialGradient>

          <radialGradient id="zenithBottomAura" cx="50%" cy="86%" r="52%">
            <stop
              offset="0%"
              stopColor={activeSignal.primary}
              stopOpacity={themeId === 'daylight' ? '0.09' : '0.14'}
            />
            <stop offset="100%" stopColor={activeSignal.primary} stopOpacity="0" />
          </radialGradient>

          <radialGradient id="audioCoreWash" cx="50%" cy="50%" r="50%">
            <stop
              offset="0%"
              stopColor={audioGold}
              stopOpacity={themeId === 'daylight' ? '0.10' : '0.14'}
            />
            <stop offset="100%" stopColor={audioGold} stopOpacity="0" />
          </radialGradient>
        </defs>

        {mode === 'traffic' && (
          <>
            {dialStyle === 'arc' && (
              <g>
                {DIAL_TICKS.map((tick) => (
                  <line
                    key={tick.index}
                    x1={tick.x1}
                    y1={tick.y1}
                    x2={tick.x2}
                    y2={tick.y2}
                    stroke={tick.isMajor ? theme.tickMajor : theme.tick}
                    strokeWidth={tick.isMajor ? 1.8 : 1}
                    strokeLinecap="round"
                  />
                ))}

                <circle cx="240" cy="240" r="200" fill="none" stroke={theme.track} strokeWidth="10" />

                {progress > 0.002 && (
                  <circle
                    cx="240"
                    cy="240"
                    r="200"
                    fill="none"
                    stroke={activeSignal.primary}
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={arcMain.circumference}
                    strokeDashoffset={arcMain.dashOffset}
                    transform="rotate(-90 240 240)"
                    filter={themeId === 'daylight' ? undefined : 'url(#signalGlow)'}
                    style={{
                      transition: 'stroke-dashoffset 180ms linear, stroke 260ms ease',
                    }}
                  />
                )}

                <g>
                  <rect
                    x="180"
                    y="88"
                    width="120"
                    height="38"
                    rx="19"
                    fill={theme.housingBg}
                    stroke={theme.housingBorder}
                    strokeWidth="1.2"
                  />
                  {(['red', 'yellow', 'green'] as SignalState[]).map((state, idx) => {
                    const cx = 205 + idx * 35;
                    const isLit = state === signal;
                    return (
                      <g key={state}>
                        {isLit && (
                          <circle
                            cx={cx}
                            cy="107"
                            r="15"
                            fill={activeSignal.primary}
                            opacity={themeId === 'daylight' ? '0.2' : '0.3'}
                            className={isUrgent ? 'signal-breathe' : undefined}
                            style={{ transformOrigin: `${cx}px 107px` }}
                          />
                        )}
                        <circle
                          cx={cx}
                          cy="107"
                          r="10.5"
                          fill={isLit ? 'url(#activeLensGrad)' : theme.lensOff}
                          filter={isLit && themeId !== 'daylight' ? 'url(#orbGlow)' : undefined}
                        />
                        {isLit && (
                          <circle cx={cx - 2.6} cy="104.2" r="2.4" fill="#FFFFFF" opacity="0.48" />
                        )}
                      </g>
                    );
                  })}
                </g>

                <text
                  x="240"
                  y="272"
                  textAnchor="middle"
                  fill={theme.primaryText}
                  className="font-num"
                  style={{
                    fontSize: displaySeconds >= 100 ? '124px' : '150px',
                    fontWeight: 400,
                    letterSpacing: '-0.04em',
                    transition: 'fill 240ms ease',
                  }}
                >
                  {displaySeconds}
                </text>

                <line
                  x1="212"
                  y1="322"
                  x2="268"
                  y2="322"
                  stroke={theme.divider}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />

                <text
                  x="240"
                  y="376"
                  textAnchor="middle"
                  className="font-num"
                  style={{ letterSpacing: '-0.02em' }}
                >
                  <tspan fill={theme.secondaryText} style={{ fontSize: '44px', fontWeight: 400 }}>
                    {formattedDistance.value}
                  </tspan>
                  <tspan dx="6" fill={theme.mutedText} style={{ fontSize: '23px', fontWeight: 400 }}>
                    {formattedDistance.unit}
                  </tspan>
                </text>
              </g>
            )}

            {dialStyle === 'trilight' && (
              <g>
                <circle cx="240" cy="240" r="226" fill="none" stroke={theme.tick} strokeWidth="1" />
                <circle cx="240" cy="240" r="212" fill="none" stroke={theme.track} strokeWidth="6" />

                {progress > 0.002 && (
                  <circle
                    cx="240"
                    cy="240"
                    r="212"
                    fill="none"
                    stroke={activeSignal.primary}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={arcTri.circumference}
                    strokeDashoffset={arcTri.dashOffset}
                    transform="rotate(-90 240 240)"
                    filter={themeId === 'daylight' ? undefined : 'url(#signalGlow)'}
                    style={{
                      transition: 'stroke-dashoffset 180ms linear, stroke 260ms ease',
                    }}
                  />
                )}

                <g>
                  <rect
                    x="104"
                    y="120"
                    width="76"
                    height="240"
                    rx="38"
                    fill={theme.housingBg}
                    stroke={theme.housingBorder}
                    strokeWidth="1.5"
                  />
                  {(['red', 'yellow', 'green'] as SignalState[]).map((state, idx) => {
                    const cy = 166 + idx * 74;
                    const isLit = state === signal;
                    return (
                      <g key={state}>
                        {isLit && (
                          <circle
                            cx="142"
                            cy={cy}
                            r="31"
                            fill={activeSignal.primary}
                            opacity={themeId === 'daylight' ? '0.18' : '0.26'}
                            className={isUrgent ? 'signal-breathe' : undefined}
                            style={{ transformOrigin: `142px ${cy}px` }}
                          />
                        )}
                        <circle
                          cx="142"
                          cy={cy}
                          r="23"
                          fill={isLit ? 'url(#activeLensGrad)' : theme.lensOff}
                          filter={isLit && themeId !== 'daylight' ? 'url(#orbGlow)' : undefined}
                        />
                        {isLit && (
                          <circle cx="135.5" cy={cy - 6.5} r="5" fill="#FFFFFF" opacity="0.38" />
                        )}
                      </g>
                    );
                  })}
                </g>

                <g>
                  <text
                    x="306"
                    y="236"
                    textAnchor="middle"
                    fill={theme.primaryText}
                    className="font-num"
                    style={{
                      fontSize: displaySeconds >= 100 ? '108px' : '132px',
                      fontWeight: 400,
                      letterSpacing: '-0.04em',
                    }}
                  >
                    {displaySeconds}
                  </text>

                  <line
                    x1="234"
                    y1="274"
                    x2="378"
                    y2="274"
                    stroke={theme.divider}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />

                  <text
                    x="306"
                    y="336"
                    textAnchor="middle"
                    className="font-num"
                    style={{ letterSpacing: '-0.02em' }}
                  >
                    <tspan fill={theme.secondaryText} style={{ fontSize: '48px', fontWeight: 400 }}>
                      {formattedDistance.value}
                    </tspan>
                    <tspan dx="6" fill={theme.mutedText} style={{ fontSize: '24px', fontWeight: 400 }}>
                      {formattedDistance.unit}
                    </tspan>
                  </text>
                </g>
              </g>
            )}

            {dialStyle === 'zenith' && (
              <g>
                <circle cx="240" cy="240" r="240" fill="url(#zenithAmbient)" />
                <circle cx="240" cy="240" r="240" fill="url(#zenithBottomAura)" />

                <circle cx="240" cy="240" r="212" fill="none" stroke={theme.track} strokeWidth="2.5" />

                {progress > 0.002 && (
                  <g>
                    <circle
                      cx="240"
                      cy="240"
                      r="212"
                      fill="none"
                      stroke={activeSignal.primary}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray={arcZenith.circumference}
                      strokeDashoffset={arcZenith.dashOffset}
                      transform="rotate(-90 240 240)"
                      style={{
                        transition: 'stroke-dashoffset 180ms linear, stroke 260ms ease',
                      }}
                    />
                    <circle
                      cx={arcZenith.tipX}
                      cy={arcZenith.tipY}
                      r="7"
                      fill={activeSignal.core}
                      filter={themeId === 'daylight' ? undefined : 'url(#signalGlow)'}
                      style={{ transition: 'cx 180ms linear, cy 180ms linear' }}
                    />
                  </g>
                )}

                <g>
                  <circle
                    cx="240"
                    cy="112"
                    r="30"
                    fill="none"
                    stroke={activeSignal.primary}
                    strokeWidth="1.2"
                    opacity="0.36"
                  />
                  <circle
                    cx="240"
                    cy="112"
                    r="21"
                    fill="url(#activeLensGrad)"
                    filter={themeId === 'daylight' ? undefined : 'url(#orbGlow)'}
                    className={isUrgent ? 'signal-breathe' : undefined}
                    style={{ transformOrigin: '240px 112px' }}
                  />
                  {signal === 'red' && (
                    <line
                      x1="231"
                      y1="112"
                      x2="249"
                      y2="112"
                      stroke={themeId === 'daylight' ? '#FFFFFF' : '#190808'}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      opacity="0.88"
                    />
                  )}
                  {signal === 'yellow' && (
                    <g opacity="0.88">
                      <line
                        x1="234"
                        y1="106"
                        x2="234"
                        y2="118"
                        stroke="#231604"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                      <line
                        x1="246"
                        y1="106"
                        x2="246"
                        y2="118"
                        stroke="#231604"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                    </g>
                  )}
                  {signal === 'green' && (
                    <path
                      d="M233 115 L240 107 L247 115"
                      fill="none"
                      stroke="#052116"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.88"
                    />
                  )}
                </g>

                <text
                  x="240"
                  y="276"
                  textAnchor="middle"
                  fill={theme.primaryText}
                  className="font-num"
                  style={{
                    fontSize: displaySeconds >= 100 ? '132px' : '162px',
                    fontWeight: 300,
                    letterSpacing: '-0.045em',
                  }}
                >
                  {displaySeconds}
                </text>

                <text
                  x="240"
                  y="376"
                  textAnchor="middle"
                  className="font-num"
                  style={{ letterSpacing: '-0.015em' }}
                >
                  <tspan fill={theme.secondaryText} style={{ fontSize: '42px', fontWeight: 400 }}>
                    {formattedDistance.value}
                  </tspan>
                  <tspan dx="6" fill={theme.mutedText} style={{ fontSize: '21px', fontWeight: 400 }}>
                    {formattedDistance.unit}
                  </tspan>
                </text>
              </g>
            )}
          </>
        )}

        {/* ================= MUSIC COMMAND-ONLY DIAL ================= */}
        {mode === 'music' && (
          <g>
            {VOLUME_TICKS.map((tick) => (
              <line
                key={tick.index}
                x1={tick.x1}
                y1={tick.y1}
                x2={tick.x2}
                y2={tick.y2}
                stroke={tick.isMajor ? theme.tickMajor : theme.tick}
                strokeWidth={tick.isMajor ? 1.8 : 1}
                strokeLinecap="round"
              />
            ))}

            <path
              d={volTrackPath}
              fill="none"
              stroke={theme.track}
              strokeWidth="7"
              strokeLinecap="round"
            />

            {volActivePath && (
              <g>
                <path
                  d={volActivePath}
                  fill="none"
                  stroke={audioAccent}
                  strokeWidth="7"
                  strokeLinecap="round"
                  style={{ transition: 'stroke 200ms ease' }}
                />
                <circle cx={volTipX} cy={volTipY} r="6" fill={audioAccent} />
              </g>
            )}

            <text
              x="240"
              y="124"
              textAnchor="middle"
              fill={theme.mutedText}
              style={{ fontSize: '18px', fontWeight: 400, letterSpacing: '0.08em' }}
            >
              播放指令 · 无解码
            </text>

            <g
              opacity={pressedZone === 'prev' ? 1 : 0.72}
              style={{ transition: 'opacity 140ms ease' }}
            >
              <line
                x1="108"
                y1="226"
                x2="108"
                y2="254"
                stroke={theme.primaryText}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <polygon points="132,226 113,240 132,254" fill={theme.primaryText} />
            </g>

            <g>
              <circle
                cx="240"
                cy="240"
                r="58"
                fill={theme.housingBg}
                stroke={pressedZone === 'play_pause' ? audioAccent : theme.housingBorder}
                strokeWidth="1.8"
              />
              {musicActive ? (
                <g>
                  <rect x="225" y="220" width="9" height="40" rx="3" fill={theme.primaryText} />
                  <rect x="246" y="220" width="9" height="40" rx="3" fill={theme.primaryText} />
                </g>
              ) : (
                <polygon points="228,218 263,240 228,262" fill={theme.primaryText} />
              )}
            </g>

            <g
              opacity={pressedZone === 'next' ? 1 : 0.72}
              style={{ transition: 'opacity 140ms ease' }}
            >
              <polygon points="348,226 367,240 348,254" fill={theme.primaryText} />
              <line
                x1="372"
                y1="226"
                x2="372"
                y2="254"
                stroke={theme.primaryText}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </g>

            <text
              x="240"
              y="336"
              textAnchor="middle"
              fill={theme.mutedText}
              className="font-spec"
              style={{ fontSize: '15px', fontWeight: 400 }}
            >
              {lastCommand ? `${lastCommand.label} · ${lastCommand.payload}` : '等待触发控制指令'}
            </text>

            <text
              x="240"
              y="404"
              textAnchor="middle"
              className="font-num"
              style={{ letterSpacing: '-0.02em' }}
            >
              <tspan fill={theme.primaryText} style={{ fontSize: '42px', fontWeight: 400 }}>
                {musicMuted ? '静音' : volClamped}
              </tspan>
              {!musicMuted && (
                <tspan dx="4" fill={theme.mutedText} style={{ fontSize: '20px', fontWeight: 400 }}>
                  %
                </tspan>
              )}
            </text>
          </g>
        )}

        {/* ================= AUDIO SOURCE DIAL (高电平 / 低电平 / U盘 / 光纤 / 蓝牙) ================= */}
        {mode === 'source' && (
          <g>
            <circle cx="240" cy="240" r="145" fill="url(#audioCoreWash)" />

            <circle
              cx="240"
              cy="240"
              r="112"
              fill={theme.housingBg}
              stroke={theme.housingBorder}
              strokeWidth="1.5"
            />

            {AUDIO_SOURCES.map((src, idx) => {
              const centerDeg = idx * 72;
              const startDeg = centerDeg - 28;
              const endDeg = centerDeg + 28;
              const isActive = src.id === audioSource;
              const arcD = describeArc(240, 240, 212, startDeg, endDeg);
              const labelPos = polarPoint(240, 240, 166, centerDeg);

              return (
                <g key={src.id}>
                  <path
                    d={arcD}
                    fill="none"
                    stroke={isActive ? audioGold : theme.track}
                    strokeWidth={isActive ? 7 : 4}
                    strokeLinecap="round"
                    style={{ transition: 'stroke 220ms ease, stroke-width 220ms ease' }}
                  />
                  {isActive && (
                    <circle
                      cx={polarPoint(240, 240, 212, centerDeg).x}
                      cy={polarPoint(240, 240, 212, centerDeg).y}
                      r="5.5"
                      fill={themeId === 'daylight' ? '#FFFFFF' : '#FFF7E6'}
                    />
                  )}
                  <text
                    x={labelPos.x}
                    y={labelPos.y + 7}
                    textAnchor="middle"
                    fill={isActive ? theme.primaryText : theme.mutedText}
                    style={{
                      fontSize: isActive ? '20px' : '17px',
                      fontWeight: isActive ? 500 : 400,
                      transition: 'fill 200ms ease',
                    }}
                  >
                    {src.label}
                  </text>
                </g>
              );
            })}

            <g>
              {activeSourceSpec.id === 'high' && (
                <g stroke={audioGold} strokeWidth="2.4" fill="none" strokeLinecap="round">
                  <path d="M214 212 L225 212 L232 194 L240 222 L248 190 L255 212 L266 212" />
                </g>
              )}
              {activeSourceSpec.id === 'low' && (
                <g stroke={audioGold} strokeWidth="2.4" fill="none">
                  <circle cx="227" cy="208" r="10" />
                  <circle cx="227" cy="208" r="3" fill={audioGold} />
                  <circle cx="253" cy="208" r="10" />
                  <circle cx="253" cy="208" r="3" fill={audioGold} />
                </g>
              )}
              {activeSourceSpec.id === 'usb' && (
                <g stroke={audioGold} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="229" y="198" width="22" height="24" rx="4" />
                  <rect x="234" y="189" width="12" height="9" rx="1.5" />
                  <line x1="238" y1="193" x2="238" y2="194" />
                  <line x1="242" y1="193" x2="242" y2="194" />
                </g>
              )}
              {activeSourceSpec.id === 'optical' && (
                <g stroke={audioGold} strokeWidth="2.2" fill="none" strokeLinecap="round">
                  <circle cx="240" cy="208" r="5" fill={audioGold} />
                  <circle cx="240" cy="208" r="12" opacity="0.65" />
                  <circle cx="240" cy="208" r="19" opacity="0.3" />
                </g>
              )}
              {activeSourceSpec.id === 'bluetooth' && (
                <g stroke={audioGold} strokeWidth="2.3" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="233,198 248,214 240,222 240,190 248,198 233,214" />
                </g>
              )}

              <text
                x="240"
                y="264"
                textAnchor="middle"
                fill={theme.primaryText}
                style={{ fontSize: '36px', fontWeight: 500, letterSpacing: '0.02em' }}
              >
                {activeSourceSpec.label}
              </text>
              <text
                x="240"
                y="296"
                textAnchor="middle"
                fill={theme.mutedText}
                className="font-spec"
                style={{ fontSize: '13px', letterSpacing: '0.08em' }}
              >
                {activeSourceSpec.subLabel}
              </text>
            </g>
          </g>
        )}

        {/* ================= SOUND SCENE DIAL (摇滚 / 流行 / 人声 / 重低音 / 古典) ================= */}
        {mode === 'scene' && (
          <g>
            <circle cx="240" cy="240" r="145" fill="url(#audioCoreWash)" />

            {SOUND_SCENES.map((scn, idx) => {
              const centerDeg = idx * 72;
              const startDeg = centerDeg - 28;
              const endDeg = centerDeg + 28;
              const isActive = scn.id === soundScene;
              const arcD = describeArc(240, 240, 212, startDeg, endDeg);
              const labelPos = polarPoint(240, 240, 166, centerDeg);

              return (
                <g key={scn.id}>
                  <path
                    d={arcD}
                    fill="none"
                    stroke={isActive ? audioGold : theme.track}
                    strokeWidth={isActive ? 7 : 4}
                    strokeLinecap="round"
                    style={{ transition: 'stroke 220ms ease, stroke-width 220ms ease' }}
                  />
                  {isActive && (
                    <circle
                      cx={polarPoint(240, 240, 212, centerDeg).x}
                      cy={polarPoint(240, 240, 212, centerDeg).y}
                      r="5.5"
                      fill={themeId === 'daylight' ? '#FFFFFF' : '#FFF7E6'}
                    />
                  )}
                  <text
                    x={labelPos.x}
                    y={labelPos.y + 7}
                    textAnchor="middle"
                    fill={isActive ? theme.primaryText : theme.mutedText}
                    style={{
                      fontSize: isActive ? '20px' : '17px',
                      fontWeight: isActive ? 500 : 400,
                      transition: 'fill 200ms ease',
                    }}
                  >
                    {scn.label}
                  </text>
                </g>
              );
            })}

            <circle
              cx="240"
              cy="240"
              r="112"
              fill={theme.housingBg}
              stroke={theme.housingBorder}
              strokeWidth="1.5"
            />

            <g>
              {eqPoints.map((pt, i) => (
                <g key={i}>
                  <line
                    x1={pt.x}
                    y1={206}
                    x2={pt.x}
                    y2={pt.y}
                    stroke={audioGold}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    opacity="0.85"
                    style={{ transition: 'y2 240ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                  />
                  <line
                    x1={pt.x}
                    y1={154}
                    x2={pt.x}
                    y2={206}
                    stroke={theme.track}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    opacity="0.5"
                  />
                </g>
              ))}
            </g>

            <text
              x="240"
              y="264"
              textAnchor="middle"
              fill={theme.primaryText}
              style={{ fontSize: '38px', fontWeight: 500, letterSpacing: '0.02em' }}
            >
              {activeSceneSpec.label}
            </text>
            <text
              x="240"
              y="296"
              textAnchor="middle"
              fill={theme.mutedText}
              className="font-spec"
              style={{ fontSize: '13px', letterSpacing: '0.1em' }}
            >
              {`0${activeSceneIndex + 1} / 05`}
            </text>
          </g>
        )}

        {/* ================= PLAYLIST DIAL (歌曲列表 · 仅选曲指令) ================= */}
        {mode === 'playlist' && (
          <g>
            {/* Outer delicate 360° circle + right-side curved scroll indicator */}
            <circle cx="240" cy="240" r="224" fill="none" stroke={theme.tick} strokeWidth="1" />
            <path
              d={scrollTrackArc}
              fill="none"
              stroke={theme.track}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d={scrollThumbArc}
              fill="none"
              stroke={audioGold}
              strokeWidth="5"
              strokeLinecap="round"
            />

            {/* Top header */}
            <text
              x="240"
              y="88"
              textAnchor="middle"
              fill={theme.mutedText}
              style={{ fontSize: '16px', letterSpacing: '0.08em' }}
            >
              歌曲列表 · 选曲指令
            </text>

            {/* Previous track (muted top slot) */}
            <text
              x="240"
              y="156"
              textAnchor="middle"
              fill={theme.mutedText}
              style={{ fontSize: '20px', fontWeight: 400 }}
            >
              {truncateLabel(prevTrack.title, 10)}
            </text>

            {/* Focused center row hairlines */}
            <line
              x1="92"
              y1="194"
              x2="388"
              y2="194"
              stroke={theme.divider}
              strokeWidth="1.2"
            />
            <line
              x1="92"
              y1="296"
              x2="388"
              y2="296"
              stroke={theme.divider}
              strokeWidth="1.2"
            />

            {/* Active track title & artist */}
            <text
              x="240"
              y="242"
              textAnchor="middle"
              fill={theme.primaryText}
              style={{ fontSize: '30px', fontWeight: 500, letterSpacing: '-0.01em' }}
            >
              {truncateLabel(curTrack.title, 9)}
            </text>
            <text
              x="240"
              y="276"
              textAnchor="middle"
              fill={audioGold}
              style={{ fontSize: '16px', fontWeight: 400 }}
            >
              {`${curTrack.artist} · ${String(curTrack.index).padStart(2, '0')}`}
            </text>

            {/* Next track (muted bottom slot) */}
            <text
              x="240"
              y="344"
              textAnchor="middle"
              fill={theme.mutedText}
              style={{ fontSize: '20px', fontWeight: 400 }}
            >
              {truncateLabel(nextTrack.title, 10)}
            </text>

            {/* Bottom index or command confirmation */}
            <text
              x="240"
              y="404"
              textAnchor="middle"
              fill={theme.mutedText}
              className="font-spec"
              style={{ fontSize: '14px', letterSpacing: '0.08em' }}
            >
              {lastTrackAck ??
                `${String(curIdx + 1).padStart(2, '0')} / ${String(trackCount).padStart(2, '0')} · ${curTrack.uartCmd}`}
            </text>
          </g>
        )}
      </svg>

      {/* Touch hit zones for music command-only screen */}
      {mode === 'music' && (
        <div className="absolute inset-0 flex items-center justify-between px-[8%]">
          <button
            type="button"
            onClick={() => triggerMusicZone('prev')}
            aria-label="发送上一曲指令"
            className="h-[34%] w-[24%] rounded-full focus-visible:outline-2 focus-visible:outline-white/50"
          />
          <button
            type="button"
            onClick={() => triggerMusicZone('play_pause')}
            onPointerDown={() => setIsPressed(true)}
            onPointerUp={() => setIsPressed(false)}
            onPointerLeave={() => setIsPressed(false)}
            aria-label={musicActive ? '发送暂停指令' : '发送播放指令'}
            className="h-[38%] w-[38%] rounded-full focus-visible:outline-2 focus-visible:outline-white/50"
          />
          <button
            type="button"
            onClick={() => triggerMusicZone('next')}
            aria-label="发送下一曲指令"
            className="h-[34%] w-[24%] rounded-full focus-visible:outline-2 focus-visible:outline-white/50"
          />
        </div>
      )}

      {/* Touch hit zones for 5-way audio source dial */}
      {mode === 'source' && (
        <div className="absolute inset-0">
          {AUDIO_SOURCES.map((src, idx) => {
            const pos = polarPoint(50, 50, 35, idx * 72);
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => {
                  playDetent(true);
                  onSelectSource(src.id);
                }}
                aria-label={`选择${src.label}音源`}
                style={{
                  left: `${pos.x - 12}%`,
                  top: `${pos.y - 12}%`,
                  width: '24%',
                  height: '24%',
                }}
                className="absolute rounded-full focus-visible:outline-2 focus-visible:outline-white/50"
              />
            );
          })}
          <button
            type="button"
            onClick={handleScreenCycleClick}
            onPointerDown={() => setIsPressed(true)}
            onPointerUp={() => setIsPressed(false)}
            onPointerLeave={() => setIsPressed(false)}
            aria-label={`当前音源${activeSourceSpec.label}，点击切换下一音源`}
            className="absolute left-[28%] top-[28%] h-[44%] w-[44%] rounded-full focus-visible:outline-2 focus-visible:outline-white/50"
          />
        </div>
      )}

      {/* Touch hit zones for 5-scene dial */}
      {mode === 'scene' && (
        <div className="absolute inset-0">
          {SOUND_SCENES.map((scn, idx) => {
            const pos = polarPoint(50, 50, 35, idx * 72);
            return (
              <button
                key={scn.id}
                type="button"
                onClick={() => {
                  playDetent(true);
                  onSelectScene(scn.id);
                }}
                aria-label={`选择${scn.label}场景`}
                style={{
                  left: `${pos.x - 12}%`,
                  top: `${pos.y - 12}%`,
                  width: '24%',
                  height: '24%',
                }}
                className="absolute rounded-full focus-visible:outline-2 focus-visible:outline-white/50"
              />
            );
          })}
          <button
            type="button"
            onClick={handleScreenCycleClick}
            onPointerDown={() => setIsPressed(true)}
            onPointerUp={() => setIsPressed(false)}
            onPointerLeave={() => setIsPressed(false)}
            aria-label={`当前场景${activeSceneSpec.label}，点击切换下一场景`}
            className="absolute left-[28%] top-[28%] h-[44%] w-[44%] rounded-full focus-visible:outline-2 focus-visible:outline-white/50"
          />
        </div>
      )}

      {/* Touch hit zones for playlist dial (top prev / center select / bottom next) */}
      {mode === 'playlist' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <button
            type="button"
            onClick={() => {
              playDetent(false);
              onSelectTrack(prevIdx, false);
            }}
            aria-label={`上一首：${prevTrack.title}`}
            className="h-[22%] w-[72%] rounded-full focus-visible:outline-2 focus-visible:outline-white/50"
          />
          <button
            type="button"
            onClick={() => {
              playDetent(true);
              onSelectTrack(curIdx, true);
            }}
            onPointerDown={() => setIsPressed(true)}
            onPointerUp={() => setIsPressed(false)}
            onPointerLeave={() => setIsPressed(false)}
            aria-label={`发送选曲播放指令：${curTrack.title}`}
            className="h-[24%] w-[82%] rounded-xl focus-visible:outline-2 focus-visible:outline-white/50"
          />
          <button
            type="button"
            onClick={() => {
              playDetent(false);
              onSelectTrack(nextIdx, false);
            }}
            aria-label={`下一首：${nextTrack.title}`}
            className="h-[22%] w-[72%] rounded-full focus-visible:outline-2 focus-visible:outline-white/50"
          />
        </div>
      )}

      {/* Optional subtle 2.5D curved watch-glass specular reflection */}
      {glassReflection && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              'linear-gradient(142deg, rgba(255,255,255,0.085) 0%, rgba(255,255,255,0.025) 26%, transparent 48%, rgba(255,255,255,0.018) 92%, rgba(255,255,255,0.045) 100%)',
          }}
        />
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          boxShadow: 'inset 0 0 28px rgba(0, 0, 0, 0.36)',
        }}
      />
    </>
  );

  const haloBackground =
    mode === 'traffic'
      ? `radial-gradient(circle, ${activeSignal.glow} 0%, transparent 66%)`
      : `radial-gradient(circle, ${audioGlow} 0%, transparent 66%)`;

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute rounded-full blur-3xl transition-all duration-700"
        style={{
          width: `${outerPx * 1.18}px`,
          height: `${outerPx * 1.18}px`,
          background: haloBackground,
          opacity: themeId === 'daylight' ? 0.35 : 0.72,
        }}
      />

      <div
        className="knob-burgundy-base relative flex items-center justify-center rounded-full transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{
          width: `${outerPx}px`,
          height: `${outerPx}px`,
          transform: isPressed ? 'scale(0.985)' : 'scale(1)',
          boxShadow:
            '0 38px 90px -24px rgba(0, 0, 0, 0.90), 0 12px 30px -10px rgba(0, 0, 0, 0.68), 0 0 0 1px rgba(196, 62, 88, 0.34)',
        }}
        onWheel={handleWheel}
      >
        <div
          ref={ringRef}
          onPointerDown={handleBezelPointerDown}
          onPointerMove={handleBezelPointerMove}
          onPointerUp={handleBezelPointerUp}
          onPointerCancel={handleBezelPointerUp}
          title={
            mode === 'traffic'
              ? '拖动旋转外环调节距离'
              : mode === 'music'
                ? '拖动旋转外环调节音量指令'
                : mode === 'source'
                  ? '拖动旋转外环切换音源'
                  : mode === 'scene'
                    ? '拖动旋转外环切换场景'
                    : '拖动旋转外环滚动歌曲列表'
          }
          className={`knob-knurl absolute inset-0 rounded-full ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          style={{
            transform: `rotate(${knobAngle}deg)`,
            transition: isDragging ? 'none' : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[7px] h-[5px] w-[2px] -translate-x-1/2 rounded-full bg-rose-100/75"
          />
        </div>

        <div
          aria-hidden="true"
          className="knob-chamfer pointer-events-none absolute rounded-full"
          style={{
            inset: `${Math.round(sizeSpec.bezelPx * 0.36)}px`,
            boxShadow: 'inset 0 1px 1px rgba(255,196,208,0.28), inset 0 -2px 6px rgba(18,2,6,0.85)',
          }}
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full bg-[#090406]"
          style={{
            inset: `${Math.round(sizeSpec.bezelPx * 0.72)}px`,
            boxShadow: 'inset 0 3px 10px rgba(0,0,0,0.95)',
          }}
        />

        {mode === 'traffic' ? (
          <button
            type="button"
            onClick={handleScreenCycleClick}
            onPointerDown={() => setIsPressed(true)}
            onPointerUp={() => setIsPressed(false)}
            onPointerLeave={() => setIsPressed(false)}
            aria-label={`当前${activeSignal.label}，倒计时${displaySeconds}秒，距离${formattedDistance.value}${formattedDistance.unit}。点击屏幕切换灯色`}
            className="group relative overflow-hidden rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/50"
            style={{
              width: `${sizeSpec.screenPx}px`,
              height: `${sizeSpec.screenPx}px`,
              background: `radial-gradient(circle at 50% 42%, ${theme.bgCenter} 0%, ${theme.bg} 78%)`,
              boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)',
            }}
          >
            {screenInner}
          </button>
        ) : (
          <div
            role="group"
            aria-label={
              mode === 'music'
                ? '音乐播放指令控制屏（仅发送指令，无音频解码）'
                : mode === 'source'
                  ? '音源切换表盘'
                  : mode === 'scene'
                    ? '场景音效表盘'
                    : '歌曲列表选曲表盘'
            }
            className="relative overflow-hidden rounded-full"
            style={{
              width: `${sizeSpec.screenPx}px`,
              height: `${sizeSpec.screenPx}px`,
              background: `radial-gradient(circle at 50% 42%, ${theme.bgCenter} 0%, ${theme.bg} 78%)`,
              boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)',
            }}
          >
            {screenInner}
          </div>
        )}
      </div>

      <div className="mt-8 flex items-center gap-3 text-xs text-white/40">
        {mode === 'traffic' && (
          <>
            <span>点击屏面切换灯色</span>
            <span aria-hidden="true">·</span>
            <span>拖动外环或滚轮调节距离</span>
          </>
        )}
        {mode === 'music' && (
          <>
            <span>点击屏面发送上一曲 / 播放暂停 / 下一曲</span>
            <span aria-hidden="true">·</span>
            <span>旋转外环输出音量指令</span>
          </>
        )}
        {mode === 'source' && (
          <>
            <span>点击方位或中心切换音源</span>
            <span aria-hidden="true">·</span>
            <span>旋转外环步进选择</span>
          </>
        )}
        {mode === 'scene' && (
          <>
            <span>点击场景或中心切换声场</span>
            <span aria-hidden="true">·</span>
            <span>旋转外环步进选择</span>
          </>
        )}
        {mode === 'playlist' && (
          <>
            <span>旋转外环滚动列表</span>
            <span aria-hidden="true">·</span>
            <span>点击中间曲目发送选曲指令</span>
          </>
        )}
        <span aria-hidden="true">·</span>
        <span className="font-spec">{sizeSpec.screenPx === 240 ? '240×240' : '480×480'}</span>
      </div>
    </div>
  );
}
