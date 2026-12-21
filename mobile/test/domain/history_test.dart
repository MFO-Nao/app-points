import 'package:eclo/config/game.dart';
import 'package:eclo/domain/history.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('reasonLabel', () {
    test('is what the parent wrote', () {
      expect(reasonLabel('A mis la table', 'free'), 'A mis la table');
    });

    test('tells the points of a mission done by its text', () {
      expect(reasonLabel('Ranger ta chambre', 'mission'), 'Mission : ranger ta chambre');
      expect(reasonLabel('', 'mission'), 'Mission : ');
    });

    test('tells the points of a routine finished by its name, and lets them be undone', () {
      expect(reasonLabel('Routine du soir', 'routine'), 'Routine : routine du soir');
      expect(isUndoableKind('routine'), isTrue);
    });

    test('is the category of points given before, or « Autre » when it is unknown', () {
      for (final category in pastCategories) {
        expect(reasonLabel(null, category.id), category.label);
      }
      expect(reasonLabel(null, 'dishes'), 'Autre');
    });
  });

  test('tells a meal and a poop cleaned, and never lets them be undone', () {
    expect(reasonLabel(null, 'meal'), 'A mangé');
    expect(reasonLabel(null, 'poop'), 'A nettoyé un caca');
    expect(isUndoableKind('meal'), isFalse);
    expect(isUndoableKind('poop'), isFalse);
    expect(isUndoableKind('free'), isTrue);
    expect(isUndoableKind('mission'), isTrue);
  });

  test('names the giver without an e-mail address', () {
    expect(giverLabels, {
      Giver.me: 'Toi',
      Giver.other: "L'autre parent",
      Giver.unknown: 'Un parent',
    });
  });

  group('givenAtLabel', () {
    final now = DateTime(2026, 12, 9, 16);

    test('says today, yesterday, then the day', () {
      expect(givenAtLabel(DateTime(2026, 12, 9, 14, 32), now), "Aujourd'hui 14:32");
      expect(givenAtLabel(DateTime(2026, 12, 8, 9, 5), now), 'Hier 09:05');
      expect(givenAtLabel(DateTime(2026, 12, 7, 18), now), 'lun. 7 déc. 18:00');
      expect(givenAtLabel(DateTime(2026, 1, 4, 8), now), 'dim. 4 janv. 08:00');
    });

    test('reads a time of the database in the phone time zone', () {
      final utc = DateTime(2026, 12, 9, 14, 32).toUtc();
      expect(givenAtLabel(utc, now), "Aujourd'hui 14:32");
    });
  });
}
