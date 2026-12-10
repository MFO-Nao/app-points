import type { Palette } from "@/config/game";
import { ellipsePath } from "../drawing";
import Belly from "../parts/Belly";
import Cheeks from "../parts/Cheeks";
import DeterminedEyes from "../parts/DeterminedEyes";
import Fang from "../parts/Fang";
import Feet from "../parts/Feet";
import Mane from "../parts/Mane";
import OpenMouth from "../parts/OpenMouth";
import ShadedShape from "../parts/ShadedShape";
import Shine from "../parts/Shine";
import Stripes from "../parts/Stripes";

const SIDES = [-1, 1] as const;
const BODY =
  "M0,-140 C40,-140 58,-112 56,-84 C54,-62 62,-40 60,-24 C58,-6 36,0 0,0 C-36,0 -58,-6 -60,-24 C-62,-40 -54,-62 -56,-84 C-58,-112 -40,-140 0,-140Z";

/** Big: a pear-shaped body, a first spiky mane behind the head, a tapered tail and a fang. */
export default function BigBody({ palette }: { palette: Palette }) {
  return (
    <g data-part="creature">
      <ShadedShape
        part="tail"
        d="M36,-8 C80,-6 104,-44 96,-96 C90,-56 72,-32 38,-30Z"
        fill={palette.body}
        palette={palette}
      />
      <Mane
        palette={palette}
        spikes={{
          cx: 0,
          cy: -100,
          rx: 50,
          ry: 50,
          inner: 1,
          outer: 1.42,
          from: 160,
          to: 380,
          count: 9,
        }}
      />
      <g data-part="ears">
        {SIDES.map((x) => (
          <g key={x}>
            <ShadedShape
              d={`M${24 * x},-122 C${34 * x},-148 ${52 * x},-166 ${62 * x},-166 C${64 * x},-146 ${58 * x},-122 ${44 * x},-106Z`}
              fill={palette.body}
              palette={palette}
            />
            <path
              d={`M${32 * x},-124 C${40 * x},-142 ${50 * x},-154 ${56 * x},-156 C${57 * x},-142 ${54 * x},-128 ${46 * x},-118Z`}
              fill={palette.light}
            />
          </g>
        ))}
      </g>
      <Feet palette={palette} x={26} rx={19} ry={10} toes={3} toeGap={7} />
      <ShadedShape part="body" d={BODY} fill={palette.body} palette={palette}>
        <Shine cx={-30} cy={-116} rx={13} ry={7} />
      </ShadedShape>
      <Stripes palette={palette} y={-139} width={4} />
      <Belly palette={palette} cx={0} cy={-36} rx={38} ry={30} plates={2} />
      <g data-part="arms">
        {SIDES.map((x) => (
          <ShadedShape
            key={x}
            d={ellipsePath(60 * x, -58, 11, 19)}
            fill={palette.body}
            palette={palette}
            transform={`rotate(${-20 * x} ${60 * x} -58)`}
          />
        ))}
      </g>
      <DeterminedEyes x={21} y={-90} rx={8.5} ry={11} lidColor={palette.body} />
      <Cheeks x={38} y={-70} rx={6.5} opacity={0.4} />
      <OpenMouth y={-73} halfWidth={11}>
        <Fang x={6} y={-71.6} />
      </OpenMouth>
    </g>
  );
}
