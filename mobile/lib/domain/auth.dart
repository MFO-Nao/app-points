// Sign-in input rules, checked before any network call: the mirror of src/domain/auth.ts.

final _email = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');
final _spaces = RegExp(r'\s+');
final _sixDigits = RegExp(r'^\d{6}$');

/// Trims and lowercases an e-mail address.
String normalizeEmail(String input) => input.trim().toLowerCase();

/// True for a plausible e-mail address: something@domain.tld, without spaces.
bool isEmail(String input) => _email.hasMatch(normalizeEmail(input));

/// Removes the spaces people (or the phone's autofill) may put inside a code.
String normalizeCode(String input) => input.replaceAll(_spaces, '');

/// True for exactly 6 digits, once spaces are removed.
bool isSixDigitCode(String input) => _sixDigits.hasMatch(normalizeCode(input));
