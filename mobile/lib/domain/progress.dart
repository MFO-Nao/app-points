import '../config/game.dart';

// The creature's stage, derived from the total of points and never stored: the mirror of
// src/domain/progress.ts.

/// Where a total stands: its stage, the next one (null at the last), the points still needed and
/// how far along the way to the next stage, from 0 to 1.
class Progress {
  const Progress(this.stage, this.next, this.pointsToNext, this.ratio);
  final Stage stage;
  final Stage? next;
  final int pointsToNext;
  final double ratio;
}

int _stageIndexFor(int total, List<Stage> stageList) {
  if (total < 0) throw RangeError('Total must be a whole number of points, 0 or more: $total');
  var reached = -1;
  for (var index = 0; index < stageList.length; index++) {
    if (total >= stageList[index].threshold) reached = index;
  }
  if (reached == -1) throw RangeError('No stage is reached with $total points');
  return reached;
}

/// The stage a total reaches.
Stage stageFor(int total, [List<Stage> stageList = stages]) =>
    stageList[_stageIndexFor(total, stageList)];

/// The stage a total reaches, and the way to the next one.
Progress progressFor(int total, [List<Stage> stageList = stages]) {
  final index = _stageIndexFor(total, stageList);
  final stage = stageList[index];
  if (index + 1 == stageList.length) return Progress(stage, null, 0, 1);
  final next = stageList[index + 1];
  return Progress(
    stage,
    next,
    next.threshold - total,
    (total - stage.threshold) / (next.threshold - stage.threshold),
  );
}

/// Whether the egg shows a crack: the creature is still at its first stage (the egg) and at least
/// [crackRatio] of the way to hatching. Derived from the total, like the stage: never stored.
bool isAboutToHatch(
  int total, [
  List<Stage> stageList = stages,
  double crackRatio = eggCrackRatio,
]) {
  if (!(crackRatio > 0 && crackRatio < 1)) {
    throw RangeError('The crack ratio must be between 0 and 1: $crackRatio');
  }
  final progress = progressFor(total, stageList);
  return identical(progress.stage, stageList.first) &&
      progress.next != null &&
      progress.ratio >= crackRatio;
}

/// The stages to celebrate when a total rises from [before] to [after]: none if no threshold is
/// crossed, else the highest stage reached, after the hatching when an egg skips the baby stage
/// (the hatching is always shown).
List<Stage> stagesToCelebrate(int before, int after, [List<Stage> stageList = stages]) {
  final from = _stageIndexFor(before, stageList);
  final to = _stageIndexFor(after, stageList);
  if (to <= from) return const [];
  return from == 0 && to > 1 ? [stageList[1], stageList[to]] : [stageList[to]];
}
