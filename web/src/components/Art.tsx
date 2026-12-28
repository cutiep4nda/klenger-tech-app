// Gambar buatan sendiri (SVG di dalam bundel, tanpa CDN). Hiasan: selalu didampingi teks. Warna dari tokens.css.

/** Logo sementara: ayam bermata pusing ("klenger"). Bentuknya sama dengan public/favicon.svg. */
export function Logo({ size }: { size: number }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path d="M14 15c-3-6 2-10 6-7 0-7 8-7 8-1 5-3 9 2 6 8Z" fill="var(--art-chili)" />
      <ellipse cx="36.5" cy="34" rx="3.5" ry="5" fill="var(--art-chili)" />
      <path d="M8 45V25a14.5 14.5 0 0 1 29 0v20l-4.8-4-4.9 4-4.8-4-4.8 4-4.9-4Z" fill="var(--accent)" />
      <path d="M35 20.5 46 26l-11 5Z" fill="var(--art-crust)" />
      <path d="M26 25a1.5 1.5 0 0 1 3 0 3 3 0 0 1-6 0 4.5 4.5 0 0 1 9 0 6 6 0 0 1-6 6" fill="none" stroke="var(--on-accent)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const STRIPES = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** Terpal warung tenda di atas kotak login. */
export function Awning() {
  return (
    <svg className="awning" viewBox="0 0 360 64" aria-hidden="true" focusable="false">
      {STRIPES.map((i) => (
        <path
          key={i}
          d={`M${24 + i * (312 / 9)} 0h${312 / 9}L${(i + 1) * 40} 44a20 18 0 0 1-40 0Z`}
          fill={i % 2 ? 'var(--accent)' : 'var(--art-panel-jumbo)'}
        />
      ))}
      <path d="M0 44H360" stroke="var(--primary)" strokeOpacity="0.25" strokeWidth="2" />
    </svg>
  );
}

/** Uang kertas dan koin di kartu Pemasukan. */
export function CashArt() {
  return (
    <svg className="cash-art" viewBox="0 0 136 88" aria-hidden="true" focusable="false">
      <g transform="rotate(-14 60 50)">
        <rect x="14" y="22" width="92" height="50" rx="4" fill="var(--art-green)" />
      </g>
      <g transform="rotate(-3 64 52)">
        <rect x="18" y="26" width="92" height="50" rx="4" fill="var(--art-green-light)" />
        <rect x="23" y="31" width="82" height="40" rx="2" fill="none" stroke="var(--art-green)" strokeWidth="2" />
        <circle cx="64" cy="51" r="12" fill="var(--art-green)" />
        <path d="M31 39h10M87 63h10" stroke="var(--art-green)" strokeWidth="3" strokeLinecap="round" />
      </g>
      <circle cx="112" cy="66" r="16" fill="var(--art-crust)" />
      <circle cx="110" cy="64" r="16" fill="var(--accent)" />
      <circle cx="110" cy="64" r="11" fill="none" stroke="var(--art-crust)" strokeWidth="2" />
    </svg>
  );
}

/** Piring bersih dengan sendok dan garpu: belum ada pesanan. */
export function EmptyPlate() {
  return (
    <svg className="empty-plate" viewBox="0 0 160 96" aria-hidden="true" focusable="false">
      <circle cx="80" cy="48" r="42" fill="var(--art-panel-hemat)" />
      <circle cx="80" cy="48" r="36" fill="var(--art-plate)" />
      <circle cx="80" cy="48" r="24" fill="none" stroke="var(--art-rice-line)" strokeWidth="2" />
      <g fill="none" stroke="var(--art-crust-dark)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 14v14a7 7 0 0 0 14 0V14M27 14v68" />
        <path d="M133 44v38" />
      </g>
      <ellipse cx="133" cy="28" rx="9" ry="15" fill="var(--art-crust-dark)" />
    </svg>
  );
}
