// All game values of the native app (ADR 0034), the mirror of src/config/game.ts: the comments
// there explain each value. Change both files together, then run `node scripts/game-json.mjs`:
// test/config/game_mirror_test.dart fails while the two say different things.
//
// Stages and unlocked accessories are derived from the total: nothing stored needs updating.

/// A creature stage: `threshold` is the total of points needed to reach it.
class Stage {
  const Stage(this.id, this.label, this.threshold);
  final String id;
  final String label;
  final int threshold;
}

/// Where an accessory goes on a creature. One accessory each.
class Slot {
  const Slot(this.id, this.label);
  final String id;
  final String label;
}

/// An accessory, unlocked once the total reaches `threshold`, worn on its `slot`.
class Accessory {
  const Accessory(this.id, this.label, this.threshold, this.slot);
  final String id;
  final String label;
  final int threshold;
  final String slot;
}

/// Something with an id and a label: a food, a past category, a routine picture.
class Labelled {
  const Labelled(this.id, this.label);
  final String id;
  final String label;
}

/// A species, hidden in its egg until it hatches: only `eggLabel` may be shown before.
class Species {
  const Species({
    required this.id,
    required this.label,
    required this.eggLabel,
    required this.reveal,
    required this.food,
  });
  final String id;
  final String label;
  final String eggLabel;
  final String reveal;
  final String food;
}

/// The colors of a creature: body, dark details and light belly, as #rrggbb.
class Palette {
  const Palette(this.id, this.label, this.body, this.dark, this.light);
  final String id;
  final String label;
  final String body;
  final String dark;
  final String light;
}

const stages = [
  Stage('egg', 'Œuf', 0),
  Stage('baby', 'Bébé', 30),
  Stage('small', 'Petit', 150),
  Stage('big', 'Grand', 400),
  Stage('adult', 'Adulte', 800),
];

const eggCrackRatio = 2 / 3;

const slots = [
  Slot('head', 'Tête'),
  Slot('eyes', 'Yeux'),
  Slot('neck', 'Cou'),
  Slot('forehead', 'Front'),
];

const accessories = [
  Accessory('bow', 'Nœud', 60, 'forehead'),
  Accessory('bowtie', 'Nœud papillon', 80, 'neck'),
  Accessory('glasses', 'Lunettes rondes', 100, 'eyes'),
  Accessory('cap', 'Casquette', 125, 'head'),
  Accessory('beanie', 'Bonnet', 200, 'head'),
  Accessory('sunglasses', 'Lunettes de soleil', 240, 'eyes'),
  Accessory('flower', 'Fleur', 280, 'forehead'),
  Accessory('bandana', 'Foulard', 340, 'neck'),
  Accessory('ladybug', 'Coccinelle', 450, 'forehead'),
  Accessory('scarf', 'Écharpe', 500, 'neck'),
  Accessory('heart-glasses', 'Lunettes cœur', 570, 'eyes'),
  Accessory('crown', 'Couronne', 650, 'head'),
  Accessory('hero-mask', 'Masque de héros', 725, 'eyes'),
  Accessory('star', 'Étoile', 900, 'forehead'),
  Accessory('medal', 'Médaille', 1050, 'neck'),
  Accessory('wizard-hat', 'Chapeau magique', 1200, 'head'),
];

const foods = [
  Labelled('fish', 'Poisson'),
  Labelled('berry', 'Baie'),
  Labelled('pepper', 'Piment doux'),
];

const species = [
  Species(
    id: 'feline',
    label: 'Félin',
    eggLabel: 'Œuf tigré',
    reveal: "C'est un félin !",
    food: 'fish',
  ),
  Species(
    id: 'dragon',
    label: 'Dragon',
    eggLabel: 'Œuf à écailles',
    reveal: "C'est un dragon !",
    food: 'pepper',
  ),
  Species(
    id: 'fawn',
    label: 'Faon',
    eggLabel: 'Œuf tacheté',
    reveal: "C'est un faon !",
    food: 'berry',
  ),
];

const palettes = [
  Palette('mint', 'Menthe', '#5dcaa5', '#0f6e56', '#e1f5ee'),
  Palette('lavender', 'Lavande', '#afa9ec', '#534ab7', '#eeedfe'),
  Palette('coral', 'Corail', '#f0997b', '#993c1d', '#faece7'),
  Palette('sky', 'Ciel', '#85b7eb', '#185fa5', '#e6f1fb'),
  Palette('sun', 'Soleil', '#fac775', '#854f0b', '#faeeda'),
  Palette('pink', 'Rose', '#ed93b1', '#993556', '#fbeaf0'),
];

const maxPointsPerGift = 50;
const defaultPointsPerGift = 10;

const pastCategories = [
  Labelled('tidy-room', 'Ranger sa chambre'),
  Labelled('first-time-listening', 'Écouter du premier coup'),
  Labelled('heart', 'Coup de cœur'),
];

const undoWindowMinutes = 5;
const missionDurationsMinutes = [30, 60, 1440, 4320, 10080];
const maxRunningMissions = 3;
const mealFullMinutes = 120;
const poopDelayMinutes = 180;
const carePoints = 1;
const maxVisiblePoops = 3;

const routineIcons = [
  Labelled('moon', 'Lune'),
  Labelled('sun', 'Soleil'),
  Labelled('toothbrush', 'Brosse à dents'),
  Labelled('bath', 'Bain'),
  Labelled('pajamas', 'Pyjama'),
  Labelled('book', 'Livre'),
  Labelled('bag', 'Cartable'),
  Labelled('plate', 'Repas'),
  Labelled('toys', 'Ranger'),
  Labelled('heart', 'Câlin'),
  Labelled('star', 'Étoile'),
  Labelled('sport', 'Sport'),
];

const maxRoutines = 3;
const maxRoutineTasks = 8;
const defaultRoutineStartMinutes = 1140;
const defaultRoutineEndMinutes = 1260;
