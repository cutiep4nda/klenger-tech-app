import type { ReactNode } from 'react';
import { menuParts, type MenuPart } from '../lib/menu';

// Ilustrasi pengganti sampai foto menu asli tersedia. Warna dari tokens.css (--art-*).
const DRAWING: Record<MenuPart, ReactNode> = {
  rice: (
    <>
      <path d="M-20 13C-20-6-11-15 0-15S20-6 20 13Z" fill="var(--art-rice)" />
      <path d="M-9 0l4-3M1-7l4 2M6 3l4-3M-4 7l5-1M-12 8l3-2" stroke="var(--art-rice-line)" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  greens: (
    <>
      <path d="M-3 14C-20 6-18-10-6-18 4-8 6 4-3 14Z" fill="var(--art-green)" />
      <path d="M-3 13C-6 4-7-4-6-12" stroke="var(--art-green-light)" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="9" cy="7" r="8" fill="var(--art-green)" />
      <circle cx="9" cy="7" r="5.5" fill="var(--art-green-light)" />
    </>
  ),
  cabbage: (
    <>
      <path d="M-22 13c-5-7 0-13 4-13-1-9 8-13 13-9 5-7 15-3 15 4 8-1 13 8 9 13 2 3 1 5-1 5Z" fill="var(--art-green-light)" />
      <path d="M-2 12C-3 4-4 0-9-3M-1 12C0 3 4-1 9-2M8 12c1-4 4-6 8-6" stroke="var(--art-crust)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </>
  ),
  chicken: (
    <g transform="rotate(-28)">
      <rect x="20" y="-3" width="15" height="6" fill="var(--art-rice)" />
      <circle cx="35" cy="-3.5" r="4.5" fill="var(--art-rice)" />
      <circle cx="35" cy="3.5" r="4.5" fill="var(--art-rice)" />
      <path d="M-24 1C-24-13-10-19 3-15 12-12 16-6 25-5V5C16 6 12 13 3 16-10 20-24 14-24 1Z" fill="var(--art-crust)" />
      <path d="M-17-2C-15-9-7-12 0-10" stroke="var(--art-crust-light)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M-10 6l3 2M1 3l3 2M9-3l3 1" stroke="var(--art-crust-dark)" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  ),
  egg: (
    <>
      <path d="M-22 5c-3-9 6-12 11-15 8-6 17-3 21 2 7 1 14 6 11 13S6 13-1 13s-18 1-21-8Z" fill="var(--art-rice)" />
      <circle cx="0" cy="1" r="8" fill="var(--accent)" />
    </>
  ),
  offal: (
    <>
      <path d="M-26 11 26-13" stroke="var(--art-rice-line)" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="-13" cy="5" rx="9" ry="8" fill="var(--art-crust-dark)" />
      <ellipse cx="1" cy="-1" rx="9" ry="9" fill="var(--art-crust)" />
      <ellipse cx="14" cy="-8" rx="8" ry="7" fill="var(--art-crust-dark)" />
    </>
  ),
  tofu: (
    <>
      <path d="M-14-8 3-12 13-6-4-1Z" fill="var(--art-crust-light)" />
      <path d="M-14-8-4-1V13L-14 6Z" fill="var(--art-crust)" />
      <path d="M-4-1 13-6V7L-4 13Z" fill="var(--accent)" />
    </>
  ),
  sambal: (
    <>
      <ellipse cx="0" cy="-2" rx="14" ry="5" fill="var(--danger)" />
      <path d="M-15-2H15C15 8 8 13 0 13S-15 8-15-2Z" fill="var(--art-bowl)" />
      <path d="M-4-4C-2-12 6-15 11-14 8-9 5-5 0-3Z" fill="var(--art-chili)" />
      <path d="M11-14l3-4" stroke="var(--art-green)" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
};

/** Letak tiap isi di piring 160×80; bila hanya satu, digambar besar di tengah. */
const PLACE: Record<MenuPart, [x: number, y: number]> = {
  rice: [50, 42],
  greens: [26, 44],
  cabbage: [80, 44],
  chicken: [84, 40],
  egg: [86, 44],
  offal: [86, 44],
  tofu: [116, 46],
  sambal: [136, 47],
};

export function MenuArt({ name }: { name: string }) {
  const parts = menuParts(name);
  return (
    <svg className="menu-art" viewBox="0 0 160 80" aria-hidden="true" focusable="false">
      {parts.map((p) => (
        <g key={p} transform={parts.length === 1 ? 'translate(78 39) scale(1.45)' : `translate(${PLACE[p].join(' ')})`}>
          {DRAWING[p]}
        </g>
      ))}
      <path d="M6 59H154C150 69 138 74 124 74H36C22 74 10 69 6 59Z" fill="var(--art-plate)" />
    </svg>
  );
}
