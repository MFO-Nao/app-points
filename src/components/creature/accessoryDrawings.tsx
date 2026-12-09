import type { ReactNode } from "react";
import type { AccessoryId } from "@/config/game";

/** Flat drawings, centred on the origin in a 100 × 100 box. Colours are part of the drawing. */
export const ACCESSORY_DRAWINGS: Record<AccessoryId, ReactNode> = {
  bow: (
    <>
      <path d="M0,0 L-30,-20 Q-38,0 -30,20 Z M0,0 L30,-20 Q38,0 30,20 Z" fill="#d4537e" />
      <circle r="9" fill="#993556" />
    </>
  ),
  beanie: (
    <>
      <path d="M-34,14 Q-34,-34 0,-34 Q34,-34 34,14 Z" fill="#d85a30" />
      <rect x="-38" y="8" width="76" height="16" rx="8" fill="#f0997b" />
      <circle cy="-36" r="10" fill="#faece7" />
    </>
  ),
  glasses: (
    <>
      <path d="M-8,0 Q0,-7 8,0" stroke="#2c2c2a" strokeWidth="4" fill="none" />
      <circle cx="-22" r="15" fill="#e6f1fb" fillOpacity="0.45" stroke="#2c2c2a" strokeWidth="5" />
      <circle cx="22" r="15" fill="#e6f1fb" fillOpacity="0.45" stroke="#2c2c2a" strokeWidth="5" />
      <circle cx="-27" cy="-5" r="4" fill="#ffffff" />
      <circle cx="17" cy="-5" r="4" fill="#ffffff" />
    </>
  ),
  scarf: (
    <>
      <rect x="-40" y="-22" width="80" height="18" rx="9" fill="#378add" />
      <rect x="10" y="-10" width="18" height="32" rx="6" fill="#185fa5" />
      <rect x="10" y="12" width="18" height="5" fill="#e6f1fb" />
      <rect x="-24" y="-22" width="6" height="18" fill="#e6f1fb" />
      <rect x="-4" y="-22" width="6" height="18" fill="#e6f1fb" />
    </>
  ),
  flower: (
    <>
      {[0, 72, 144, 216, 288].map((angle) => (
        <circle
          key={angle}
          cx={Math.round(1600 * Math.cos(((angle - 90) * Math.PI) / 180)) / 100}
          cy={Math.round(1600 * Math.sin(((angle - 90) * Math.PI) / 180)) / 100}
          r="14"
          fill="#fac775"
        />
      ))}
      <circle r="11" fill="#d85a30" />
      <circle cx="-3" cy="-3" r="3" fill="#faece7" />
    </>
  ),
  crown: (
    <>
      <path d="M-34,14 L-38,-24 L-18,-6 L0,-32 L18,-6 L38,-24 L34,14 Z" fill="#fac775" />
      <rect x="-36" y="6" width="72" height="12" rx="5" fill="#ef9f27" />
      <circle cx="-38" cy="-26" r="6" fill="#fac775" />
      <circle cy="-34" r="7" fill="#fac775" />
      <circle cx="38" cy="-26" r="6" fill="#fac775" />
      <circle cy="12" r="5" fill="#d4537e" />
      <circle cx="-20" cy="12" r="4" fill="#378add" />
      <circle cx="20" cy="12" r="4" fill="#378add" />
    </>
  ),
};
