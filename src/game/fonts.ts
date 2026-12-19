export interface GameFontOption {
  id: string;
  label: string;
  sansStack: string;
  displayStack: string;
  note: string;
}

export const GAME_FONTS: GameFontOption[] = [
  {
    id: 'plus-jakarta',
    label: 'Plus Jakarta Sans',
    sansStack: "'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Outfit', 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif",
    note: 'Default clean modern UI',
  },
  {
    id: 'roboto',
    label: 'Roboto',
    sansStack: "'Roboto', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Roboto', 'Noto Sans Bengali', sans-serif",
    note: 'Crisp classic geometric sans',
  },
  {
    id: 'inter',
    label: 'Inter',
    sansStack: "'Inter', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Inter', 'Noto Sans Bengali', sans-serif",
    note: 'Sharp high-legibility interface font',
  },
  {
    id: 'amaranth',
    label: 'Amaranth',
    sansStack: "'Amaranth', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Amaranth', 'Noto Sans Bengali', sans-serif",
    note: 'Friendly rounded Nintendo-like curve',
  },
  {
    id: 'atkinson',
    label: 'Atkinson Hyperlegible',
    sansStack: "'Atkinson Hyperlegible', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Atkinson Hyperlegible', 'Noto Sans Bengali', sans-serif",
    note: 'Maximum clarity for long play',
  },
  {
    id: 'anek',
    label: 'Anek (Bangla & Latin)',
    sansStack: "'Anek Bangla', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Anek Bangla', 'Noto Sans Bengali', sans-serif",
    note: 'Modern Bengali + English harmony',
  },
  {
    id: 'atma',
    label: 'Atma (Playful Bangla)',
    sansStack: "'Atma', 'Noto Sans Bengali', cursive, sans-serif",
    displayStack: "'Atma', 'Noto Sans Bengali', cursive, sans-serif",
    note: 'Playful storybook character',
  },
  {
    id: 'baloo',
    label: 'Baloo Da 2',
    sansStack: "'Baloo Da 2', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Baloo Da 2', 'Noto Sans Bengali', sans-serif",
    note: 'Bouncy chunky game aesthetic',
  },
  {
    id: 'poppins',
    label: 'Poppins',
    sansStack: "'Poppins', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Poppins', 'Noto Sans Bengali', sans-serif",
    note: 'Polished circular display style',
  },
  {
    id: 'nunito',
    label: 'Nunito',
    sansStack: "'Nunito', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Nunito', 'Noto Sans Bengali', sans-serif",
    note: 'Warm friendly rounded sans',
  },
  {
    id: 'fredoka',
    label: 'Fredoka',
    sansStack: "'Fredoka', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Fredoka', 'Noto Sans Bengali', sans-serif",
    note: 'Cheerful toy-box game font',
  },
  {
    id: 'quicksand',
    label: 'Quicksand',
    sansStack: "'Quicksand', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Quicksand', 'Noto Sans Bengali', sans-serif",
    note: 'Airy soft geometric curves',
  },
  {
    id: 'space-grotesk',
    label: 'Space Grotesk',
    sansStack: "'Space Grotesk', 'Noto Sans Bengali', sans-serif",
    displayStack: "'Space Grotesk', 'Noto Sans Bengali', sans-serif",
    note: 'Crisp tech-modern personality',
  },
];

export function getGameFontOption(fontId?: string): GameFontOption {
  return GAME_FONTS.find((f) => f.id === fontId) || GAME_FONTS[0];
}

export function applyGameFont(fontId?: string): void {
  if (typeof document === 'undefined') return;
  const opt = getGameFontOption(fontId);
  document.documentElement.style.setProperty('--font-sans', opt.sansStack);
  document.documentElement.style.setProperty('--font-display', opt.displayStack);
}
