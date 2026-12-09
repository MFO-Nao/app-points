import type { ReactNode } from "react";
import { ACCESSORIES, type AccessoryId } from "@/config/game";

/** Flat drawings, centred on the origin in a 100 × 100 box. Colours are part of the drawing. */
const DRAWINGS: Record<AccessoryId, ReactNode> = {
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
      <circle cx="-22" r="15" fill="#e6f1fb" stroke="#2c2c2a" strokeWidth="5" />
      <circle cx="22" r="15" fill="#e6f1fb" stroke="#2c2c2a" strokeWidth="5" />
      <circle cx="-27" cy="-5" r="4" fill="#ffffff" />
      <circle cx="17" cy="-5" r="4" fill="#ffffff" />
    </>
  ),
  scarf: (
    <>
      <rect x="-40" y="-22" width="80" height="18" rx="9" fill="#378add" />
      <rect x="10" y="-10" width="18" height="40" rx="6" fill="#185fa5" />
      <rect x="10" y="18" width="18" height="5" fill="#e6f1fb" />
      <rect x="-24" y="-22" width="6" height="18" fill="#e6f1fb" />
      <rect x="-4" y="-22" width="6" height="18" fill="#e6f1fb" />
    </>
  ),
  cape: (
    <>
      <path d="M-18,-30 L18,-30 L38,36 Q0,46 -38,36 Z" fill="#7f77dd" />
      <path d="M-24,-34 Q0,-20 24,-34 L20,-24 Q0,-12 -20,-24 Z" fill="#534ab7" />
      <circle cy="-22" r="6" fill="#fac775" />
    </>
  ),
  "flower-crown": (
    <>
      <path
        d="M-40,8 Q0,-14 40,8"
        stroke="#639922"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      {[
        { x: -30, y: 0, petals: "#ed93b1" },
        { x: -15, y: -6, petals: "#fac775" },
        { x: 0, y: -8, petals: "#ed93b1" },
        { x: 15, y: -6, petals: "#fac775" },
        { x: 30, y: 0, petals: "#ed93b1" },
      ].map((flower) => (
        <g key={flower.x} transform={`translate(${flower.x} ${flower.y})`}>
          {[0, 72, 144, 216, 288].map((angle) => (
            <circle
              key={angle}
              cx={Math.round(600 * Math.cos((angle * Math.PI) / 180)) / 100}
              cy={Math.round(600 * Math.sin((angle * Math.PI) / 180)) / 100}
              r="5"
              fill={flower.petals}
            />
          ))}
          <circle r="3.5" fill="#faeeda" />
        </g>
      ))}
    </>
  ),
};

type AccessoryIconProps = {
  id: AccessoryId;
  className?: string;
  /** Hides the drawing from screen readers when its name is written next to it. */
  decorative?: boolean;
};

/** An accessory on its own, as shown in its celebration and in the creature's list. */
export default function AccessoryIcon({ id, className, decorative = false }: AccessoryIconProps) {
  const label = ACCESSORIES.find((accessory) => accessory.id === id)?.label;
  return (
    <svg
      viewBox="-50 -50 100 100"
      className={className}
      data-accessory={id}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
    >
      {DRAWINGS[id]}
    </svg>
  );
}
