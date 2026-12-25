# Changelog

Links to puzzles are meant to last. Whenever a change makes them lead to a different puzzle, it says so here, under
“Links”.

## Unreleased

The project has a face: a puzzle piece in the shape of a P, whose eye closes once everything has fallen into place.
[docs/brand.md](docs/brand.md) tells the whole story.

- A logo, new icons, a new front page, a sign for every family of puzzles, and new colors throughout.
- What you write is blue now. Before, it was hard to tell from the red of a mistake if you have trouble with red and
  green.
- The front page shows which of today’s three you have solved.
- Shaded squares can be seen with the high contrast colors of the system. Before, they looked like clear ones.
- `make` lists everything that can be done with the project, and `make dev` is all it takes to start.

### Links

Nothing changed. Every link and every saved game leads to the same puzzle as before.

## 2.0.0

The first public version. Version 1 was written in plain JavaScript and never published.

- Everything is TypeScript now, built around two ideas: typestate and an orthogonal instruction set. See
  [docs/architecture.md](docs/architecture.md).
- The page needs no server of its own any more. It is a folder of files, works offline after the first visit, and can be
  installed like an app.
- Math crosswords and codewords could now and then have a second solution. Both are fixed.
- Room numbers in Heyawake stay readable when their square gets shaded, and all colors have enough contrast.

### Links

Everything that differs from version 1:

- Some codes for math crosswords and codewords give another puzzle, because of the fix.
