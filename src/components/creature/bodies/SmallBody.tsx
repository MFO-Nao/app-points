import type { Palette } from "@/config/game";
import { ellipsePath } from "../drawing";
import Belly from "../parts/Belly";
import Cheeks from "../parts/Cheeks";
import Feet from "../parts/Feet";
import OpenMouth from "../parts/OpenMouth";
import RoundEyes from "../parts/RoundEyes";
import ShadedShape from "../parts/ShadedShape";
import Shine from "../parts/Shine";

const SIDES = [-1, 1] as const;

/** Small: a taller ball that gains pointed ears, arms, toes and a double curl. */
export default function SmallBody({ palette }: { palette: Palette }) {
  return (
    <g data-part="creature">
      <g data-part="ears">
        {SIDES.map((x) => (
          <g key={x}>
            <ShadedShape
              d={`M${22 * x},-108 C${30 * x},-130 ${44 * x},-146 ${52 * x},-146 C${56 * x},-130 ${52 * x},-112 ${40 * x},-96Z`}
              fill={palette.body}
              palette={palette}
            />
            <path
              d={`M${30 * x},-112 C${36 * x},-126 ${44 * x},-134 ${48 * x},-136 C${50 * x},-126 ${48 * x},-116 ${42 * x},-108Z`}
              fill={palette.light}
            />
          </g>
        ))}
      </g>
      <ShadedShape
        part="tuft"
        d="M-4,-118 C-14,-136 2,-148 14,-140 C6,-139 2,-132 5,-120Z M4,-119 C4,-134 20,-138 24,-128 C16,-130 12,-126 10,-118Z"
        fill={palette.dark}
        palette={palette}
        shade={false}
        outlineWidth={3}
      />
      <Feet palette={palette} x={24} rx={16} ry={9} toes={2} toeGap={7} />
      <ShadedShape
        part="body"
        d={ellipsePath(0, -62, 56, 60)}
        fill={palette.body}
        palette={palette}
      >
        <Shine cx={-30} cy={-98} rx={14} ry={8} />
      </ShadedShape>
      <Belly palette={palette} cx={0} cy={-38} rx={34} ry={27} />
      <g data-part="arms">
        {SIDES.map((x) => (
          <ShadedShape
            key={x}
            d={ellipsePath(56 * x, -50, 10, 15)}
            fill={palette.body}
            palette={palette}
            transform={`rotate(${-25 * x} ${56 * x} -50)`}
          />
        ))}
      </g>
      <RoundEyes x={20} y={-76} rx={9} ry={11} />
      <Cheeks x={37} y={-58} rx={7.5} />
      <OpenMouth y={-61} halfWidth={8.5} />
    </g>
  );
}
