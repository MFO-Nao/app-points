// Draws the PNGs of the native app's launcher icon and iPhone launch screen from one egg (US-65):
//   node scripts/native-icons.mjs && cd mobile && dart run flutter_launcher_icons
// The egg is the one of src/components/brand/EggIcon.tsx. sharp comes with Next.js; this script is
// run by hand when the egg changes, never by the build.
import { join } from "node:path";
import sharp from "sharp";

const CREAM = "#fff8f0";
const SHELL = "M50 6 C29 6 15 40 15 61 C15 82 31 95 50 95 C69 95 85 82 85 61 C85 40 71 6 50 6 Z";

const EGG = `
  <path d="${SHELL}" fill="#5dcaa5"/>
  <ellipse cx="36" cy="34" rx="7" ry="11" fill="#e1f5ee"/>
  <circle cx="62" cy="46" r="7" fill="#0f6e56"/>
  <circle cx="40" cy="70" r="5" fill="#0f6e56"/>
  <circle cx="66" cy="74" r="4" fill="#0f6e56"/>`;

// Android tints this one with the phone's colours: a silhouette, its spots cut out.
const SILHOUETTE = `
  <mask id="spots">
    <rect width="100" height="100" fill="white"/>
    <ellipse cx="36" cy="34" rx="7" ry="11" fill="black"/>
    <circle cx="62" cy="46" r="7" fill="black"/>
    <circle cx="40" cy="70" r="5" fill="black"/>
    <circle cx="66" cy="74" r="4" fill="black"/>
  </mask>
  <path d="${SHELL}" fill="white" mask="url(#spots)"/>`;

const mobile = join(import.meta.dirname, "..", "mobile");
const icons = join(mobile, "assets", "icon");
const launch = join(mobile, "ios/Runner/Assets.xcassets/LaunchImage.imageset");

/** `scale`: share of the square taken by the egg's 100 × 100 grid, centred. */
async function draw(file, { size, scale, art = EGG, background }) {
  const side = 100 / scale;
  const start = (100 - side) / 2;
  const fill = background
    ? `<rect x="${start}" y="${start}" width="${side}" height="${side}" fill="${background}"/>`
    : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${start} ${start} ${side} ${side}">${fill}${art}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file);
}

// 1024: the App Store's size. The Android layers are inset by 16 % in the adaptive icon.
await draw(join(icons, "icon.png"), { size: 1024, scale: 0.78, background: CREAM });
await draw(join(icons, "foreground.png"), { size: 1024, scale: 0.78 });
await draw(join(icons, "monochrome.png"), { size: 1024, scale: 0.78, art: SILHOUETTE });
// 144 points, like the egg of android/app/src/main/res/drawable/launch_egg.xml.
await draw(join(launch, "LaunchImage.png"), { size: 144, scale: 1 });
await draw(join(launch, "LaunchImage@2x.png"), { size: 288, scale: 1 });
await draw(join(launch, "LaunchImage@3x.png"), { size: 432, scale: 1 });
