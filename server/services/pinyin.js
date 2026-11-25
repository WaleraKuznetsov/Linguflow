import { pinyin } from 'pinyin-pro';

export function toPinyin(hanzi) {
  const text = String(hanzi || '').trim();
  if (!text) return null;
  try {
    return pinyin(text, { toneType: 'symbol', type: 'string' });
  } catch {
    return null;
  }
}
