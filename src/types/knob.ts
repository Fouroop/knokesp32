export type KnobMode = 'traffic' | 'music' | 'source' | 'scene' | 'playlist';

export type SignalState = 'red' | 'yellow' | 'green';

export type DialStyle = 'arc' | 'trilight' | 'zenith';

export type ScreenTheme = 'obsidian' | 'slate' | 'daylight';

export type PreviewScale = 'studio' | '480' | '240';

export type MusicProtocol = 'ble_hid' | 'avrcp' | 'uart';

export type MusicCommandId = 'play_pause' | 'prev' | 'next' | 'vol_up' | 'vol_down' | 'mute';

export type AudioSourceId = 'high' | 'low' | 'usb' | 'optical' | 'bluetooth';

export type SoundSceneId = 'rock' | 'pop' | 'vocal' | 'bass' | 'classical';

export interface PlaylistTrack {
  index: number;
  title: string;
  artist: string;
  uartCmd: string;
}

export interface MusicCommandSpec {
  id: MusicCommandId;
  label: string;
  hidUsage: string;
  avrcpOp: string;
  uartCmd: string;
}

export interface MusicCommandLog {
  seq: number;
  id: string;
  label: string;
  payload: string;
  timeText: string;
}

export interface AudioSourceSpec {
  id: AudioSourceId;
  label: string;
  subLabel: string;
  uartCmd: string;
  dspReg: string;
}

export interface SoundSceneSpec {
  id: SoundSceneId;
  label: string;
  subLabel: string;
  uartCmd: string;
  dspReg: string;
  /** 5 normalized acoustic profile heights (0..1) for static preset curve visualization */
  bands: [number, number, number, number, number];
}

export interface SignalPalette {
  label: string;
  primary: string;
  core: string;
  glow: string;
  softText: string;
  trackTint: string;
}

export interface ThemePalette {
  id: ScreenTheme;
  name: string;
  bg: string;
  bgCenter: string;
  primaryText: string;
  secondaryText: string;
  mutedText: string;
  track: string;
  tick: string;
  tickMajor: string;
  housingBg: string;
  housingBorder: string;
  lensOff: string;
  divider: string;
  signals: Record<SignalState, SignalPalette>;
}

export const DEFAULT_DURATIONS: Record<SignalState, number> = {
  red: 35,
  yellow: 4,
  green: 28,
};

export const THEME_PALETTES: Record<ScreenTheme, ThemePalette> = {
  obsidian: {
    id: 'obsidian',
    name: '曜石黑',
    bg: '#000000',
    bgCenter: '#07080B',
    primaryText: '#F5F6F8',
    secondaryText: 'rgba(245, 246, 248, 0.72)',
    mutedText: 'rgba(245, 246, 248, 0.42)',
    track: 'rgba(255, 255, 255, 0.085)',
    tick: 'rgba(255, 255, 255, 0.12)',
    tickMajor: 'rgba(255, 255, 255, 0.34)',
    housingBg: '#0E1015',
    housingBorder: 'rgba(255, 255, 255, 0.075)',
    lensOff: '#1A1D24',
    divider: 'rgba(255, 255, 255, 0.10)',
    signals: {
      red: {
        label: '红灯',
        primary: '#E84A43',
        core: '#FF7B73',
        glow: 'rgba(232, 74, 67, 0.24)',
        softText: '#FF7B73',
        trackTint: 'rgba(232, 74, 67, 0.16)',
      },
      yellow: {
        label: '黄灯',
        primary: '#EFA93A',
        core: '#FFD27A',
        glow: 'rgba(239, 169, 58, 0.24)',
        softText: '#FFD27A',
        trackTint: 'rgba(239, 169, 58, 0.16)',
      },
      green: {
        label: '绿灯',
        primary: '#2CC98E',
        core: '#74F0BE',
        glow: 'rgba(44, 201, 142, 0.22)',
        softText: '#6BE8B6',
        trackTint: 'rgba(44, 201, 142, 0.15)',
      },
    },
  },
  slate: {
    id: 'slate',
    name: '深钛灰',
    bg: '#0E1117',
    bgCenter: '#161B24',
    primaryText: '#F0F2F5',
    secondaryText: 'rgba(240, 242, 245, 0.72)',
    mutedText: 'rgba(240, 242, 245, 0.44)',
    track: 'rgba(255, 255, 255, 0.10)',
    tick: 'rgba(255, 255, 255, 0.14)',
    tickMajor: 'rgba(255, 255, 255, 0.36)',
    housingBg: '#090C11',
    housingBorder: 'rgba(255, 255, 255, 0.08)',
    lensOff: '#1B202B',
    divider: 'rgba(255, 255, 255, 0.12)',
    signals: {
      red: {
        label: '红灯',
        primary: '#E6524B',
        core: '#FF8680',
        glow: 'rgba(230, 82, 75, 0.22)',
        softText: '#FF8680',
        trackTint: 'rgba(230, 82, 75, 0.15)',
      },
      yellow: {
        label: '黄灯',
        primary: '#ECB047',
        core: '#FFD98E',
        glow: 'rgba(236, 176, 71, 0.22)',
        softText: '#FFD98E',
        trackTint: 'rgba(236, 176, 71, 0.15)',
      },
      green: {
        label: '绿灯',
        primary: '#36C892',
        core: '#82F2C6',
        glow: 'rgba(54, 200, 146, 0.22)',
        softText: '#77EABB',
        trackTint: 'rgba(54, 200, 146, 0.14)',
      },
    },
  },
  daylight: {
    id: 'daylight',
    name: '昼光白',
    bg: '#F2F3F5',
    bgCenter: '#FFFFFF',
    primaryText: '#111318',
    secondaryText: 'rgba(17, 19, 24, 0.72)',
    mutedText: 'rgba(17, 19, 24, 0.44)',
    track: 'rgba(17, 19, 24, 0.08)',
    tick: 'rgba(17, 19, 24, 0.12)',
    tickMajor: 'rgba(17, 19, 24, 0.30)',
    housingBg: '#E4E6EB',
    housingBorder: 'rgba(17, 19, 24, 0.08)',
    lensOff: '#CFD3DC',
    divider: 'rgba(17, 19, 24, 0.10)',
    signals: {
      red: {
        label: '红灯',
        primary: '#D93B33',
        core: '#F0635B',
        glow: 'rgba(217, 59, 51, 0.18)',
        softText: '#C8322A',
        trackTint: 'rgba(217, 59, 51, 0.12)',
      },
      yellow: {
        label: '黄灯',
        primary: '#D98E1A',
        core: '#F2B249',
        glow: 'rgba(217, 142, 26, 0.18)',
        softText: '#B87510',
        trackTint: 'rgba(217, 142, 26, 0.12)',
      },
      green: {
        label: '绿灯',
        primary: '#149E6A',
        core: '#36C991',
        glow: 'rgba(20, 158, 106, 0.16)',
        softText: '#0F8558',
        trackTint: 'rgba(20, 158, 106, 0.12)',
      },
    },
  },
};

