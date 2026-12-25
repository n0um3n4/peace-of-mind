// Hand-picked words for the word puzzles. Every word a player has to find comes from here; the big dictionary is
// only used to check that a puzzle is fair.

/** Splits a text at every space and line break. */
const split = (text: string): readonly string[] => text.trim().split(/\s+/);

export interface Theme {
  readonly name: string;
  readonly words: readonly string[];
}
const theme = (name: string, words: string): Theme => ({ name, words: split(words) });

/** For word search, word maze, word scramble and codeword. */
export const THEMES: readonly Theme[] = [
  theme(
    'Animals',
    `
      badger beaver camel cheetah donkey elephant ferret giraffe hamster hedgehog kangaroo leopard monkey
      otter panther rabbit squirrel tiger walrus weasel zebra
    `,
  ),
  theme(
    'Birds',
    `
      eagle falcon finch heron kestrel magpie ostrich parrot peacock pelican penguin pheasant pigeon puffin
      raven robin sparrow starling swallow vulture
    `,
  ),
  theme(
    'Fruit',
    `
      apple apricot banana blueberry cherry coconut cranberry grape lemon mango melon nectarine orange
      papaya peach pineapple plum raspberry tangerine
    `,
  ),
  theme(
    'Vegetables',
    `
      artichoke asparagus broccoli cabbage carrot celery cucumber garlic leek lentil lettuce onion parsnip
      pepper potato pumpkin radish spinach turnip zucchini
    `,
  ),
  theme(
    'Weather',
    `
      blizzard breeze cloud drizzle forecast frost hailstorm humid hurricane lightning monsoon rainbow
      shower sleet sunshine thunder tornado windy
    `,
  ),
  theme(
    'Space',
    `
      asteroid astronaut comet cosmos crater eclipse galaxy gravity lunar meteor nebula orbit planet rocket
      satellite shuttle solar telescope universe
    `,
  ),
  theme(
    'Music',
    `
      accordion banjo cello chorus clarinet concert drums flute guitar harmony melody opera orchestra piano
      rhythm saxophone singer tempo trumpet violin
    `,
  ),
  theme(
    'Sport',
    `
      archery athlete baseball boxing cricket cycling fencing football gymnast hockey karate marathon rowing
      rugby sailing skating swimming tennis wrestling
    `,
  ),
  theme(
    'Kitchen',
    `
      blender bowl colander cupboard freezer grater kettle ladle microwave oven peeler saucepan spatula
      spoon stove teapot toaster whisk
    `,
  ),
  theme(
    'Seaside',
    `
      anchor beach coral harbor island jellyfish lagoon lobster mermaid octopus oyster pebble reef seagull
      seaweed shark submarine tide
    `,
  ),
  theme(
    'Clothes',
    `
      blouse boots cardigan dress gloves hoodie jacket jeans mittens pajamas raincoat sandals scarf shirt
      shorts skirt slippers socks sweater trousers uniform
    `,
  ),
  theme(
    'Jobs',
    `
      architect baker barber builder butcher carpenter dentist doctor engineer farmer florist lawyer
      librarian mechanic nurse pilot plumber scientist teacher waiter
    `,
  ),
  theme(
    'Travel',
    `
      adventure airport camera compass cruise customs ferry flight holiday hotel journey luggage museum
      passport souvenir station suitcase ticket tourist voyage
    `,
  ),
  theme(
    'Garden',
    `
      acorn bamboo blossom branch cactus clover daisy fern forest lavender meadow moss orchid petal pollen
      seedling sunflower thistle tulip willow
    `,
  ),
  theme(
    'Home',
    `
      attic balcony basement bathroom bedroom carpet ceiling chimney curtain doorbell fireplace garage
      hallway ladder mirror pillow shelf staircase window
    `,
  ),
  theme(
    'School',
    `
      alphabet chalk classroom diploma eraser geography grammar history homework lesson library notebook
      pencil ruler science spelling student
    `,
  ),
  theme(
    'Computers',
    `
      browser button cable cursor download folder internet keyboard laptop monitor mouse network password
      pixel printer program screen server software website
    `,
  ),
  theme(
    'Buildings',
    `
      barn castle cathedral cottage factory hospital mansion palace pyramid stadium temple theater tower
      warehouse windmill
    `,
  ),
];
