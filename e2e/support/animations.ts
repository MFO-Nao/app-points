import type { Locator } from "@playwright/test";

/**
 * Returns a reader of the CSS animations a creature starts from now on, by keyframes name.
 * They are noted by the page as they start: a reaction lasts less than a second, so looking for it
 * afterwards could come too late on a busy machine.
 */
export async function watch(creature: Locator) {
  await creature.evaluate((element) => {
    const started: string[] = [];
    element.addEventListener("animationstart", (event) =>
      started.push((event as AnimationEvent).animationName),
    );
    Object.assign(element, { startedAnimations: started });
  });
  /** Number of animations started with these keyframes (CSS modules hash their names). */
  return (keyframes: string) =>
    creature.evaluate(
      (element, name) =>
        (element as unknown as { startedAnimations: string[] }).startedAnimations.filter(
          (started) => started.includes(name),
        ).length,
      keyframes,
    );
}

/** Touches a creature and returns a reader of the animations started since (see `watch`). */
export async function touch(creature: Locator) {
  const started = await watch(creature);
  await creature.click();
  return started;
}

/**
 * Where a part of a creature is all along one of its animations: how far the middle and the bottom
 * of its outlines are from their place at rest, in units of the drawing (280 wide, down is
 * positive). Its other animations are held at rest. With `touching`, the creature is touched first,
 * in the same step: its reaction is too short to be caught by another one. `shapes` are those
 * measured: by default the outlines, which have round joins, as shadows and patterns are clipped and
 * larger than what shows.
 */
export async function positions(
  creature: Locator,
  part: string,
  keyframes: string,
  { touching = false, shapes = 'path[stroke-linejoin="round"]' } = {},
) {
  return creature.evaluate(
    async (element, { selector, name, touching, shapes }) => {
      if (touching) {
        (element as HTMLElement).click();
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      const svg = element.closest("svg") ?? element.querySelector("svg")!;
      const target = svg.querySelector(selector)!;
      const unit = svg.getBoundingClientRect().width / 280;
      const measure = () => {
        const boxes = [...target.querySelectorAll(shapes)].map((outline) =>
          outline.getBoundingClientRect(),
        );
        const left = Math.min(...boxes.map((box) => box.left));
        const right = Math.max(...boxes.map((box) => box.right));
        const bottom = Math.max(...boxes.map((box) => box.bottom));
        return { x: (left + right) / 2 / unit, bottom: bottom / unit };
      };
      const all = svg.getAnimations({ subtree: true }) as CSSAnimation[];
      for (const other of all) other.pause();
      const animation = all.find(
        (candidate) =>
          candidate.animationName.includes(name) &&
          (candidate.effect as KeyframeEffect).target === target,
      );
      if (!animation) throw new Error(`${name} is not running on ${selector}`);
      const { delay = 0, duration } = animation.effect!.getTiming();
      for (const other of all) if (other !== animation) other.currentTime = 0;
      const properties = animation.effect as KeyframeEffect;
      const keyframesOf = properties.getKeyframes();
      properties.setKeyframes([{ transform: "none" }, { transform: "none" }]);
      const rest = measure();
      properties.setKeyframes(keyframesOf as unknown as Keyframe[]);
      return Array.from({ length: 21 }, (_, step) => {
        animation.currentTime = delay + (Number(duration) * step) / 21;
        const { x, bottom } = measure();
        return { x: x - rest.x, bottom: bottom - rest.bottom };
      });
    },
    { selector: part, name: keyframes, touching, shapes },
  );
}