export const DIAL_OPTIONS: Array<{ id: DialStyle; name: string; desc: string }> = [
  { id: 'arc', name: '光环', desc: '全弧进度与顶部三灯' },
  { id: 'trilight', name: '三灯', desc: '经典竖排灯柱与大字' },
  { id: 'zenith', name: '极曜', desc: '单核几何灯标与光晕' },
];

export const SIGNAL_ORDER: SignalState[] = ['red', 'green', 'yellow'];

export function nextSignal(current: SignalState): SignalState {
  if (current === 'red') return 'green';
  if (current === 'green') return 'yellow';
  return 'red';
}

export function formatDistance(meters: number): { value: string; unit: string } {
  const clamped = Math.max(0, Math.round(meters));
  if (clamped >= 1000) {
    const km = clamped / 1000;
    return {
      value: km >= 10 ? km.toFixed(0) : km.toFixed(1),
      unit: 'km',
    };
  }
  return { value: String(clamped), unit: 'm' };
}

export function hexToRgb565(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const rgb565 = ((r & 0xf8) << 8) | ((g & 0xfc) << 3) | (b >> 3);
  return '0x' + rgb565.toString(16).toUpperCase().padStart(4, '0');
}

export const PREVIEW_SIZES: Record<PreviewScale, { label: string; screenPx: number; bezelPx: number }> = {
  studio: { label: '放大预览', screenPx: 384, bezelPx: 34 },
  '480': { label: '480px', screenPx: 300, bezelPx: 26 },
  '240': { label: '240px', screenPx: 240, bezelPx: 22 },
};

export const MUSIC_PROTOCOL_OPTIONS: Array<{ id: MusicProtocol; name: string; desc: string }> = [
  { id: 'ble_hid', name: 'BLE HID', desc: '媒体键直连手机/车机' },
  { id: 'avrcp', name: 'AVRCP', desc: '经典蓝牙音频指令通道' },
  { id: 'uart', name: '串口指令', desc: 'AT 指令透传主控' },
];

export const MUSIC_COMMANDS: Record<MusicCommandId, MusicCommandSpec> = {
  play_pause: {
    id: 'play_pause',
    label: '播放 / 暂停',
    hidUsage: '0xCD',
    avrcpOp: 'OP_PLAY_PAUSE',
    uartCmd: 'AT+CMD=PLAY_PAUSE',
  },
  prev: {
    id: 'prev',
    label: '上一曲',
    hidUsage: '0xB6',
    avrcpOp: 'OP_BACKWARD',
    uartCmd: 'AT+CMD=PREV',
  },
  next: {
    id: 'next',
    label: '下一曲',
    hidUsage: '0xB5',
    avrcpOp: 'OP_FORWARD',
    uartCmd: 'AT+CMD=NEXT',
  },
  vol_up: {
    id: 'vol_up',
    label: '音量 +',
    hidUsage: '0xE9',
    avrcpOp: 'OP_VOL_UP',
    uartCmd: 'AT+CMD=VOL_UP',
  },
  vol_down: {
    id: 'vol_down',
    label: '音量 -',
    hidUsage: '0xEA',
    avrcpOp: 'OP_VOL_DOWN',
    uartCmd: 'AT+CMD=VOL_DOWN',
  },
  mute: {
    id: 'mute',
    label: '静音切换',
    hidUsage: '0xE2',
    avrcpOp: 'OP_MUTE',
    uartCmd: 'AT+CMD=MUTE',
  },
};

