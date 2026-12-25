// Categories for the grouping puzzle. Two rules keep every board fair, and the tests check both:
//   - no word appears in two categories
//   - for "words after RAIN" style categories, no other word in this file would also complete RAIN____
//
// One thing a program cannot check: a word that fits a second category in its meaning. A single one is a
// fair trap, because the groups have exactly four words. It is only unfair when two words could trade
// places: BOOK____ and ____HOUSE could not hold "store" and "club", since storehouse and book club exist.
import type { Level } from '../core/level.ts';

export interface Category {
  readonly level: Level;
  readonly name: string;
  readonly words: readonly string[];
  /** What goes before and after each word to complete it: ['rain', ''] or ['', 'ball']. */
  readonly joins?: readonly [before: string, after: string];
}
const category = (level: Level, name: string, words: string, joins?: Category['joins']): Category => ({
  level,
  name,
  words: words.split(', '),
  ...(joins && { joins }),
});

export const CATEGORIES: readonly Category[] = [
  category('easy', 'Fruit', 'apple, banana, cherry, mango, pear, grape'),
  category('easy', 'Farm animals', 'cow, pig, sheep, goat, hen, donkey'),
  category('easy', 'Planets', 'Mercury, Venus, Earth, Mars, Saturn, Neptune'),
  category('easy', 'Musical instruments', 'piano, violin, flute, drum, trumpet, harp'),
  category('easy', 'Days of the week', 'Monday, Tuesday, Thursday, Friday, Saturday, Sunday'),
  category('easy', 'Kitchen tools', 'whisk, ladle, spatula, grater, peeler, colander'),
  category('easy', 'Shapes', 'circle, square, triangle, hexagon, oval, pentagon'),
  category('easy', 'Weather', 'rain, frost, fog, hail, sleet, thunder'),
  category('easy', 'Furniture', 'sofa, chair, table, wardrobe, bookcase, stool'),
  category('easy', 'Vehicles', 'car, bus, tram, truck, van, scooter'),
  category('easy', 'Colors', 'red, brown, green, yellow, purple, gray'),
  category('easy', 'Parts of the body', 'elbow, ankle, shoulder, thumb, chin, hip'),
  category('easy', 'Sports', 'lacrosse, rugby, hockey, golf, badminton, volleyball'),
  category('easy', 'Drinks', 'coffee, lemonade, milk, cola, cocoa, juice'),
  category('easy', 'Vegetables', 'carrot, onion, potato, leek, spinach, cabbage'),
  category('easy', 'Clothes', 'shirt, trousers, jacket, scarf, gloves, skirt'),
  category('easy', 'Trees', 'oak, birch, maple, willow, elm, beech'),
  category('easy', 'Sea creatures', 'shark, octopus, lobster, whale, seahorse, squid'),
  category('easy', 'Flowers', 'rose, tulip, daisy, lily, orchid, daffodil'),
  category('medium', 'Currencies', 'dollar, euro, yen, peso, rupee, franc'),
  category('medium', 'Metals', 'iron, copper, zinc, tin, nickel, aluminum'),
  category('medium', 'Dances', 'waltz, tango, foxtrot, rumba, polka, flamenco'),
  category('medium', 'Dog breeds', 'poodle, beagle, collie, terrier, bulldog, dachshund'),
  category('medium', 'Units of length', 'inch, yard, mile, meter, furlong, kilometer'),
  category('medium', 'Gemstones', 'ruby, emerald, sapphire, opal, topaz, garnet'),
  category('medium', 'Chess pieces', 'king, queen, rook, bishop, pawn'),
  category('medium', 'Card games', 'poker, rummy, snap, whist, solitaire, blackjack'),
  category('medium', 'Languages', 'French, Spanish, Arabic, Hindi, Greek, Swahili'),
  category('medium', 'Rivers', 'Nile, Amazon, Thames, Danube, Ganges, Volga'),
  category('medium', 'Greek letters', 'alpha, beta, gamma, delta, omega, sigma'),
  category('medium', 'Pasta', 'penne, lasagna, spaghetti, ravioli, macaroni, fusilli'),
  category('medium', 'Cheeses', 'cheddar, brie, feta, gouda, parmesan, mozzarella'),
  category('medium', 'Nuts', 'almond, cashew, walnut, pecan, pistachio, hazelnut'),
  category('medium', 'Herbs', 'basil, thyme, parsley, oregano, sage, rosemary'),
  category('medium', 'Fabrics', 'cotton, silk, wool, denim, linen, velvet'),
  category('medium', 'Parts of a book', 'chapter, index, preface, glossary, cover, title'),
  category('medium', 'Parts of a castle', 'moat, drawbridge, dungeon, turret, battlement, keep'),
  category('medium', 'In a courtroom', 'judge, jury, witness, lawyer, verdict, bailiff'),
  category('medium', 'Hats', 'beret, fedora, bowler, sombrero, trilby, turban'),
  category('medium', 'Boats', 'canoe, ferry, yacht, raft, dinghy, gondola'),
  category('hard', 'Goes before BALL', 'basket, base, meat, pin, gum, paint', ['', 'ball']),
  category('hard', 'Goes before LIGHT', 'moon, search, flash, day, candle, lime', ['', 'light']),
  category('hard', 'Goes before FISH', 'sword, jelly, flat, monk, clown, blow', ['', 'fish']),
  category('hard', 'Goes before HOUSE', 'ware, farm, tree, court, play, road', ['', 'house']),
  category('hard', 'Goes after RAIN', 'bow, drop, forest, water, swept', ['rain', '']),
  category('hard', 'Goes after SUN', 'glasses, set, rise, shine, burn, dial', ['sun', '']),
  category('hard', 'Goes after BOOK', 'case, shelf, worm, shop, seller, mark', ['book', '']),
  category('hard', 'Things with teeth', 'comb, saw, zipper, gear, rake'),
  category(
    'hard',
    'Things with needles',
    'cactus, syringe, compass, haystack, record player, sewing machine',
  ),
  category('hard', 'Starts with a silent letter', 'gnome, knife, wrinkle, psalm, hour, wreck'),
  category('hard', 'Same backwards', 'level, kayak, radar, civic, noon, rotor'),
  category('hard', 'Hides a number', 'canine, weight, stone, network, often, freight'),
  category('hard', 'Bones', 'femur, tibia, fibula, radius, sternum, scapula'),
  category('hard', 'Clouds', 'cirrus, cumulus, stratus, nimbus'),
  category('hard', 'Shakespeare plays', 'Hamlet, Macbeth, Othello, Cymbeline, Coriolanus, The Tempest'),
];
