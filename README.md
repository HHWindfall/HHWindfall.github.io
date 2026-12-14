# Windfall

A daily guessing game about Holland Hall. Seven prompts, 25 seconds each, and rarer answers climb higher up a skyscraper. Height unlocks costumes. Student-made and unofficial.

## Change the questions

The prompts players see are listed in `src/questions.js`, which a script writes. The answers are edited in a private file that is not in this repository (see the last section).

The rarity numbers are estimates. Replace them when real answers from students are available.

## Run it on this computer

```bash
npm start
```

Then open http://localhost:4173. It has to be served this way; opening `index.html` directly will not work.

## Put it online

It is a folder of plain files with no server. Upload `index.html`, `styles.css` and `src/` to any static host.

## How it is built

- `src/matcher.js`: decides which board answer a typed answer means.
- `src/round.js`: ranks, metres climbed, and the state of one round.
- `src/climb.js`: the landmark milestones.
- `src/wardrobe.js`: costumes, their prices, and the player's saved profile. Change prices here.
- `src/tower.js`: the tower picture, ruler and climber.
- `src/collect.js`: remembers whether today's end-of-round survey was filled in on this device.
- `src/play.js`: asks the game's server whether a typed answer matches and how rare it is, sends the survey, and asks the server to put a signed-in player's day on the rankings.
- `src/account.js`: rankings accounts (username and password, no email) and reading the daily board.
- `assets/`: the tower and costume art.
- `src/daily.js`: picks the day's round from the date.
- `src/app.js`: the screens and the clock.
- `docs/design.md` and `docs/tower-design.md`: what the game is and why.

## Where the answers are

The answers and their rarity values are not in this repository. They are kept on the game's
server (Supabase Edge Functions), which judges every guess, records signed-in players' answers
and works out each day's height for the rankings. The browser is only told whether one typed
answer matched. The server also limits how fast accounts and answers can be created and refuses
usernames on a blocked list.
