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

/** Nine different-enough letters each, for the word wheel. */
export const WHEEL_WORDS = split(`
  adventure alligator apartment artichoke astronaut beautiful blueberry breakfast butterfly cathedral
  celebrate chocolate classroom crocodile dangerous different discovery education equipment fireplace
  fisherman furniture gardening happiness hurricane important invisible knowledge landscape lightning
  marmalade microwave nectarine nightmare orchestra pineapple porcupine raspberry satellite saxophone
  scientist sculpture secretary signature spaghetti staircase sunflower submarine telephone telescope
  vegetable volunteer warehouse waterfall wonderful xylophone yesterday
`);

/**
 * Short everyday words for ladders, by length. Players may use any word in the dictionary; these are only the ones
 * we choose from.
 */
export const LADDER_WORDS: Readonly<Record<3 | 4, readonly string[]>> = {
  3: split(`
    bad bag bat bed beg bet big bin bit bow box boy bud bug bun bus but buy can cap car cat cow cry cub cup
    cut dad day den dig dim din dip dog dot dry dug ear eat egg end fan far fat fed few fig fin fit fix fly
    fog for fox fun fur gap gas get got gum gun hat hay hen her hid him hip hit hop hot how hug hut ink jam
    jar jaw jet job jog joy jug key kid kit lap law lay leg let lid lie lip log lot low mad man map mat may
    men met mix mop mud mug net new nod not now nut oak oar oil old one our out own pan paw pay pea pen pet
    pie pig pin pit pop pot put rag ran rap rat raw ray red rib rid rim rip rob rod rot row rub rug run sad
    sat saw say sea see set sew sip sit six sky son sow spy sum sun tab tag tan tap tar tea ten tie tin tip
    toe ton top toy try tub tug two van vet war was wax way web wet who why wig win won yes yet zip
  `),
  4: split(`
    back bake bald ball band bank bare bark barn base bath bead beak beam bean bear beat bell belt bend best
    bike bill bind bird bite blow blue boat body boil bold bolt bond bone book boot bore born boss both bowl
    brow bulb bull bump burn bush cage cake calf call calm came camp cane cape card care cart case cash cast
    cave cell chin chip chop city clap claw clay clip club coal coat code coil coin cold come cook cool cope
    copy cord core cork corn cost crab crew crop crow cube curb cure curl dare dark dart data date dawn dead
    deal dear deck deep deer desk dial dice dine dirt dish dive dock done door dose down drag draw drip drop
    drum duck dull dust duty each earn ease east easy edge face fact fade fair fall fame farm fast fear feed
    feel fell felt file fill film find fine fire firm fish five flag flat flip flow foal foam fold folk food
    fool foot ford fork form fort four free frog fuel full gain game gate gave gear gift girl give glad glow
    glue goal goat gold golf gone good gown grab gray grew grid grin grip grow gull hair half hall hand hang
    hard harm hate have hawk head heal heap hear heat heel held help herd here hero hide high hill hint hire
    hold hole home hood hook hope horn hose host hour hunt hurt idea iron item jail joke jump keen keep kick
    kind king kiss kite knee knit knot know lace lack lady laid lake lamb lamp land lane last late lawn lead
    leaf lean leap left lend lens less life lift like limb lime line link lion list live load loaf loan lock
    long look loop lord lose lost loud love luck lump lung mail main make male mall many mark mask mast mate
    meal mean meat meet melt mend menu mile milk mill mind mine mint miss mist mole mood moon more most move
    much nail name near neat neck need nest news next nice nine none noon nose note open oven over pace pack
    page paid pain pair pale palm park part pass past path peak pear peel pick pile pill pine pink pipe plan
    play plot plow plum plus poem poet pole pond pony pool poor port pose post pour pull pump pure push race
    rack raft rage rail rain rake ramp rare rate read real rear rely rent rest rice rich ride ring ripe rise
    risk road roar robe rock role roll roof room root rope rose rude ruin rule rush sack safe sage said sail
    sale salt same sand save seal seat seed seek seem seen self sell send sent shed ship shoe shop shot show
    shut side sign silk sing sink site size skin slam slid slip slow snap snow soap sock soft soil sold sole
    some song soon sore sort soul soup sour spin spot star stay stem step stir stop such suit sunk sure swan
    swim tail take tale talk tall tame tank tape task team tear tell tend tent test text than that then they
    thin this tide tidy tile till time tiny tire told toll tone took tool torn toss tour town trap tray tree
    trim trip true tube tune turn twin type ugly unit upon vase vast verb very vest view vine vote wage wait
    wake walk wall want ward warm warn wash wave weak wear week well went were west what when whip wide wife
    wild will wind wine wing wink wipe wire wise wish with wolf wood wool word wore work worm worn wrap yard
    yarn year yell zero zone
  `),
};
