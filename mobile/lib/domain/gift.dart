// The rules of a gift of points, as src/domain/gift.ts, checked before any network call: how many,
// and why. The database holds the same rules (supabase/migrations, point_events).

const reasonMaxLength = 60;

/// Whether [points] is a whole number of points from 1 to [max] (maxPointsPerGift in the app).
bool isGiftPoints(int points, int max) => points >= 1 && points <= max;

/// [input] trimmed, with every run of spaces made one: " a mis  la table " is "a mis la table".
String normalizeReason(String input) => input.trim().replaceAll(RegExp(r'\s+'), ' ');

/// Whether [input] makes a reason once normalized: 1 to 60 characters, counted as the database
/// does (« é » and « 👍 » are one each).
bool isReason(String input) {
  final length = normalizeReason(input).runes.length;
  return length >= 1 && length <= reasonMaxLength;
}
