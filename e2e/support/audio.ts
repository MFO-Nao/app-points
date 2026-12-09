import type { Page } from "@playwright/test";

/**
 * Replaces the browser's audio with a fake that records the notes the app plays (their starting
 * frequency, in order), so tests can tell which sound played. Call before the page loads.
 */
export async function fakeAudio(page: Page) {
  await page.addInitScript(() => {
    const played: number[] = [];
    // The event being handled each time the app asks the audio to start (null outside one).
    const resumedDuring: (string | null)[] = [];
    (window as unknown as { __resumedDuring: typeof resumedDuring }).__resumedDuring =
      resumedDuring;
    (window as unknown as { __played: number[] }).__played = played;
    const param = () => ({
      value: 0,
      setValueAtTime(value: number) {
        this.value = value;
      },
      exponentialRampToValueAtTime() {},
      linearRampToValueAtTime() {},
    });
    class FakeAudioContext {
      state = "suspended";
      currentTime = 0;
      destination = {};
      resume() {
        resumedDuring.push(window.event?.type ?? null);
        this.state = "running";
        return Promise.resolve();
      }
      createGain() {
        return { gain: param(), connect: (node: unknown) => node };
      }
      createOscillator() {
        const frequency = param();
        return {
          type: "sine",
          frequency,
          connect: (node: unknown) => node,
          // The silent note that starts the audio has no frequency set: it is not a sound.
          start: () => {
            if (frequency.value > 0) played.push(frequency.value);
          },
          stop: () => {},
        };
      }
    }
    Object.defineProperty(window, "AudioContext", { value: FakeAudioContext });
  });
  return {
    /** Starting frequencies of the notes played so far. */
    played: () => page.evaluate(() => (window as unknown as { __played: number[] }).__played),
    /** For each start of the audio, the event it happened in (Safari only allows a touch). */
    resumedDuring: () =>
      page.evaluate(
        () => (window as unknown as { __resumedDuring: (string | null)[] }).__resumedDuring,
      ),
  };
}
