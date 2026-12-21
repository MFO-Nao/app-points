import 'package:eclo/domain/points_text.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('counts points in French: singular below 2', () {
    expect(pointsText(0), '0 point');
    expect(pointsText(1), '1 point');
    expect(pointsText(2), '2 points');
    expect(shortPointsText(1), '1 pt');
    expect(shortPointsText(30), '30 pts');
  });
}
