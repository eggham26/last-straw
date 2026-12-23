# Last Straw

A daily guessing game. Static files only: no build step, no dependencies.

## Run it

    python3 -m http.server 8080

Then open http://localhost:8080. Opening `index.html` directly won't work, because
browsers block pages from loading JSON and modules off the disk.

To play on a phone, join the same Wi-Fi and open `http://<your computer's IP>:8080`.

To replay today's puzzle while testing, run `localStorage.clear()` in the browser console and refresh.

## Test it

    npm test

Needs Node 20 or newer. There is nothing to install.

## Files

| File | Job |
| --- | --- |
| `objects.json` | Name, emoji and weight (whole pounds, 1-499) |
| `js/puzzle.js` | Date to puzzle number to three stages |
| `js/themes.js` | The nine worlds: colours, scenery, weather and who pulls the cart |
| `js/game.js` | Rules. One stage is its objects and limits plus a move string like `LLSX` |
| `js/challenge.js` | Share text and challenge links |
| `js/storage.js` | Saved attempts and settings |
| `js/stats.js` | Days played, bridges crossed, streak and best day |
| `js/bridge.js`, `js/sound.js` | Scene and sound |
| `js/pixels.js` | Colour palette, and turning each emoji into a pixel sprite |
| `tools/make-font.py` | Rebuilds the pixel font, `fonts/laststraw.ttf`, from its letter grids |
| `js/main.js` | Connects everything |

Sprites are made from the device's own emoji, so they differ a little between iPhone, Android and Windows.

## How a day works

Each puzzle number makes three stages, and everyone gets the same ones. Each stage has its own
theme, ten objects, a limit and a minimum. The limit changes every day.

You see an object's name but not its weight. Load it and the meter climbs to show what it weighed;
skip it and you find out what you passed up. Cross unlocks at the minimum. Going over the limit
breaks the bridge, hitting it exactly crosses by itself, and running out of objects below the
minimum loses. A day's score is the total carried over the bridges that were crossed.

## Difficulty

`STAGES` in `js/puzzle.js` sets the object mix, how generous the limit is (`hold`) and how close
to it you must get (`need`). Raise `need` to make the game harder.

Every stage is also checked for fairness (`isFair`). No object wins by itself, skipping any one
object still leaves a way to win, and loading everything that fits always gets you across. The
day's objects are dealt out again until all three stages pass.

## Adding a theme

Themes are plain data in `js/themes.js`. Add them in threes, so each day still gets three that
weren't used the day before.

## Before you launch

- Set `FIRST_DAY` in `js/puzzle.js` to the date that should be puzzle #1.
- After launch, treat `objects.json`, `STAGES` and the theme list as frozen. Editing them reshuffles past and future
  puzzles, so old challenge links and that day's saved games would change.

## Adding a leaderboard or duel

Send the puzzle number and the three move strings, not the score. A server can run `replay()` from
`js/game.js` to work out the real score. Weights, today's answers and link scores can all
be found by someone who digs through the files, which a site without a server can't prevent.
