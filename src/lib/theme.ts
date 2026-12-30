import { useColorScheme } from 'react-native';
import { useStore } from './store';
const light = {
  dark: false, bg: '#F5F4EF', card: '#FFFFFF', raised: '#FBFAF7', line: '#E3E0D6', text: '#17211E', sub: '#5B6762', faint: '#6F7A75',
  brand: '#0F766E', onBrand: '#FFFFFF', brandSoft: '#DDEFEB', brandText: '#0B5F58', hero: '#0C4A45', onHero: '#FFFFFF', heroSub: '#B9DAD4',
  warm: '#B4491F', warmSoft: '#FBE7DC', good: '#2B7A3D', goodSoft: '#E1F1E2', bad: '#B3261E', badSoft: '#FBE4E1', gold: '#8A6100', goldSoft: '#FAEFCF', shade: 'rgba(10,20,18,0.45)',
};
const dark: typeof light = {
  dark: true, bg: '#0D1412', card: '#16201D', raised: '#1C2825', line: '#2A3834', text: '#EDF3F0', sub: '#A9B8B2', faint: '#8D9C96',
  brand: '#2FA598', onBrand: '#04211E', brandSoft: '#15352F', brandText: '#7FD6CA', hero: '#11403A', onHero: '#F1FAF8', heroSub: '#A5CFC7',
  warm: '#F29B73', warmSoft: '#3A2219', good: '#83CF93', goodSoft: '#18321E', bad: '#FF9E94', badSoft: '#3D1D1A', gold: '#EBC565', goldSoft: '#352B12', shade: 'rgba(0,0,0,0.62)',
};
export type Theme = typeof light;
export type Tone = 'brand' | 'warm' | 'good' | 'bad' | 'gold' | 'plain';
export const useTheme = (): Theme => { const sys = useColorScheme(); const { db } = useStore(); const t = db.settings.theme; return (t === 'system' ? sys === 'dark' : t === 'dark') ? dark : light; };
export const tone = (c: Theme, t: Tone): [string, string] => t === 'plain' ? [c.raised, c.sub] : t === 'brand' ? [c.brandSoft, c.brandText] : [c[`${t}Soft`], c[t]];
