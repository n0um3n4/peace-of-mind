# Changelog

Links to puzzles are meant to last. Whenever a change makes them lead to a different puzzle, it says so here, under
“Links”.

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
