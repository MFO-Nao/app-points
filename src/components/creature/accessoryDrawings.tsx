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
  bowtie: (
    <>
      <path
        d="M0,-4 L-28,-17 Q-35,0 -28,17 L0,4 Z M0,-4 L28,-17 Q35,0 28,17 L0,4 Z"
        fill="#e24b4a"
      />
      {[-22, 22].map((x) => (
        <circle key={x} cx={x} r="4" fill="#fcebeb" />
      ))}
      <rect x="-8" y="-9" width="16" height="18" rx="6" fill="#a32d2d" />
    </>
  ),
  cap: (
    <>
      <path d="M-34,14 Q-34,-28 0,-28 Q34,-28 34,14 Z" fill="#378add" />
      <path d="M-17,14 Q-17,-28 0,-28 Q17,-28 17,14 Z" fill="#b5d4f4" />
      <circle cy="-28" r="5" fill="#185fa5" />
      <path
        d="M-38,14 Q-36,4 0,4 Q36,4 38,14 Q40,25 28,23 Q0,14 -28,23 Q-40,25 -38,14 Z"
        fill="#185fa5"
      />
    </>
  ),
  sunglasses: (
    <>
      <path d="M-8,-6 Q0,-11 8,-6" stroke="#d85a30" strokeWidth="5" fill="none" />
      {[-22, 22].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path
            d="M-15,-12 H15 Q18,-12 18,-8 C18,8 10,15 0,15 C-10,15 -18,8 -18,-8 Q-18,-12 -15,-12 Z"
            fill="#2c2c2a"
            fillOpacity="0.85"
            stroke="#d85a30"
            strokeWidth="4"
          />
          <path d="M-10,-5 L-4,-5 L-9,4 Z" fill="#ffffff" fillOpacity="0.7" />
        </g>
      ))}
    </>
  ),
  bandana: (
    <>
      <path d="M-36,-12 H36 Q22,10 0,22 Q-22,10 -36,-12 Z" fill="#ef9f27" />
      <rect x="-39" y="-22" width="78" height="15" rx="7.5" fill="#ba7517" />
      {[
        [-17, 0],
        [17, 0],
        [0, 12],
        [0, -1],
      ].map(([x, y]) => (
        <circle key={`${x} ${y}`} cx={x} cy={y} r="3.5" fill="#faeeda" />
      ))}
    </>
  ),
  ladybug: (
    <>
      <path
        d="M-6,-22 Q-8,-32 -15,-32 M6,-22 Q8,-32 15,-32"
        stroke="#2c2c2a"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <circle cy="-16" r="13" fill="#2c2c2a" />
      <ellipse cy="5" rx="25" ry="23" fill="#e24b4a" />
      <path d="M0,-17 V28" stroke="#2c2c2a" strokeWidth="4" />
      {[-12, 12].map((x) => (
        <g key={x} fill="#2c2c2a">
          <circle cx={x} cy="-3" r="5" />
          <circle cx={x} cy="13" r="5" />
        </g>
      ))}
      {[-5, 5].map((x) => (
        <circle key={x} cx={x} cy="-20" r="3" fill="#ffffff" />
      ))}
    </>
  ),
  "heart-glasses": (
    <>
      <path d="M-8,-4 Q0,-10 8,-4" stroke="#d4537e" strokeWidth="4" fill="none" />
      {[
        "M-22,15 C-44,2 -41,-15 -30,-15 Q-24,-15 -22,-8 Q-20,-15 -14,-15 C-3,-15 0,2 -22,15Z",
        "M22,15 C0,2 3,-15 14,-15 Q20,-15 22,-8 Q24,-15 30,-15 C41,-15 44,2 22,15Z",
      ].map((lens) => (
        <path
          key={lens}
          d={lens}
          fill="#fbeaf0"
          fillOpacity="0.4"
          stroke="#d4537e"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      ))}
    </>
  ),
  "hero-mask": (
    <path
      d="M0,-15 C10,-24 30,-24 47,-19 C47,4 40,20.5 23,20.5 C11,20.5 6,11 0,8 C-6,11 -11,20.5 -23,20.5 C-40,20.5 -47,4 -47,-19 C-30,-24 -10,-24 0,-15 Z M-22,-15.5 a13.8,15.5 0 1 0 0.01,0 Z M22,-15.5 a13.8,15.5 0 1 0 0.01,0 Z"
      fill="#534ab7"
      fillRule="evenodd"
    />
  ),
  star: (
    <>
      <path
        d="M0,-29 L9.4,-11.9 L28.5,-8.3 L15.2,5.9 L17.6,25.3 L0,17 L-17.6,25.3 L-15.2,5.9 L-28.5,-8.3 L-9.4,-11.9Z"
        fill="#fac775"
        stroke="#ef9f27"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <circle cx="-7" cy="-6" r="4" fill="#faeeda" />
    </>
  ),
  medal: (
    <>
      <path d="M-32,-24 H-17 L6,-2 L-6,4 Z" fill="#378add" />
      <path d="M32,-24 H17 L-6,-2 L6,4 Z" fill="#185fa5" />
      <circle cy="10" r="17" fill="#ef9f27" />
      <circle cy="10" r="12.5" fill="#fac775" />
      <path
        d="M0,3.5 L2,7.7 L6.7,8.3 L3.2,11.6 L4.1,16.2 L0,13.9 L-4.1,16.2 L-3.2,11.6 L-6.7,8.3 L-2,7.7Z"
        fill="#faeeda"
        stroke="#faeeda"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </>
  ),
  "wizard-hat": (
    <>
      <path
        d="M-27,14 C-20,-8 -12,-28 4,-42 Q9,-45 11,-40 C12,-32 16,-27 22,-25 Q26,-22 21,-20 C17,-10 23,2 27,14 Z"
        fill="#7f77dd"
      />
      <path d="M-28,15 Q-25,6 -23,2 Q0,10 23,2 L28,15 Z" fill="#fac775" />
      <path
        d="M-2,-20 L0.4,-15.2 L5.6,-14.5 L1.8,-10.8 L2.7,-5.5 L-2,-8 L-6.7,-5.5 L-5.8,-10.8 L-9.6,-14.5 L-4.4,-15.2Z"
        fill="#faeeda"
        stroke="#faeeda"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <ellipse cy="16" rx="42" ry="8" fill="#534ab7" />
    </>
  ),
};
