// 相册图片显示设置：后台可逐张选择「裁剪焦点」或「完整显示」

export const DEFAULT_IMAGE_SETTING = { fit: 'cover', x: 50, y: 50 };

export function imageSettingAt(settings, index = 0) {
  const item = Array.isArray(settings) ? settings[index] : null;
  if (!item || typeof item !== 'object') return DEFAULT_IMAGE_SETTING;
  const n = (v) => (Number.isFinite(Number(v)) ? Math.min(100, Math.max(0, Number(v))) : 50);
  return {
    fit: item.fit === 'contain' ? 'contain' : 'cover',
    x: n(item.x),
    y: n(item.y),
  };
}

export function imageObjectStyle(setting) {
  const s = imageSettingAt([setting]);
  return { objectPosition: `${s.x}% ${s.y}%` };
}
