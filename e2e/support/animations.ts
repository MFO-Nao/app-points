import type { Locator } from "@playwright/test";

/**
 * Touches a creature and returns a reader of the CSS animations started since, by keyframes name.
 * They are noted by the page as they start: a reaction lasts less than a second, so looking for it
 * afterwards could come too late on a busy machine.
 */
export async function touch(creature: Locator) {
  await creature.evaluate((element) => {
    const started: string[] = [];
    element.addEventListener("animationstart", (event) =>
      started.push((event as AnimationEvent).animationName),
    );
    Object.assign(element, { startedAnimations: started });
  });
  await creature.click();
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
