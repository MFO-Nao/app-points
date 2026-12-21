// A child's first name, as src/domain/child.ts: trimmed, spaces collapsed, 1 to 30 characters.
// The database holds the same rule (supabase/migrations, children).

const firstNameMaxLength = 30;

/// [input] trimmed, with every run of spaces made one.
String normalizeFirstName(String input) => input.trim().replaceAll(RegExp(r'\s+'), ' ');

/// Whether [input] makes a first name once normalized, counted in characters, not code units.
bool isFirstName(String input) {
  final length = normalizeFirstName(input).runes.length;
  return length >= 1 && length <= firstNameMaxLength;
}