export function formatCommandPayload(cmd: MusicCommandId, protocol: MusicProtocol): string {
  const spec = MUSIC_COMMANDS[cmd];
  if (protocol === 'ble_hid') return `HID ${spec.hidUsage}`;
  if (protocol === 'avrcp') return spec.avrcpOp;
  return spec.uartCmd;
}

export const DEFAULT_DIAL_ORDER: KnobMode[] = [
  'traffic',
  'music',
  'source',
  'scene',
  'playlist',
];

export const KNOB_MODE_META: Record<
  KnobMode,
  { id: KnobMode; label: string; desc: string; cEnum: string }
> = {
  traffic: { id: 'traffic', label: '红绿灯', desc: '信号灯与倒计时', cEnum: 'PAGE_TRAFFIC' },
  music: { id: 'music', label: '音乐指令', desc: '纯控制 · 无解码', cEnum: 'PAGE_MUSIC_CMD' },
  source: { id: 'source', label: '音源切换', desc: '五路输入选择', cEnum: 'PAGE_AUDIO_SRC' },
  scene: { id: 'scene', label: '场景音效', desc: '五种声场预设', cEnum: 'PAGE_DSP_SCENE' },
  playlist: { id: 'playlist', label: '歌曲列表', desc: '目录选曲指令', cEnum: 'PAGE_PLAYLIST' },
};

export const AUDIO_SOURCES: AudioSourceSpec[] = [
  {
    id: 'high',
    label: '高电平',
    subLabel: 'HIGH LEVEL',
    uartCmd: 'AT+SRC=HIGH',
    dspReg: '0x01',
  },
  {
    id: 'low',
    label: '低电平',
    subLabel: 'LOW / RCA',
    uartCmd: 'AT+SRC=LOW',
    dspReg: '0x02',
  },
  {
    id: 'usb',
    label: 'U盘',
    subLabel: 'USB DRIVE',
    uartCmd: 'AT+SRC=USB',
    dspReg: '0x03',
  },
  {
    id: 'optical',
    label: '光纤',
    subLabel: 'OPTICAL',
    uartCmd: 'AT+SRC=OPT',
    dspReg: '0x04',
  },
  {
    id: 'bluetooth',
    label: '蓝牙',
    subLabel: 'BLUETOOTH',
    uartCmd: 'AT+SRC=BT',
    dspReg: '0x05',
  },
];

export const SOUND_SCENES: SoundSceneSpec[] = [
  {
    id: 'rock',
    label: '摇滚',
    subLabel: 'ROCK',
    uartCmd: 'AT+EQ=ROCK',
    dspReg: '0x11',
    bands: [0.85, 0.56, 0.42, 0.68, 0.88],
  },
  {
    id: 'pop',
    label: '流行',
    subLabel: 'POP',
    uartCmd: 'AT+EQ=POP',
    dspReg: '0x12',
    bands: [0.58, 0.72, 0.64, 0.74, 0.62],
  },
  {
    id: 'vocal',
    label: '人声',
    subLabel: 'VOCAL',
    uartCmd: 'AT+EQ=VOCAL',
    dspReg: '0x13',
    bands: [0.36, 0.62, 0.92, 0.74, 0.46],
  },
  {
    id: 'bass',
    label: '重低音',
    subLabel: 'DEEP BASS',
    uartCmd: 'AT+EQ=BASS',
    dspReg: '0x14',
    bands: [0.96, 0.84, 0.48, 0.44, 0.50],
  },
  {
    id: 'classical',
    label: '古典',
    subLabel: 'CLASSICAL',
    uartCmd: 'AT+EQ=CLASSIC',
    dspReg: '0x15',
    bands: [0.64, 0.54, 0.58, 0.68, 0.86],
  },
];

export const PLAYLIST_TRACKS: PlaylistTrack[] = [
  { index: 1, title: '夜航线', artist: '林间声景', uartCmd: 'AT+TRK=01' },
  { index: 2, title: '加州旅馆 (现场)', artist: 'Eagles', uartCmd: 'AT+TRK=02' },
  { index: 3, title: '渡口', artist: '蔡琴', uartCmd: 'AT+TRK=03' },
  { index: 4, title: '月光奏鸣曲', artist: 'Beethoven', uartCmd: 'AT+TRK=04' },
  { index: 5, title: '雨夜曼彻斯特', artist: '城市电台', uartCmd: 'AT+TRK=05' },
  { index: 6, title: '天空之城 (弦乐版)', artist: '久石让', uartCmd: 'AT+TRK=06' },
  { index: 7, title: '深夜环线', artist: 'Lo-Fi Drive', uartCmd: 'AT+TRK=07' },
  { index: 8, title: '波西米亚狂想曲', artist: 'Queen', uartCmd: 'AT+TRK=08' },
];
