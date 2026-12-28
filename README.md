# Chess Drills

A small web app for training chess openings and typical middlegame plans. It runs offline in the browser and can be installed on a phone.

You write the lines as PGN files. The app turns them into drills:

- **Drills:** play your side of an opening. After a wrong move you try again, and a hint explains the idea without giving the move away.
- **Walkthroughs:** see a whole line from the first move, with an explanation for each move. Longer lines are divided into phases.
- **Find the plan:** choose the right plan for a position, see why the others fail, then play the key moves.
- **Sprint:** random positions against the clock. It ends after three minutes or three mistakes, and then you review the mistakes.

The repository contains only a short example (Italian Game), no repertoire.

## Start
You need [Node.js](https://nodejs.org/).

```
npm install
npm start
```

On a Mac you can double-click `start.command` instead. The app opens at http://localhost:4173.

Progress is kept in the browser, for this address only. Use "Save progress" for a backup or to move to another device.

## Install on an iPhone
The web version is the same app without drills. It is installed once from a web page and then works offline.

1. In Safari open https://rknuus.github.io/chess-drills/, tap Share, then "Add to Home Screen".
2. On the computer, choose "Save drills for the iPhone" in the app. Send the file `chess-drills-content.json` to the iPhone, for example with AirDrop, and save it in Files.
3. Open the app from the home screen and tap "Load a drill file".

For new or changed drills repeat steps 2 and 3. The new file replaces the old one, and progress is kept.
iOS manages the storage and may delete it in rare cases, so save your progress now and then.

## Rules
- The percentage of a drill counts the moves you find at the first try and without a hint, in one run. After a mistake you try again and go on, but 100% then needs a new run.
- "Start again" begins a new run at any time. If you leave a drill, the run continues next time.
- The list shows your best run, so starting again never costs you anything. A sprint does not change it.
- Moves that are fine but not trained are not counted as mistakes.

## Write your own drills
Put your files in a folder `content/` with the same structure as `example/`. The example is then no longer used. Restart the app after changes.
Git ignores `content/`, so your drills stay private.

### Openings: `content/openings/<name>.pgn`
Every game is one line. Variations work too.

| Header | Meaning |
|---|---|
| `Event` | Name of the opening |
| `Side` | `white` or `black`: the side you train |
| `Drill` | Name of the drill. Games with the same name are merged |
| `TrainFrom` | First move number you have to find yourself |

In comments, `Hint:` is shown on request and `Note:` after the move.
Mark your own moves with `!?` if they are playable but not trained, and with `?`, `??` or `?!` if they are mistakes.

### Plans: `content/openings/plans/<name>.pgn`
The file has the same name as the opening. Every game is one position, with all moves from the start.

| Header | Meaning |
|---|---|
| `Plan` | Title, shown after the solution |
| `PlanFrom` | Move number at which the question is asked. The moves from there on are the key moves |
| `Right` | The right plan |
| `Wrong1` to `Wrong3` | `plan \| why it fails here` |
| `Why` | The explanation at the end |
| `Arrows` | Squares for the arrows, for example `h2h3 d2h6` |
| `Source` | Where the position comes from |

### Walkthroughs: `content/openings/phases/<name>.pgn`
Every game is one phase, with all moves from the start. The phases of a walkthrough form one game: each one continues where the last one ended. The comments on your own moves are shown.

| Header | Meaning |
|---|---|
| `Walk` | Name of the walkthrough. Phases with the same name belong together |
| `Phase` | Title |
| `PhaseFrom` | Move number of your first explained move |
| `Goal` | What the phase is for, shown first |
| `Done` | How to see that the phase is finished (optional) |
| `Arrows` | Squares for the arrows in the last position |

## Development
| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Tests of the code and of your drills: legal moves, and hints that do not give the move away |
| `npm run check` | Type check |
| `npm run build:web` | Web version without drills, in `dist-web/` |

Built with [Svelte](https://svelte.dev/), [chessground](https://github.com/lichess-org/chessground) and [chessops](https://github.com/niklasf/chessops).

## License
Copyright (C) 2026 rknuus

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It comes without any warranty. See [LICENSE](LICENSE).

chessground and chessops are also licensed under GPL-3.0-or-later. The chess pieces were drawn by Colin M.L. Burnett. The web version contains a list of all licences in `licenses.md`.
