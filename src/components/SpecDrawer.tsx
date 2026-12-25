import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import {
  AUDIO_SOURCES,
  DIAL_OPTIONS,
  DialStyle,
  KNOB_MODE_META,
  KnobMode,
  MUSIC_COMMANDS,
  MusicCommandId,
  MusicProtocol,
  PLAYLIST_TRACKS,
  SOUND_SCENES,
  ScreenTheme,
  THEME_PALETTES,
  hexToRgb565,
} from '../types/knob';

interface SpecDrawerProps {
  open: boolean;
  onClose: () => void;
  mode: KnobMode;
  dialOrder: KnobMode[];
  themeId: ScreenTheme;
  dialStyle: DialStyle;
  musicProtocol: MusicProtocol;
}

export function SpecDrawer({
  open,
  onClose,
  mode,
  dialOrder,
  themeId,
  dialStyle,
  musicProtocol,
}: SpecDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const theme = THEME_PALETTES[themeId];
  const dialLabel = DIAL_OPTIONS.find((item) => item.id === dialStyle)?.name ?? dialStyle;
  const orderEnumList = dialOrder.map((id) => KNOB_MODE_META[id].cEnum).join(', ');

  const colorTokens = [
    { name: '屏幕底色', hex: theme.bg },
    { name: '主数字色', hex: theme.primaryText },
    { name: '红灯主色', hex: theme.signals.red.primary },
    { name: '黄灯主色', hex: theme.signals.yellow.primary },
    { name: '绿灯主色', hex: theme.signals.green.primary },
  ];

  const orderHeaderSnippet = `// 当前自定义表盘顺序
const dial_page_t DIAL_ORDER[] = { ${orderEnumList} };`;

  const lvglTrafficSnippet = `// ESP32 LVGL 配色常量 · 主题：${theme.name} · 布局：${dialLabel}
${orderHeaderSnippet}

#define COLOR_BG_MAIN    lv_color_hex(${theme.bg.replace('#', '0x')})   // RGB565 ${hexToRgb565(theme.bg)}
#define COLOR_TEXT_MAIN  lv_color_hex(${theme.primaryText.replace('#', '0x')})   // RGB565 ${hexToRgb565(theme.primaryText)}
#define COLOR_SIG_RED    lv_color_hex(${theme.signals.red.primary.replace('#', '0x')})   // RGB565 ${hexToRgb565(theme.signals.red.primary)}
#define COLOR_SIG_YELLOW lv_color_hex(${theme.signals.yellow.primary.replace('#', '0x')})   // RGB565 ${hexToRgb565(theme.signals.yellow.primary)}
#define COLOR_SIG_GREEN  lv_color_hex(${theme.signals.green.primary.replace('#', '0x')})   // RGB565 ${hexToRgb565(theme.signals.green.primary)}`;

  const lvglMusicSnippet = `// ESP32 音乐控制（仅发送指令 · 无音频解码）
${orderHeaderSnippet}
// 当前协议：${musicProtocol.toUpperCase()} · 主题：${theme.name}
#define HID_USAGE_PLAY_PAUSE 0xCD
#define HID_USAGE_NEXT_TRACK 0xB5
#define HID_USAGE_PREV_TRACK 0xB6
#define HID_USAGE_VOL_UP     0xE9
#define HID_USAGE_VOL_DOWN   0xEA
#define HID_USAGE_MUTE       0xE2`;

  const lvglSourceSnippet = `// ESP32 音源切换表盘指令定义（5 路输入）
${orderHeaderSnippet}

typedef enum {
  SRC_HIGH_LEVEL = 0x01, // 高电平 (AT+SRC=HIGH)
  SRC_LOW_LEVEL  = 0x02, // 低电平 (AT+SRC=LOW)
  SRC_USB_DRIVE  = 0x03, // U盘    (AT+SRC=USB)
  SRC_OPTICAL    = 0x04, // 光纤   (AT+SRC=OPT)
  SRC_BLUETOOTH  = 0x05  // 蓝牙   (AT+SRC=BT)
} audio_source_t;`;

  const lvglSceneSnippet = `// ESP32 场景表盘指令定义（5 种声场预设）
${orderHeaderSnippet}

typedef enum {
  SCENE_ROCK      = 0x11, // 摇滚   (AT+EQ=ROCK)
  SCENE_POP       = 0x12, // 流行   (AT+EQ=POP)
  SCENE_VOCAL     = 0x13, // 人声   (AT+EQ=VOCAL)
  SCENE_DEEP_BASS = 0x14, // 重低音 (AT+EQ=BASS)
  SCENE_CLASSICAL = 0x15  // 古典   (AT+EQ=CLASSIC)
} sound_scene_t;`;

  const lvglPlaylistSnippet = `// ESP32 歌曲列表选曲表盘（仅发送选曲索引指令 · 无解码）
${orderHeaderSnippet}

static inline void knob_send_track_index(uint8_t index) {
  // Serial.printf("AT+TRK=%02d\\n", index);
}`;

  const activeSnippet =
    mode === 'traffic'
      ? lvglTrafficSnippet
      : mode === 'music'
        ? lvglMusicSnippet
        : mode === 'source'
          ? lvglSourceSnippet
          : mode === 'scene'
            ? lvglSceneSnippet
            : lvglPlaylistSnippet;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="设计规范与 ESP32 参数"
    >
      <div
        className="flex h-full w-full max-w-[440px] flex-col overflow-y-auto border-l border-white/[0.08] bg-[#101218] px-7 py-6 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-6">
          <div>
            <h2 className="text-base font-medium text-white">设计规范与参数</h2>
            <p className="mt-1 text-xs text-white/45">
              {KNOB_MODE_META[mode].label} · 主题：{theme.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭规范抽屉"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/55 transition-colors hover:bg-white/[0.07] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="h-px w-full bg-white/[0.06]" />

        <section className="py-5">
          <h3 className="mb-3 text-xs font-medium text-white/55">当前表盘顺序</h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
            {dialOrder.map((id, idx) => (
              <React.Fragment key={id}>
                <span>
                  {String(idx + 1).padStart(2, '0')}. {KNOB_MODE_META[id].label}
                </span>
                {idx < dialOrder.length - 1 && (
                  <span aria-hidden="true" className="text-white/25">
                    /
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>
        </section>

        <div className="h-px w-full bg-white/[0.06]" />

        {mode === 'traffic' && (
          <>
            <section className="py-6">
              <h3 className="mb-4 text-xs font-medium text-white/55">配色与 RGB565 对照</h3>
              <div className="divide-y divide-white/[0.06]">
                {colorTokens.map((token) => (
                  <div key={token.name} className="flex items-center justify-between py-3 text-xs">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="h-5 w-5 rounded-full border border-white/15"
                        style={{ backgroundColor: token.hex }}
                      />
                      <span className="text-white/85">{token.name}</span>
                    </div>
                    <div className="flex items-center gap-4 font-spec text-white/55">
                      <span>{token.hex.toUpperCase()}</span>
                      <span className="text-white/38">{hexToRgb565(token.hex)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {mode === 'music' && (
          <section className="py-6">
            <h3 className="mb-2 text-xs font-medium text-white/55">纯播放指令映射（无音频解码）</h3>
            <p className="mb-4 text-xs leading-relaxed text-white/45">
              ESP32 仅作为前端人机旋钮发送控制报文，由手机或主机执行真实解码与出声。
            </p>
            <div className="divide-y divide-white/[0.06] text-xs">
              {(Object.keys(MUSIC_COMMANDS) as MusicCommandId[]).map((id) => {
                const cmd = MUSIC_COMMANDS[id];
                return (
                  <div key={id} className="flex items-center justify-between py-2.5">
                    <span className="text-white/85">{cmd.label}</span>
                    <div className="flex items-center gap-4 font-spec text-[11px] text-white/55">
                      <span>{cmd.hidUsage}</span>
                      <span className="text-white/38">{cmd.uartCmd}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {mode === 'source' && (
          <section className="py-6">
            <h3 className="mb-4 text-xs font-medium text-white/55">五路音源通道与指令映射</h3>
            <div className="divide-y divide-white/[0.06] text-xs">
              {AUDIO_SOURCES.map((src) => (
                <div key={src.id} className="flex items-center justify-between py-3">
                  <span className="text-white/85">{src.label}</span>
                  <div className="flex items-center gap-4 font-spec text-[11px] text-white/55">
                    <span>{src.dspReg}</span>
                    <span className="text-white/38">{src.uartCmd}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {mode === 'scene' && (
          <section className="py-6">
            <h3 className="mb-4 text-xs font-medium text-white/55">五种声场预设与指令映射</h3>
            <div className="divide-y divide-white/[0.06] text-xs">
              {SOUND_SCENES.map((scn) => (
                <div key={scn.id} className="flex items-center justify-between py-3">
                  <span className="text-white/85">{scn.label}</span>
                  <div className="flex items-center gap-4 font-spec text-[11px] text-white/55">
                    <span>{scn.dspReg}</span>
                    <span className="text-white/38">{scn.uartCmd}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {mode === 'playlist' && (
          <section className="py-6">
            <h3 className="mb-4 text-xs font-medium text-white/55">曲目索引指令对照</h3>
            <div className="divide-y divide-white/[0.06] text-xs">
              {PLAYLIST_TRACKS.map((trk) => (
                <div key={trk.index} className="flex items-center justify-between py-2.5">
                  <span className="text-white/85">
                    {String(trk.index).padStart(2, '0')}. {trk.title}
                  </span>
                  <span className="font-spec text-[11px] text-white/45">{trk.uartCmd}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="h-px w-full bg-white/[0.06]" />

        <section className="pt-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-medium text-white/55">ESP32 固件定义片段</h3>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? '已复制' : '复制代码'}</span>
            </button>
          </div>
          <pre className="overflow-x-auto rounded-lg bg-black/50 p-4 font-spec text-[11px] leading-relaxed text-white/75">
            {activeSnippet}
          </pre>
        </section>
      </div>
    </div>
  );
}
