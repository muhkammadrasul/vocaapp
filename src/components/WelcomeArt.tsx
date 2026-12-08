/**
 * Kirish sahifasidagi rasm: VocaApp logotipidagi suhbat "pufagi" shaklida, ichida telefonda so'z yodlayotgan qiz.
 * Hammasi shu yerda chizilgan (tashqi rasm yo'q, internetsiz ham ko'rinadi).
 */
export default function WelcomeArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 300" className={className} role="img" aria-label="VocaApp">
      <defs>
        <clipPath id="vbubble">
          <rect x="62" y="58" width="196" height="186" rx="44" transform="rotate(-7 160 151)" />
          <path d="M94 224 C94 248 86 266 76 276 C100 276 122 262 138 238 Z" />
        </clipPath>
        <linearGradient id="vwarm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffc861" />
          <stop offset="1" stopColor="#ff9a3c" />
        </linearGradient>
      </defs>

      {/* orqa pufak, logotipdagidek */}
      <rect x="40" y="44" width="196" height="186" rx="44" fill="#8193f7" transform="rotate(-11 138 137)" />

      <g clipPath="url(#vbubble)">
        <rect width="300" height="300" fill="url(#vwarm)" />
        {/* javon va kitoblar */}
        <rect x="40" y="96" width="230" height="8" fill="#e0782a" opacity=".55" />
        <rect x="70" y="62" width="14" height="34" rx="2" fill="#4255ff" />
        <rect x="86" y="68" width="12" height="28" rx="2" fill="#2ed39b" />
        <rect x="100" y="58" width="16" height="38" rx="2" fill="#ffffff" opacity=".85" />
        <rect x="222" y="66" width="13" height="30" rx="2" fill="#a64cff" />
        <rect x="237" y="72" width="12" height="24" rx="2" fill="#4255ff" />
        {/* stol ustidagi kitoblar */}
        <rect x="58" y="214" width="78" height="16" rx="3" fill="#4255ff" />
        <rect x="64" y="200" width="66" height="15" rx="3" fill="#2ed39b" />
        <rect x="60" y="187" width="72" height="14" rx="3" fill="#ffffff" />
        <rect x="60" y="187" width="72" height="4" rx="2" fill="#d3d7ee" />

        {/* qiz */}
        <g transform="translate(0 -20)">
        <path d="M118 128 C112 82 214 78 210 130 C214 162 206 190 196 204 L134 204 C124 188 116 160 118 128 Z" fill="#1d1330" />
        <path d="M102 300 C104 226 128 198 164 196 C202 198 226 226 228 300 Z" fill="#4255ff" />
        <path d="M150 196 L164 214 L178 196 Z" fill="#f4f6ff" />
        <rect x="154" y="166" width="20" height="30" rx="8" fill="#c98a62" />
        <ellipse cx="164" cy="138" rx="31" ry="36" fill="#dca07a" />
        <path d="M132 132 C130 104 150 92 168 94 C188 95 200 110 197 132 C186 118 170 112 150 120 C142 123 136 128 132 132 Z" fill="#1d1330" />
        {/* ko'zlar (telefonga qaragan), qosh, tabassum */}
        <path d="M148 142 Q153 146 158 142" stroke="#1d1330" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M171 142 Q176 146 181 142" stroke="#1d1330" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M156 158 Q165 165 174 158" stroke="#9c4a2f" strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="146" cy="152" r="5" fill="#f08a73" opacity=".45" />
        <circle cx="184" cy="152" r="5" fill="#f08a73" opacity=".45" />
        {/* sirg'a */}
        <circle cx="133" cy="150" r="3" fill="#ffcd1f" />
        {/* telefon va qo'llar */}
        <g transform="rotate(-12 170 238)">
          <rect x="150" y="208" width="40" height="64" rx="8" fill="#22253f" />
          <rect x="155" y="214" width="30" height="50" rx="4" fill="#ffffff" />
          <rect x="159" y="220" width="22" height="6" rx="3" fill="#4255ff" />
          <rect x="159" y="230" width="16" height="4" rx="2" fill="#a8b1d4" />
          <rect x="159" y="240" width="22" height="16" rx="3" fill="#2ed39b" />
        </g>
        <ellipse cx="150" cy="252" rx="12" ry="9" fill="#dca07a" />
        <ellipse cx="192" cy="244" rx="12" ry="9" fill="#dca07a" />
        </g>
        {/* kichik yulduzchalar */}
        <path d="M232 128 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4 z" fill="#ffffff" opacity=".9" />
        <path d="M94 128 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3 z" fill="#ffffff" opacity=".8" />
      </g>

      {/* logotipdagi sariq nurlar */}
      <g fill="none" stroke="#f2b705" strokeWidth="11" strokeLinecap="round">
        <path d="M244 40 L234 62" />
        <path d="M274 64 L254 78" />
        <path d="M282 102 L260 104" />
      </g>
    </svg>
  );
}
