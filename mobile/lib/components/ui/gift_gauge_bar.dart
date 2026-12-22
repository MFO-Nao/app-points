import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../config/theme.dart';
import '../../domain/gift_gauge.dart';
import '../creature/drawing.dart' show CreatureColors;
import '../creature/svg_path.dart';

/// A gauge with the gifts of the stage laid on it (ADR 0029), in the creature's colours. The
/// parcels are decorative: [label] and [value] tell VoiceOver how far the next step is.
class GiftGaugeBar extends StatelessWidget {
  const GiftGaugeBar({
    super.key,
    required this.ratio,
    required this.colors,
    required this.label,
    required this.value,
    this.gifts = const [],
    this.height = 12,
    this.giftSize = 30,
  });

  final double ratio;
  final CreatureColors colors;
  final String label;
  final String? value;
  final List<GaugeGift> gifts;
  final double height;
  final double giftSize;

  @override
  Widget build(BuildContext context) {
    final bar = ClipRRect(
      borderRadius: BorderRadius.circular(height),
      child: LinearProgressIndicator(
        value: ratio.clamp(0, 1),
        minHeight: height,
        color: colors.body,
        backgroundColor: EcloTones.of(context).foreground.withValues(alpha: 0.1),
      ),
    );
    return Semantics(
      label: label,
      value: value,
      excludeSemantics: true,
      child: gifts.isEmpty
          ? bar
          : SizedBox(
              height: math.max(height, giftSize),
              child: LayoutBuilder(
                builder: (context, constraints) => Stack(
                  alignment: Alignment.centerLeft,
                  children: [
                    bar,
                    for (final gift in gifts)
                      Positioned(
                        // Kept inside the gauge: a gift at its very end does not overflow it.
                        left: gift.at * (constraints.maxWidth - giftSize),
                        top: 0,
                        child: ParcelIcon(
                          key: ValueKey(gift.threshold),
                          state: gift.state,
                          colors: colors,
                          size: giftSize,
                        ),
                      ),
                  ],
                ),
              ),
            ),
    );
  }
}

/// A gift on the gauge: a wrapped parcel still to earn (the next one wiggles now and then), or an
/// opened parcel with a little star once earned. It never shows the accessory: a surprise.
class ParcelIcon extends StatefulWidget {
  const ParcelIcon({super.key, required this.state, required this.colors, required this.size});

  final GiftState state;
  final CreatureColors colors;
  final double size;

  @override
  State<ParcelIcon> createState() => _ParcelIconState();
}

/// How long one wiggle cycle lasts: still most of the time, then a little shake.
const parcelWiggle = Duration(milliseconds: 2400);

class _ParcelIconState extends State<ParcelIcon> with SingleTickerProviderStateMixin {
  late final _clock = AnimationController(vsync: this, duration: parcelWiggle);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _follow();
  }

  @override
  void didUpdateWidget(ParcelIcon oldWidget) {
    super.didUpdateWidget(oldWidget);
    _follow();
  }

  void _follow() {
    if (widget.state == GiftState.next && !MediaQuery.disableAnimationsOf(context)) {
      if (!_clock.isAnimating) _clock.repeat();
    } else {
      _clock
        ..stop()
        ..value = 0;
    }
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _clock,
    builder: (context, child) {
      final (lift, turn) = wiggle(_clock.value);
      return Transform.translate(
        offset: Offset(0, -lift),
        child: Transform.rotate(
          angle: turn * math.pi / 180,
          alignment: const Alignment(0, 0.8),
          child: child,
        ),
      );
    },
    child: SizedBox.square(
      dimension: widget.size,
      child: CustomPaint(painter: _ParcelPainter(widget.state, widget.colors)),
    ),
  );
}

/// The parcel's lift and turn (degrees) at [t] of its cycle, as the web app's wiggle keyframes.
(double, double) wiggle(double t) {
  const keys = [
    (0.70, 0.0, 0.0),
    (0.76, 2.0, -10.0),
    (0.82, 2.0, 9.0),
    (0.88, 0.0, -5.0),
    (0.94, 0.0, 3.0),
    (1.00, 0.0, 0.0),
  ];
  if (t <= keys.first.$1) return (0, 0);
  for (var i = 1; i < keys.length; i++) {
    final (end, lift, turn) = keys[i];
    if (t <= end) {
      final (start, lift0, turn0) = keys[i - 1];
      final k = Curves.easeInOut.transform((t - start) / (end - start));
      return (lift0 + (lift - lift0) * k, turn0 + (turn - turn0) * k);
    }
  }
  return (0, 0);
}

final _bow = svgPath('M15 9C11 3 6 5 9 8.6Z M15 9C19 3 24 5 21 8.6Z');
final _star = svgPath('M19 3l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z');

class _ParcelPainter extends CustomPainter {
  _ParcelPainter(this.state, this.colors);
  final GiftState state;
  final CreatureColors colors;

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..save()
      ..scale(size.width / 30);
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2
      ..strokeJoin = StrokeJoin.round
      ..color = colors.dark;
    void box(RRect r, Color fill) => canvas
      ..drawRRect(r, Paint()..color = fill)
      ..drawRRect(r, line);
    RRect rr(double x, double y, double w, double h, double r) =>
        RRect.fromRectAndRadius(Rect.fromLTWH(x, y, w, h), Radius.circular(r));
    if (state == GiftState.earned) {
      box(rr(6, 14, 18, 12, 3), colors.light);
      canvas.drawRect(const Rect.fromLTWH(13.5, 14, 3, 12), Paint()..color = colors.body);
      canvas
        ..save()
        ..translate(7, 11)
        ..rotate(-24 * math.pi / 180)
        ..translate(-7, -11);
      box(rr(4, 8, 22, 6, 2.5), colors.light);
      canvas
        ..restore()
        ..drawPath(_star, Paint()..color = EcloColors.star);
    } else {
      box(rr(5, 12, 20, 14, 3), colors.body);
      box(rr(3.5, 9, 23, 6, 2.5), colors.body);
      canvas
        ..drawRect(const Rect.fromLTWH(13.5, 9, 3, 17), Paint()..color = EcloColors.surface)
        ..drawPath(_bow, Paint()..color = EcloColors.surface)
        ..drawPath(_bow, line..strokeWidth = 1.6);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_ParcelPainter oldDelegate) =>
      oldDelegate.state != state || oldDelegate.colors.body != colors.body;
}
