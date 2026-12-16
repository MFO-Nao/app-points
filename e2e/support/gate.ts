/**
 * Holds a fake answer until the test has seen what the app shows while it waits: a fixed delay
 * could end before a busy machine draws it.
 */
export function gate() {
  let open!: () => void;
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { opened, open };
}
