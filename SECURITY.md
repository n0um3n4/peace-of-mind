# Security

Peace of Mind has no server, no accounts and no cookies. It does not know who you are, and it sends nothing anywhere.
Your games are stored by your own browser. What could go wrong is therefore limited to a few places:

- **The address.** Links contain a kind of puzzle, a level and a code. Anybody can write anything into a link, so
  everything in it is checked before it is used (`src/page/address.ts`).
- **The storage.** All pages under the same address share it. On `github.io`, that includes every other project of the
  same person. So stored data is read with the same distrust as a link (`src/game/memory.ts`).
- **The packages used for development.** None of them ends up in the page. They are pinned to exact versions, may not run
  scripts while they are installed, and are checked for known problems every week.

As a second line of defense, the page tells the browser to load scripts, styles and images from nowhere but its own
address, and to refuse every other connection (`tools/content-policy-plugin.ts`). That binds the page, but not the
workers behind it. For those, the compiler and the linter rule out connections to other places.

## Reporting a problem

Please do not open a public issue. Go to the tab **Security** of this repository and choose **Report a vulnerability**.
Only the maintainers can see such a report. A link that shows the problem is the most helpful thing it can contain.

The newest version is the only one that gets corrections.
