import 'package:eclo/app.dart';
import 'package:eclo/components/ui/privacy_link.dart';
import 'package:eclo/data/account_repository.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/family_repository.dart';
import 'package:eclo/data/meals_repository.dart';
import 'package:eclo/data/missions_repository.dart';
import 'package:eclo/data/points_repository.dart';
import 'package:eclo/data/routines_repository.dart';
import 'package:eclo/data/sleeps_repository.dart';
import 'package:eclo/data/sound_setting.dart';
import 'package:eclo/data/wardrobe_seen.dart';
import 'package:eclo/features/family/share_text.dart';
import 'package:eclo/features/history/clock.dart';
import 'package:eclo/features/sound/sound_player.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'fake_account.dart';
import 'fake_auth.dart';
import 'fake_care.dart';
import 'fake_children.dart';
import 'fake_family.dart';
import 'fake_missions.dart';
import 'fake_points.dart';
import 'fake_routines.dart';
import 'fake_seen.dart';
import 'fake_sound.dart';

const aFamily = Family(id: 'family-1', code: 'ABC234', parentCount: 1);

/// The sounds played in the last app opened.
late FakeSoundOutput playedSounds;

/// The web pages opened by the last app.
final openedPages = <Uri>[];

/// Whether the phone has a browser to open them.
var browser = true;

/// The app, with a sign-in and a family that need no network.
Future<({FakeAuthRepository auth, FakeFamilyRepository family})> openApp(
  WidgetTester tester, {
  FakeAuthRepository? auth,
  FakeFamilyRepository? family,
  FakeChildrenRepository? children,
  FakePointsRepository? points,
  DateTime Function()? clock,
  MemoryStorage? seen,
  FakeMissionsRepository? missions,
  FakeMealsRepository? meals,
  FakeSleepsRepository? sleeps,
  FakeRoutinesRepository? routines,
  MemoryStorage? sounds,
  FakeAccountRepository? account,
  ShareText? share,
}) async {
  final fakeAuth = auth ?? FakeAuthRepository();
  final fakeFamily = family ?? FakeFamilyRepository(family: aFamily);
  final fakeChildren = children ?? FakeChildrenRepository();
  final fakePoints = points ?? FakePointsRepository(fakeChildren);
  final fakeMissions =
      missions ?? FakeMissionsRepository(fakeChildren, clock: clock ?? DateTime.now);
  final fakeMeals = meals ?? FakeMealsRepository(fakeChildren, clock: clock ?? DateTime.now);
  final fakeSleeps = sleeps ?? FakeSleepsRepository();
  final fakeRoutines = routines ?? FakeRoutinesRepository(fakeChildren);
  // The creatures breathe forever: with reduced motion they stay still, and the screens settle.
  tester.platformDispatcher.accessibilityFeaturesTestValue = const FakeAccessibilityFeatures(
    disableAnimations: true,
  );
  addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
  openedPages.clear();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        openPageProvider.overrideWithValue((page) async {
          if (!browser) throw StateError('No browser');
          openedPages.add(page);
          return true;
        }),
        authRepositoryProvider.overrideWithValue(fakeAuth),
        familyRepositoryProvider.overrideWithValue(fakeFamily),
        childrenRepositoryProvider.overrideWithValue(fakeChildren),
        pointsRepositoryProvider.overrideWithValue(fakePoints),
        missionsRepositoryProvider.overrideWithValue(fakeMissions),
        mealsRepositoryProvider.overrideWithValue(fakeMeals),
        sleepsRepositoryProvider.overrideWithValue(fakeSleeps),
        routinesRepositoryProvider.overrideWithValue(fakeRoutines),
        accountRepositoryProvider.overrideWithValue(
          account ?? FakeAccountRepository(fakeChildren, fakeFamily),
        ),
        soundSettingProvider.overrideWith((ref) {
          final setting = SoundSetting(sounds ?? MemoryStorage());
          ref.onDispose(setting.dispose);
          return setting;
        }),
        soundOutputProvider.overrideWithValue(playedSounds = FakeSoundOutput()),
        if (share != null) shareTextProvider.overrideWithValue(share),
        if (clock != null) clockProvider.overrideWithValue(clock),
        wardrobeSeenProvider.overrideWith((ref) {
          final store = WardrobeSeen(seen ?? MemoryStorage());
          ref.onDispose(store.dispose);
          return store;
        }),
      ],
      child: const EcloApp(),
    ),
  );
  await tester.pumpAndSettle();
  return (auth: fakeAuth, family: fakeFamily);
}

/// The button showing [label].
Finder button(String label) => find.ancestor(
  of: find.text(label),
  matching: find.byWidgetPredicate((widget) => widget is ButtonStyleButton),
);

Future<void> tap(WidgetTester tester, String label) async {
  await tester.ensureVisible(button(label));
  await tester.pumpAndSettle();
  await tester.tap(button(label));
  await tester.pumpAndSettle();
}

Future<void> openSettings(WidgetTester tester) async {
  await tester.tap(find.byTooltip('Réglages'));
  await tester.pumpAndSettle();
}

/// The signed-in parent, as the settings show it; back to the home screen afterwards.
Future<void> expectSignedIn(WidgetTester tester, String email) async {
  expect(find.text('Éclo'), findsOneWidget);
  await openSettings(tester);
  expect(find.text('Connecté avec $email'), findsOneWidget);
  await tester.binding.handlePopRoute();
  await tester.pumpAndSettle();
}
