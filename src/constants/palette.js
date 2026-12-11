// Fontes (Space Grotesk)
export const FONT = 'Sora_500Medium';
export const FONT_SEMI = 'Sora_600SemiBold';
export const FONT_BOLD = 'Sora_700Bold';

// Fundo: quase preto, com um toque de roxo
export const BG_TOP = '#0A0714';
export const BG_BOTTOM = '#160B2E';

// Superfícies (cards, campos, barra)
export const SURFACE = '#1A1230';
export const SURFACE_LIGHT = '#271A47';
export const BORDER = '#3B2A66';

// Destaques neon
export const ACCENT = '#B66DFF';
export const BUTTON_PURPLE = '#7C3AED';
export const CYAN = '#22E4FF';
export const NEON_PINK = '#FF3D9A';
export const YELLOW = '#FFD23F';

// Texto
export const WHITE = '#FFFFFF';
export const TEXT_MUTED = '#A99BC9';

// Estados
export const PINK = '#FF4F8B';
export const ERROR = '#FF7A8A';

// Cor de cada console (usada quando o jogo não tem imagem)
export const CONSOLE_COLORS = {
  NES: '#FF4D4D',
  SNES: '#B66DFF',
  SFC: '#B66DFF',
  MD: '#3F8CFF',
  'MEGA DRIVE': '#3F8CFF',
  GB: '#7CE06B',
  GBC: '#7CE06B',
  GBA: '#C77CFF',
  N64: '#FFB23C',
  PS1: '#9AA3B5',
  PSX: '#9AA3B5',
};

export function consoleColor(name) {
  return CONSOLE_COLORS[(name || '').toUpperCase()] || ACCENT;
}

// Extra colors (rooms, lobby and auth screens)
export const SOFT = '#D2B8FF';
export const GREEN = '#39FF88';
export const RED = '#FF5C7A';
export const AMBER = '#FFB020';