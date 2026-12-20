import 'dart:convert';
import 'dart:io';

import 'package:eclo/config/game.dart';
import 'package:flutter_test/flutter_test.dart';

/// game.dart written the way game.json names things: the names of src/config/game.ts.
Map<String, Object> dartGame() {
  Map<String, Object> labelled(Labelled l) => {'id': l.id, 'label': l.label};
  return {
    'STAGES': [
      for (final s in stages) {'id': s.id, 'label': s.label, 'threshold': s.threshold},
    ],
    'EGG_CRACK_RATIO': eggCrackRatio,
    'SLOTS': [
      for (final s in slots) {'id': s.id, 'label': s.label},
    ],
    'ACCESSORIES': [
      for (final a in accessories)
        {'id': a.id, 'label': a.label, 'threshold': a.threshold, 'slot': a.slot},
    ],
    'FOODS': foods.map(labelled).toList(),
    'SPECIES': [
      for (final s in species)
        {'id': s.id, 'label': s.label, 'eggLabel': s.eggLabel, 'reveal': s.reveal, 'food': s.food},
    ],
    'PALETTES': [
      for (final p in palettes)
        {'id': p.id, 'label': p.label, 'body': p.body, 'dark': p.dark, 'light': p.light},
    ],
    'MAX_POINTS_PER_GIFT': maxPointsPerGift,
    'DEFAULT_POINTS_PER_GIFT': defaultPointsPerGift,
    'PAST_CATEGORIES': pastCategories.map(labelled).toList(),
    'UNDO_WINDOW_MINUTES': undoWindowMinutes,
    'MISSION_DURATIONS_MINUTES': missionDurationsMinutes,
    'MAX_RUNNING_MISSIONS': maxRunningMissions,
    'MEAL_FULL_MINUTES': mealFullMinutes,
    'POOP_DELAY_MINUTES': poopDelayMinutes,
    'CARE_POINTS': carePoints,
    'MAX_VISIBLE_POOPS': maxVisiblePoops,
    'ROUTINE_ICONS': routineIcons.map(labelled).toList(),
    'MAX_ROUTINES': maxRoutines,
    'MAX_ROUTINE_TASKS': maxRoutineTasks,
    'DEFAULT_ROUTINE_START_MINUTES': defaultRoutineStartMinutes,
    'DEFAULT_ROUTINE_END_MINUTES': defaultRoutineEndMinutes,
  };
}

void main() {
  test('game.dart holds the same values as src/config/game.ts', () {
    // Written from game.ts by scripts/game-json.mjs; the CI checks it is up to date.
    final json = jsonDecode(File('test/config/game.json').readAsStringSync());
    expect(dartGame(), equals(json));
  });
}
