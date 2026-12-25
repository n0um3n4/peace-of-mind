# Peace of Mind

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

Logic puzzles that are made in your browser the moment you open them, and checked before you see them.

- **Nothing to sign in to, nothing sent.** There is no server behind the page, and it never connects to any other place.
  Your progress stays in your browser.
- **Works offline** after the first visit, and can be installed like an app.
- **Every puzzle is a link.** Send it to a friend, and both of you get exactly the same one.

This is work in progress. The kinds of puzzle arrive one at a time.

## Start

You need [Node](https://nodejs.org) 22.18 or later.

```
npm ci          # once, installs the tools
npm run dev     # then open the address it prints
```

`npm run build` writes the finished page to `dist/`. That is nothing but files, so any web host can serve them, in any
folder. To see the result on your own computer, use `npm run preview`. Opening `dist/index.html` with a double click
does not work, because browsers do not load JavaScript modules straight from a disk.

It runs in Chrome and Edge from version 123, Firefox from 121 and Safari from 17.5, all of them from 2024 or earlier.

### Put your own copy online, for free

GitHub Pages serves such files at no cost, and the workflow is already here:

1. Push the project to a public repository on GitHub.
2. Open **Settings → Pages** and choose **GitHub Actions** as the source.
3. Open the **Actions** tab and run the workflow again.

From then on, every push to the default branch is tested, and goes online if all is well.

## License

[The Unlicense](LICENSE): this project is in the public domain. Use it, change it, sell it. You do not have to ask, or to
name anybody.

One part is not ours to give away. The dictionary in `src/data/word-list.ts` comes from
[SCOWL](http://wordlist.aspell.net/) by Kevin Atkinson and others. You can use, change and sell it as well, but
[its own license](public/dictionary-license.txt) has to stay with it.

The idea comes from [puzzletype.com](https://www.puzzletype.com). The code, the wording and the drawings here are this
project's own, and the two have nothing else to do with each other.
