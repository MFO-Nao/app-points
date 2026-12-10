import type { Palette } from "@/config/game";
import { ellipsePath } from "../drawing";
import AlmondEyes from "../parts/AlmondEyes";
import Belly from "../parts/Belly";
import Cheeks from "../parts/Cheeks";
import Fang from "../parts/Fang";
import Feet from "../parts/Feet";
import Mane from "../parts/Mane";
import OpenMouth from "../parts/OpenMouth";
import ShadedShape from "../parts/ShadedShape";
import Shine from "../parts/Shine";
import Stripes from "../parts/Stripes";

const SIDES = [-1, 1] as const;
const BODY =
  "M0,-132 C46,-132 64,-98 64,-64 C64,-24 44,0 0,0 C-44,0 -64,-24 -64,-64 C-64,-98 -46,-132 0,-132Z";

/**
 * Adult: head and body apart, standing upright, with a long spiky mane around the head and down
 * the back, almond eyes with brows and two fangs.
 */
export default function AdultBody({ palette }: { palette: Palette }) {
  return (
    <g data-part="creature">
      <ShadedShape
        part="tail"
        d="M40,-8 C96,-6 126,-50 116,-118 C108,-66 86,-36 42,-34Z"
        fill={palette.body}
        palette={palette}
      />
      <Mane
        palette={palette}
        part="back-mane"
        spikes={{
          cx: 0,
          cy: -70,
          rx: 60,
          ry: 62,
          inner: 0.97,
          outer: 1.42,
          from: 135,
          to: 405,
          count: 13,
        }}
      />
      <Mane
        palette={palette}
        spikes={{
          cx: 0,
          cy: -150,
          rx: 48,
          ry: 42,
          inner: 1,
          outer: 1.55,
          from: 0,
          to: 360,
          count: 14,
        }}
      />
      <g data-part="ears">
        {SIDES.map((x) => (
          <g key={x}>
            <ShadedShape
              d={`M${26 * x},-180 C${36 * x},-208 ${58 * x},-226 ${70 * x},-226 C${72 * x},-204 ${64 * x},-178 ${48 * x},-160Z`}
              fill={palette.body}
              palette={palette}
            />
            <path
              d={`M${34 * x},-182 C${42 * x},-202 ${56 * x},-214 ${64 * x},-216 C${65 * x},-200 ${60 * x},-184 ${50 * x},-172Z`}
              fill={palette.light}
            />
          </g>
        ))}
      </g>
      <Feet palette={palette} x={30} rx={23} ry={12} toes={3} toeGap={8} />
      <ShadedShape part="body" d={BODY} fill={palette.body} palette={palette}>
        <Shine cx={-36} cy={-100} rx={12} ry={7} />
      </ShadedShape>
      <Belly palette={palette} cx={0} cy={-52} rx={40} ry={44} plates={3} />
      <g data-part="arms">
        {SIDES.map((x) => (
          <ShadedShape
            key={x}
            d={ellipsePath(64 * x, -72, 12, 23)}
            fill={palette.body}
            palette={palette}
            transform={`rotate(${-22 * x} ${64 * x} -72)`}
          />
        ))}
      </g>
      <ShadedShape
        part="head"
        d={ellipsePath(0, -150, 50, 42)}
        fill={palette.body}
        palette={palette}
      >
        <Shine cx={-26} cy={-176} rx={13} ry={7} />
      </ShadedShape>
      <Stripes palette={palette} y={-192} width={4.5} />
      <AlmondEyes />
      <Cheeks x={36} y={-134} rx={6} opacity={0.3} />
      <OpenMouth y={-132} halfWidth={14}>
        <Fang x={-8} y={-130} />
        <Fang x={8} y={-130} />
      </OpenMouth>
    </g>
  );
}
