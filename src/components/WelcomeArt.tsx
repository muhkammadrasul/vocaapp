/**
 * Kirish sahifasidagi rasm: VocaApp logotipidagi suhbat "pufagi" shaklida, ichida telefon ushlagan qiz fotosi.
 * Foto: public/welcome.jpg — Christina @ wocintechchat.com, Unsplash litsenziyasi (bepul ishlatiladi),
 * https://unsplash.com/photos/NMmQQE-N-_Y
 */
export default function WelcomeArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 300" className={className} role="img" aria-label="VocaApp">
      <defs>
        <clipPath id="vbubble">
          <rect x="62" y="58" width="196" height="186" rx="44" transform="rotate(-7 160 151)" />
        </clipPath>
      </defs>

      {/* orqa pufak, logotipdagidek */}
      <rect x="40" y="44" width="196" height="186" rx="44" fill="#8193f7" transform="rotate(-11 138 137)" />
      {/* pufakning dumi */}
      <path d="M94 224 C94 248 86 266 76 276 C100 276 122 262 138 238 Z" fill="#8193f7" />

      <g clipPath="url(#vbubble)">
        <rect width="300" height="300" fill="#8193f7" />
        <image href="/welcome.jpg" x="48" y="52" width="224" height="202" />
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
