import type { Palette } from "@/config/game";
import { ellipsePath } from "../drawing";
import Belly from "../parts/Belly";
import Cheeks from "../parts/Cheeks";
import Feet from "../parts/Feet";
import OpenMouth from "../parts/OpenMouth";
import RoundEyes from "../parts/RoundEyes";
import ShadedShape from "../parts/ShadedShape";
import Shine from "../parts/Shine";

/** Baby: a round ball with huge eyes and a single curl. Feet at the origin, back to front. */
export default function BabyBody({ palette }: { palette: Palette }) {
  return (
    <g data-part="creature">
      <ShadedShape
        part="tuft"
        d="M-2,-108 C-10,-124 4,-136 14,-128 C6,-127 2,-120 5,-109Z"
        fill={palette.dark}
        palette={palette}
        shade={false}
        outlineWidth={3}
      />
      <Feet palette={palette} x={22} rx={14} ry={8} toes={0} toeGap={0} />
      <ShadedShape
        part="body"
        d={ellipsePath(0, -56, 60, 54)}
        fill={palette.body}
        palette={palette}
      >
        <Shine cx={-32} cy={-86} rx={15} ry={8} />
      </ShadedShape>
      <Belly palette={palette} cx={0} cy={-32} rx={34} ry={21} />
      <RoundEyes x={21} y={-66} rx={11} ry={13} />
      <Cheeks x={38} y={-48} rx={8} />
      <OpenMouth y={-51} halfWidth={9} />
    </g>
  );
}
