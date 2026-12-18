import type { ReactNode } from "react";
import type { RoutineIconId } from "@/config/game";

/** The ink of the pictograms, the same as the mockup's (docs/reference/routines.html). */
const INK = "#3d3a4b";

/** The 12 pictures a routine can have (US-44), flat and round, in a 32 × 32 box. */
const DRAWINGS: Record<RoutineIconId, ReactNode> = {
  moon: (
    <>
      <path
        d="M20,5 C13,6 9,11 9,17 C9,23 14,28 20,28 C23,28 25,27 27,25 C20,25 15,20 15,14 C15,10 17,7 20,5Z"
        fill="#fac775"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="9" r="1.3" fill={INK} />
    </>
  ),
  sun: (
    <>
      <path
        d="M16,3 V6 M16,26 V29 M3,16 H6 M26,16 H29 M6.8,6.8 L9,9 M23,23 L25.2,25.2 M6.8,25.2 L9,23 M23,9 L25.2,6.8"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="6.5" fill="#fac775" stroke={INK} strokeWidth="2.2" />
    </>
  ),
  toothbrush: (
    <>
      <rect
        x="4"
        y="19"
        width="20"
        height="5"
        rx="2.5"
        transform="rotate(-30 14 21.5)"
        fill="#8fc7f0"
        stroke={INK}
        strokeWidth="2.2"
      />
      <path
        d="M19.5 8.5 l2.5 -4 M22.5 10.2 l2.5 -4 M25.5 12 l2.5 -4"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <rect
        x="18"
        y="8"
        width="10"
        height="5"
        rx="1.5"
        transform="rotate(-30 23 10.5)"
        fill="#fff"
        stroke={INK}
        strokeWidth="2.2"
      />
    </>
  ),
  bath: (
    <>
      <path
        d="M4 15 H28 V18 C28 23 24 26 19 26 H13 C8 26 4 23 4 18Z"
        fill="#8fc7f0"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M8 15 V8 C8 5.8 9.8 4.5 11.6 5.2"
        fill="none"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="15" cy="10" r="2.2" fill="#fff" stroke={INK} strokeWidth="1.8" />
      <circle cx="21" cy="8" r="3" fill="#fff" stroke={INK} strokeWidth="1.8" />
      <path d="M9 26 L8 29 M23 26 L24 29" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  pajamas: (
    <>
      <path
        d="M11 5 L6 8 L3 14 L7 16 L9 13 V27 H23 V13 L25 16 L29 14 L26 8 L21 5 C20 7.5 18 8.5 16 8.5 C14 8.5 12 7.5 11 5Z"
        fill="#c6b6f2"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="17" r="1.2" fill="#fff" />
      <circle cx="19" cy="21" r="1.2" fill="#fff" />
      <circle cx="13" cy="23" r="1.2" fill="#fff" />
      <circle cx="19" cy="14" r="1.2" fill="#fff" />
    </>
  ),
  book: (
    <>
      <path
        d="M16 9 C12 6 7 6 4 7 V25 C7 24 12 24 16 27 C20 24 25 24 28 25 V7 C25 6 20 6 16 9Z"
        fill="#f6a5a0"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M16 9 V27" stroke={INK} strokeWidth="2.2" />
      <path
        d="M7.5 12 C9.5 11.5 11.5 11.7 13 12.5 M7.5 16 C9.5 15.5 11.5 15.7 13 16.5 M19 12.5 C20.5 11.7 22.5 11.5 24.5 12"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
  bag: (
    <>
      <path
        d="M12 9 V7 C12 5.5 13 4.5 14.5 4.5 H17.5 C19 4.5 20 5.5 20 7 V9"
        fill="none"
        stroke={INK}
        strokeWidth="2.2"
      />
      <rect
        x="5"
        y="9"
        width="22"
        height="18"
        rx="5"
        fill="#7fd3b4"
        stroke={INK}
        strokeWidth="2.2"
      />
      <path d="M5 15 H27" stroke={INK} strokeWidth="2.2" />
      <rect
        x="13.5"
        y="13"
        width="5"
        height="5"
        rx="1.5"
        fill="#fac775"
        stroke={INK}
        strokeWidth="1.8"
      />
    </>
  ),
  plate: (
    <>
      <circle cx="16" cy="17" r="10" fill="#fff" stroke={INK} strokeWidth="2.2" />
      <circle cx="16" cy="17" r="6" fill="#fac775" stroke={INK} strokeWidth="1.8" />
      <path
        d="M3 5 V11 C3 12.5 4 13.5 5 13.5 V28 M5 5 V11 M7 5 V11 C7 12.5 6 13.5 5 13.5"
        fill="none"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M28.5 28 V5 C26.5 6 26 9 26 12 C26 14 27 15 28.5 15"
        fill="none"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  toys: (
    <>
      <rect
        x="4"
        y="15"
        width="24"
        height="12"
        rx="3"
        fill="#f6c28b"
        stroke={INK}
        strokeWidth="2.2"
      />
      <path d="M4 19 H28" stroke={INK} strokeWidth="2.2" />
      <circle cx="11" cy="11" r="5" fill="#f6a5a0" stroke={INK} strokeWidth="2.2" />
      <rect
        x="17"
        y="6"
        width="8"
        height="8"
        rx="1.5"
        transform="rotate(12 21 10)"
        fill="#8fc7f0"
        stroke={INK}
        strokeWidth="2.2"
      />
    </>
  ),
  heart: (
    <>
      <path
        d="M16 27 C9 22 4 17.5 4 12 C4 8.5 6.7 6 10 6 C12.5 6 14.6 7.4 16 9.5 C17.4 7.4 19.5 6 22 6 C25.3 6 28 8.5 28 12 C28 17.5 23 22 16 27Z"
        fill="#f6a5a0"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 11 C9.8 9.8 10.8 9 12 9"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  star: (
    <>
      <path
        d="M16 3.5 L19.6 11.2 L28 12.2 L21.8 17.9 L23.5 26.2 L16 22 L8.5 26.2 L10.2 17.9 L4 12.2 L12.4 11.2Z"
        fill="#fac775"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </>
  ),
  sport: (
    <>
      <circle cx="16" cy="16" r="11.5" fill="#fff" stroke={INK} strokeWidth="2.2" />
      <path d="M16 10.5 L20.8 14 L19 19.6 H13 L11.2 14Z" fill={INK} />
      <path
        d="M16 10.5 V5 M20.8 14 L26.5 12 M19 19.6 L22.5 25 M13 19.6 L9.5 25 M11.2 14 L5.5 12"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
};

/**
 * A routine's picture. Decorative: the routine's name says what it is, so VoiceOver skips it.
 */
export default function RoutineIcon({ icon, size = 28 }: { icon: RoutineIconId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      data-icon={icon}
      className="shrink-0"
    >
      {DRAWINGS[icon]}
    </svg>
  );
}
