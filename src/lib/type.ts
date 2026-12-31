import type { TextStyle } from 'react-native';
// Anek for headings and numbers. It has matching Tamil, Hindi and other Indian scripts, so the look can carry over to them.
// Reading text stays in the phone's own font. The weight is part of the font's name, so fontWeight must not be set with it.
export const BOLD = 'AnekLatin_700Bold', SEMI = 'AnekLatin_600SemiBold';
const n = (fontSize: number, lineHeight: number, letterSpacing = 0): TextStyle => ({ fontFamily: BOLD, fontSize, lineHeight, letterSpacing, fontVariant: ['tabular-nums'] });
export const num = { big: n(68, 74, -2), stub: n(30, 36, -0.5), huge: n(42, 48, -1), mid: n(26, 31, -0.3) };
export const TYPE: Record<'title' | 'head' | 'body' | 'sub' | 'small', TextStyle> = {
  title: { fontFamily: BOLD, fontSize: 26, lineHeight: 31, letterSpacing: -0.3 }, head: { fontFamily: SEMI, fontSize: 19, lineHeight: 25 },
  body: { fontSize: 17, lineHeight: 23 }, sub: { fontSize: 15, lineHeight: 21 }, small: { fontSize: 13, lineHeight: 18 },
};
