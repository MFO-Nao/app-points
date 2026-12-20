// Family code rules, checked before any network call: the mirror of src/domain/family.ts.

/// Letters and digits that cannot be mistaken for one another when read aloud or copied: no 0/O,
/// 1/I/L. Mirrored in the SQL that generates codes (supabase/migrations).
const familyCodeAlphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const familyCodeLength = 6;

/// A V1 family is two parents.
const maxParentsPerFamily = 2;

final _separators = RegExp(r'[\s-]+');
final _codePattern = RegExp('^[$familyCodeAlphabet]{$familyCodeLength}\$');

/// Uppercases and drops spaces and dashes, so "abc 23-4" and "ABC234" are the same code.
String normalizeFamilyCode(String input) => input.replaceAll(_separators, '').toUpperCase();

/// True for 6 characters of the family code alphabet, once normalized.
bool isFamilyCode(String input) => _codePattern.hasMatch(normalizeFamilyCode(input));
