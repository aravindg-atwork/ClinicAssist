import { useColorScheme } from 'react-native';
import { useStore } from './store';
// Cool paper with a hint of the brand's teal. Each colour has one job: brand = act or "with the doctor",
// gold = waiting or look at this, warm = money owed, good = finished or paid, bad = danger.
const light = {
  dark: false, bg: '#EDF2F1', card: '#FFFFFF', raised: '#F5F8F7', line: '#D5DFDC', text: '#10211D', sub: '#4C5F59', faint: '#5F706B',
  brand: '#0F766E', onBrand: '#FFFFFF', brandSoft: '#D9ECE8', brandText: '#0B5F58', hero: '#0B4741', onHero: '#FFFFFF', heroSub: '#B5D8D2', heroLine: '#3B736C',
  warm: '#93400A', warmSoft: '#FCE8D4', good: '#23693A', goodSoft: '#DDF0E2', bad: '#B3261E', badSoft: '#FBE4E1', gold: '#7D5800', goldSoft: '#FAEDC4', goldBar: '#C58A0C', shade: 'rgba(8,24,21,0.45)',
};
const dark: typeof light = {
  dark: true, bg: '#0B1312', card: '#15201E', raised: '#1D2A27', line: '#2B3A36', text: '#EBF3F0', sub: '#A8B9B3', faint: '#8FA099',
  brand: '#35AB9E', onBrand: '#03201D', brandSoft: '#14352F', brandText: '#82D8CC', hero: '#114741', onHero: '#F1FAF8', heroSub: '#A9D2CA', heroLine: '#3F7C74',
  warm: '#F4AC73', warmSoft: '#3A2512', good: '#86D199', goodSoft: '#17321F', bad: '#FF9E94', badSoft: '#3D1D1A', gold: '#EBC565', goldSoft: '#352B12', goldBar: '#DDB04A', shade: 'rgba(0,0,0,0.62)',
};
export type Theme = typeof light;
export type Tone = 'brand' | 'warm' | 'good' | 'bad' | 'gold' | 'plain';
export const useTheme = (): Theme => { const sys = useColorScheme(); const { db } = useStore(); const t = db.settings.theme; return (t === 'system' ? sys === 'dark' : t === 'dark') ? dark : light; };
export const tone = (c: Theme, t: Tone): [string, string] => t === 'plain' ? [c.raised, c.sub] : t === 'brand' ? [c.brandSoft, c.brandText] : [c[`${t}Soft`], c[t]];
