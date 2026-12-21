// Points in words, as src/domain/pointsText.ts: singular below 2, as French counts.

/// « 0 point », « 1 point », « 12 points ».
String pointsText(int points) => '$points ${points < 2 ? 'point' : 'points'}';

/// « 1 pt », « 12 pts », where space is short.
String shortPointsText(int points) => '$points ${points < 2 ? 'pt' : 'pts'}';
