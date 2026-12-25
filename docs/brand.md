# How Peace of Mind looks and sounds

This page is for everyone who adds something that people will see or read: a button, a picture, a sentence, a link from
another site. It says what the look is and, above all, why. A reason still helps in the cases that no rule has thought
of.

- [The idea](#the-idea)
- [The logo](#the-logo)
- [One yellow thing](#one-yellow-thing)
- [Colors](#colors)
- [Letters](#letters)
- [Movement](#movement)
- [Words](#words)
- [Changing something](#changing-something)

## The idea

You know the moment when the last piece goes in. Until then something is open, and it nags a little. Then everything is
where it belongs, and you can let go of it. That is peace of mind, and a good puzzle is a small and reliable way to get
there.

_Reliable_ is the important word. A solver has been through every puzzle here, so there is a way, and it takes no
guessing. And the page itself keeps quiet: no account, no ads, no clock, nobody looking over your shoulder. In four
words:

> **Everything falls into place.**

## The logo

![Five squares, the same squares joined to a P, the P with an open eye, and the yellow P with a closed eye](brand/steps.svg)

1. **Five squares.** Most puzzles are made of squares.
2. **Joined, they are a P.** Five squares can be joined in twelve ways. The shapes are called _pentominoes_, and puzzlers
   name each of them after a letter. This one is the P: P as in _peace_, and a _piece_, which sounds the same.
3. **It also looks like a head**, so it has an eye. While there is something to solve, the eye is open.
4. **Once everything is in place, the eye closes**, and the piece lights up. This is the logo.

The page uses both faces. A puzzle for today looks at you until you have solved it. A picture says nothing to a screen
reader, though, so there is always a text beside it that says the same.

| Where                                | What to take                                      |
| ------------------------------------ | ------------------------------------------------- |
| on the green of the table            | [logo.svg](../public/logo.svg)                    |
| on anything light                    | [logo-on-light.svg](brand/logo-on-light.svg)      |
| on anything dark                     | [logo-on-dark.svg](brand/logo-on-dark.svg)        |
| where there is no room for the name  | [icon.svg](../public/icon.svg), from 16 pixels up |
| where a link is shown with a picture | [social.png](../public/social.png), 1280 by 640   |

- **The yellow piece never leaves the green table.** On white, yellow is almost invisible. So everywhere else it brings a
  green tile of its own.
- **Leave some room around it**, at least as much as one of its five squares.
- **Leave it as it is**: not turned or mirrored, in no other color, and without a mouth. It is calm because it does so
  little.

May you use it? Yes, the logo is in the public domain, like the code. But if you turn this into a game of your own, a name
and a face of its own will do more for it. And nobody has looked through the trademark registers for this name, so do
that before you build a business on it.

## One yellow thing

In every picture, exactly one part is yellow, and that is the part you are looking for. It is the last line of the loop,
the missing stroke of the letter A, the tile that still has to move. The same goes for the page: a hint is yellow, and so
is the “?” in a row of figures. If two things were yellow, neither of them would tell you where to look.

The picture on the front page follows the rule as well, and it is a real puzzle: all twelve pentominoes, on a board of 10
by 6 squares. There are 2339 ways to fit them in. `test/brand.test.ts` makes sure that ours is one of them.

## Colors

Think of a card table in the evening, with a lamp above it. Every color has one job:

| Color      | Light     | Dark      | Its job                                             |
| ---------- | --------- | --------- | --------------------------------------------------- |
| `--table`  | `#0f4a3b` | `#0f4a3b` | the place where everything happens                  |
| `--lamp`   | `#ffc83d` | `#ffc83d` | the one thing that matters right now                |
| `--amber`  | `#855000` | `#ffc94a` | the same light, but dark enough to be read on paper |
| `--accent` | `#0f5a45` | `#7be0bb` | what you can press, and what is chosen              |
| `--ink`    | `#16251f` | `#e7eee8` | what is printed                                     |
| `--pen`    | `#1d5fa3` | `#93c4ff` | what you have written                               |
| `--bad`    | `#b42318` | `#ffa097` | a mistake                                           |
| `--paper`  | `#f3f6f1` | `#0f1613` | what everything lies on                             |

**Why is the pen blue, when so much else is green?** Because mistakes are red. About one man in twelve has trouble telling
red from green, and on a board full of numbers that is the one difference that counts. Blue and red look different to
them as well.

The full list is `src/page/styles/colors.css`. Every ink can be read on every surface, in light and in dark, so you can
combine them freely. `test/colors.test.ts` checks this. It also looks at the pen through the eyes of somebody who cannot
see red, or green, at all.

Some people have told their system to show every page in a few strong colors of their choice. They get those, with two
exceptions. The header stays green, because the name on it would vanish. And boards keep their colors, because these are
part of the puzzle: a shaded square has to look different from a clear one.

## Letters

The page brings no fonts. It uses the one that your computer already has. That way nothing has to be loaded, and the text
looks the way you are used to reading.

The price is that it looks a little different everywhere, and a name should not. So the name is drawn, not written: with
one round pen, whose ends are as soft as the corners of the piece. When you need it, take one of the files above, and do
not type it next to the piece in some font. In a sentence it is simply Peace of Mind.

## Movement

Things move only when that says something:

- When a puzzle is solved, the piece falls into place.
- When building a puzzle takes longer than a moment, the piece looks around.
- Tiles and water move from where they were to where they go, so that you can follow them.

Whoever has asked their system for less movement gets none of it.

## Words

Write the way you would explain a rule to a friend at the table: short, exact and without fuss.

| Rather not                             | Rather                                               |
| -------------------------------------- | ---------------------------------------------------- |
| Wrong! Try again.                      | 3 places not right yet, marked in red.               |
| Awesome!!! You are a genius!           | Solved! It took 17 moves; the fewest possible is 15. |
| Oops, something went wrong.            | This puzzle could not be made: … Try “New puzzle”.   |
| Our advanced engine ensures fair play. | A solver checks every puzzle before you see it.      |

And some things are missing on purpose: a clock, a score, and a count of days in a row that you could lose. They make
people play more, but they give nobody any peace of mind.

## Changing something

| What                                       | Where                        |
| ------------------------------------------ | ---------------------------- |
| a color                                    | `src/page/styles/colors.css` |
| the piece                                  | `src/drawing/logo.ts`        |
| the sign of a family                       | `src/page/emblems.ts`        |
| the name                                   | `tools/brand/name.ts`        |
| the picture on the front page              | `tools/brand/board.ts`       |
| the files above, and how they are laid out | `tools/brand/pictures.ts`    |

Then run `node tools/make-brand.ts`, which draws all files again, and `npm test`, which notices if one was forgotten.
