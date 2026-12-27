export function flagEmoji(code: string) {
  const iso = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(iso) || iso === 'AN' || iso === 'CS') return '';
  return Array.from(iso, (letter) =>
    String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65),
  ).join('');
}

export function CountryFlag({ code }: { code: string }) {
  // GeoNames retains two historical country codes without Unicode flags.
  const iso = code.toUpperCase();
  return (
    <span aria-hidden="true" className="sim-flag">
      {iso === 'AN' ? (
        <svg viewBox="0 0 90 60">
          <path fill="white" d="M0 0h90v60H0z" />
          <path fill="#ce1126" d="M35 0h20v60H35z" />
          <path fill="#002b7f" d="M0 20h90v20H0z" />
          {['45 24', '30 28', '60 28', '36 35', '54 35'].map((point) => (
            <path
              key={point}
              fill="white"
              transform={`translate(${point})`}
              d="M0-3 1-1 3-1 1.5.6 2 3 0 1.7-2 3-1.5.6-3-1-1-1Z"
            />
          ))}
        </svg>
      ) : iso === 'CS' ? (
        <svg viewBox="0 0 30 15">
          <path fill="#003893" d="M0 0h30v5H0z" />
          <path fill="white" d="M0 5h30v5H0z" />
          <path fill="#de0000" d="M0 10h30v5H0z" />
        </svg>
      ) : (
        flagEmoji(iso)
      )}
    </span>
  );
}
