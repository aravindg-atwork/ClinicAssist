// The case sheet is data, so sections can be switched off or added without touching the screens.
export type SheetField = { key: string; label: string; kind: 'text' | 'long' | 'one' | 'many' | 'pain' | 'labs'; options?: string[]; normal?: string };
export type SheetSection = { id: string; title: string; icon: string; naturopathy?: boolean; groups: { title?: string; fields: SheetField[] }[] };
const t = (key: string, label: string, normal?: string): SheetField => ({ key, label, kind: 'text', normal });
const l = (key: string, label: string): SheetField => ({ key, label, kind: 'long' });
const o = (key: string, label: string, ...options: string[]): SheetField => ({ key, label, kind: 'one', options });
const m = (key: string, label: string, ...options: string[]): SheetField => ({ key, label, kind: 'many', options });
export const SHEET: SheetSection[] = [
  { id: 'bg', title: 'Background', icon: 'card-account-details-outline', groups: [{ fields: [o('marital', 'Marital status', 'Married', 'Unmarried', 'Widowed', 'Divorced'), t('job', 'Occupation'), t('altPhone', 'Other phone')] }] },
  { id: 'history', title: 'History', icon: 'history', groups: [
    { fields: [l('cc', 'Main complaint'), l('hpi', 'How it started'), l('past', 'Past illness'), m('kco', 'Known conditions', 'Diabetes', 'High BP', 'Heart disease', 'Stroke', 'COPD', 'Kidney disease', 'Overactive thyroid', 'Underactive thyroid'), t('kcoFor', 'Since when')] },
    { title: 'Family and medicines', fields: [l('family', 'Family history'), l('meds', 'Current medicines'), l('surgery', 'Surgeries')] }] },
  { id: 'habits', title: 'Daily habits', icon: 'food-apple-outline', groups: [{ fields: [
    o('appetite', 'Appetite', 'Normal', 'Poor', 'Good', 'Increased'), o('thirst', 'Thirst', 'Normal', 'Low', 'Excessive'), o('sweat', 'Sweat', 'Normal', 'Heavy', 'Scanty'), o('bowel', 'Bowel', 'Regular', 'Constipated', 'Loose'),
    o('urine', 'Urine', 'Normal', 'Frequent', 'Burning'), o('sleep', 'Sleep', 'Sound', 'Disturbed', 'Insomnia'), o('diet', 'Diet', 'Vegetarian', 'Eggs', 'Mixed'), m('habit', 'Habits', 'Tea or coffee', 'Smoking', 'Tobacco', 'Alcohol')] }] },
  { id: 'vitals', title: 'Vitals and general exam', icon: 'heart-pulse', groups: [
    { title: 'Vitals', fields: [t('bp', 'Blood pressure (mmHg)'), t('pulse', 'Pulse (per min)'), t('temp', 'Temperature (°F)'), t('spo2', 'SpO₂ (%)'), t('rr', 'Breaths (per min)'), t('weight', 'Weight (kg)'), t('height', 'Height (cm)')] },
    { title: 'General exam', fields: [m('gen', 'Present', 'Pallor', 'Jaundice', 'Cyanosis', 'Clubbing', 'Swelling', 'Swollen glands')] }] },
  { id: 'systems', title: 'Body systems', icon: 'human', groups: [
    { title: 'Heart', fields: [t('cvsI', 'Inspection', 'Normal'), t('cvsP', 'Palpation', 'Apex beat normal'), t('cvsR', 'Percussion', 'Normal'), t('cvsA', 'Auscultation', 'S1 S2 heard, no murmur'), t('cvs', 'Other heart findings')] }, { title: 'Lungs', fields: [t('rs', 'Lung findings', 'Clear on both sides')] }, { title: 'Abdomen', fields: [t('abd', 'Abdomen findings', 'Soft, not tender')] },
    { title: 'Nerves and movement', fields: [t('cns', 'Nervous system', 'Alert, no deficit'), t('loco', 'Joints and spine', 'Full range, no pain')] }, { title: 'Skin and ENT', fields: [t('skin', 'Skin', 'Normal'), t('ent', 'Ear, nose, throat', 'Normal')] }] },
  { id: 'naturo', title: 'Naturopathy findings', icon: 'leaf', naturopathy: true, groups: [
    { fields: [l('npulse', 'Pulse reading'), l('tongue', 'Tongue')] },
    { title: 'Face and build', fields: [o('built', 'Build', 'Well built', 'Poorly built', 'Tall', 'Short'), o('look', 'Appearance', 'Healthy', 'Ill', 'Low', 'Cheerful'), m('encumb', 'Encumbrance', 'Front', 'Back', 'Right side', 'Left side', 'Mixed'), t('face', 'Face notes')] },
    { title: 'Iris', fields: [l('irisR', 'Right eye'), l('irisL', 'Left eye')] }] },
  { id: 'labs', title: 'Lab results and pain', icon: 'test-tube', groups: [{ fields: [{ key: 'labs', label: 'Lab results', kind: 'labs' }, { key: 'pain', label: 'Pain now', kind: 'pain' }] }] },
  { id: 'dx', title: 'Diagnosis', icon: 'clipboard-check-outline', groups: [{ fields: [l('ddx', 'Could be'), l('pdx', 'Working diagnosis'), l('fdx', 'Final diagnosis')] }] },
];
export const sectionsFor = (s: { sheetTemplate: string; sheetOff: string[] }) => SHEET.filter(x => !s.sheetOff.includes(x.id) && (!x.naturopathy || s.sheetTemplate === 'naturopathy'));

// Lab rows are kept as lines of text, so results typed before there were rows still show.
export type Lab = { test: string; result: string; date: string };
export const readLabs = (v = ''): Lab[] => v ? v.split('\n').map(x => { const [test = '', result = '', date = ''] = x.split('\t'); return { test, result, date }; }) : [];
const flat = (x: string) => x.replace(/[\t\n]/g, ' ');
export const writeLabs = (rows: Lab[]) => rows.map(r => [r.test, r.result, r.date].map(flat).join('\t')).join('\n');
export const filled = (v?: string) => !!v?.trim();
export const painWord = (n: number) => n === 0 ? 'No pain' : n <= 3 ? 'Mild' : n <= 6 ? 'Moderate' : n <= 8 ? 'Severe' : 'Worst';
