/** The dot that tells something new (US-48). Decorative: the text next to it says it. */
export default function NewDot() {
  return (
    <span
      aria-hidden="true"
      data-testid="new-dot"
      className="bg-danger ring-background block size-3.5 shrink-0 rounded-full ring-2"
    />
  );
}
