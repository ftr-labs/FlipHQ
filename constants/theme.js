export const colors = {
  navy: '#001f3f',
  navyDeep: '#001a35',
  surface: '#0A2A4C',
  gold: '#FFD700',
  raised: 'rgba(255,255,255,0.09)',
  goldLine: 'rgba(255,215,0,0.3)',
  text: '#FFFFFF',
  textSecondary: 'rgba(255,255,255,0.74)',
  textMuted: 'rgba(255,255,255,0.56)',
  placeholder: 'rgba(255,255,255,0.4)',
  card: 'rgba(255,255,255,0.055)',
  cardStrong: 'rgba(255,255,255,0.09)',
  line: 'rgba(255,255,255,0.1)',
  green: '#4ADE80',
  greenSoft: 'rgba(74,222,128,0.14)',
  amber: '#FBBF24',
  amberSoft: 'rgba(251,191,36,0.14)',
  red: '#FF6B6B',
  redSoft: 'rgba(255,107,107,0.14)',
  blue: '#60A5FA',
  pink: '#F472B6',
  purple: '#A78BFA',
};

export const fonts = {
  regular: 'Poppins-Regular',
  bold: 'Poppins-SemiBold',
};

export const STATUS_COLORS = {
  found: colors.blue,
  ready: colors.purple,
  listed: colors.amber,
  sold: colors.green,
};

export const VERDICTS = {
  buy: { label: 'Buy it', color: colors.green, soft: colors.greenSoft, icon: 'check-circle' },
  thin: { label: 'Thin margin', color: colors.amber, soft: colors.amberSoft, icon: 'alert-circle' },
  pass: { label: 'Pass', color: colors.red, soft: colors.redSoft, icon: 'x-circle' },
  unknown: { label: 'No price yet', color: colors.textMuted, soft: colors.card, icon: 'help-circle' },
};
