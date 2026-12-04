# WORD SHIFT

**Every Letter Counts.** A TV word-ladder game with phone controllers, six modes, and the original Desert Luxe design.

## Online TV version

The new online build uses GitHub Pages and the existing Firebase project used by SA Trivia. It needs internet and an open TV game screen; it needs no separate computer or manually entered server address.

Play online: https://nikeelnaidoo5518.github.io/word-shift/ . GitHub Pages is enabled and the public game was verified with separate TV/phone sessions.

Install the [Android TV preview APK](downloads/word-shift-tv-preview.apk), launch WORD SHIFT, create a room, and scan its QR with phone cameras. Enter nicknames and tap Ready. The QR fills in the room code. Phones may use the same Wi-Fi or another internet connection. Keep the TV open and awake throughout the match.

[TV installation and controls](android-tv/README.md) · [Deployment](DEPLOYMENT.md) · [Review and limits](REVIEW.md)

## Gameplay

Change exactly one letter to make a valid unused word. Every submission passes the turn; invalid words and timeouts also pass it. The shared rules validate turns, dictionary membership, used words, deadlines, and stale requests.

Classic, Head-to-Head, Player vs Computer, Team Battle, and Party Chaos are joined by a solo Daily Challenge. Existing scores, championships, computer levels and team seats are preserved. Party Chaos includes Lightning, Memory and Double Points events.

The TV app is display-only: choose a mode, select Create game, then players scan the QR and join on phones. The TV takes no seat or turns. Each player taps Ready; start on the TV or the first phone (captain). That phone can also advance rounds and end the match. Keep the TV open. Browser-hosted play without `?tv=1` still supports a playing host.

## Run locally without online services

Install Node.js 20+, run `npm start`, and open the printed address. Phones use the printed same-Wi-Fi address or scan the room QR. This alternative still runs the original authoritative Node HTTP/SSE server without npm dependencies. Rooms live in process memory. Local host reassignment and request/connection limits remain available.

## Development and checks

- `npm test`: Node engine, shared game rules, room API, security limits, QR links, and recovery regression tests.
- `npm run setup:online`: install the separate online development dependencies.
- `npm run build:online`: generate `dist/` for GitHub Pages using public Firebase client identifiers.
- `npm run test:firebase`: isolated demo Firebase Auth/database emulators, access-rule checks, separate browser sessions, all six modes, restoration, reconnect, client regression and layout tests. Requires Java 21+ and Chromium/Playwright. No production Firebase records are used.

Optional browser scripts in `scripts/` use separately installed Playwright (`PLAYWRIGHT_MODULE`, `BROWSER_EXECUTABLE`, `BASE_URL`). TV layout checks cover four viewport sizes; they do not replace physical-TV testing.

`game-engine.js` holds the 32,511-word graph and AI; `room-rules.js` shares gameplay between Node and the TV host; `online/transport.js` relays phones through Firebase; `client.js` preserves the existing interface. See `THIRD_PARTY_NOTICES.txt` for dictionary and bundled SDK licenses.

## Current limits

Online rooms use anonymous browser identity and a private host checkpoint, allowing reload recovery in the same browser. These are not persistent user accounts. The TV remains the authority and must stay connected; online host transfer is not implemented. The friendly-game model is not cheat-proof against a modified host client. Firebase free quotas are shared with SA Trivia and do not guarantee unlimited service.

Rooms expire after two hours without human activity. A running host removes expired records; records left by closed hosts need later cleanup. The dictionary is not family-vetted or localized. Store publication, production abuse protection, and broader physical-device/browser QA remain unfinished.

## Menu and music

The top Menu button offers Resume, End game (TV or phone captain), Return to start, How to play, Options and Music. The host returning to start ends the shared match; a guest returning leaves their local view. Ending stops timers and further submissions for everyone. TV Back/Menu → Game menu opens the same controls in the updated APK. The menu does not pause a running turn.

The side counter shows successful shifts this round and your contribution; the phone also shows both counts. Invalid submissions do not count and still pass the turn. Counters reset each round. Created by **Nikeel Naidoo**.

An original, softly synthesized classical-style waltz plays after a user interaction. Music can be muted in Menu or Options, remembers your choice, and pauses in hidden tabs. Phones default to muted to avoid several devices playing together. No third-party recording or audio service is used.

## 0.8 party upgrades

- **Players & captain:** open Menu → Players & captain. The TV/captain can hand control to a connected phone. Pause first to remove a disconnected player. Phones can choose Leave game here, or Return to start in the menu. Leaving releases the seat; an ordinary connection drop preserves it. If fewer than the mode's required players remain, the match ends safely. Team colours do not change during a running match.
- **Pause:** Menu → Pause game freezes the turn and AI for everyone. Resume restores the remaining seconds, even after a TV reload. The room's normal two-hour inactivity expiry still applies.
- **Reconnect:** the connection banner has a Reconnect button. Reloading/reconnecting in the same browser restores the same anonymous player identity, score and seat. A missing TV heartbeat shows a TV-disconnected message. Clearing browser/app data or using another device does not recover that identity.
- **Puzzle packs:** choose Classic sequence, Beginner (3 letters), Intermediate (4), Expert (5), or Mixed before creating a game. There are 12 curated endpoint pairs per difficulty, plus the original sequence. A shuffled deck is saved with the room, avoids repeated pairs within a match, and survives reloads. Every pair has a verified dictionary route; the underlying word list is still not family-vetted.
- **Phone preview:** tap one letter and then a replacement. The input shows the proposed word before SHIFT; it cannot combine several letter changes. Full-word keyboard edits must also differ by exactly one letter. Dictionary and unused-word checks still happen on submission, and each submission still passes the turn.
- **Audio:** original synthesized cues mark valid moves, the target and the final five seconds. Music and effects have separate saved volume settings. Phone audio defaults to muted; sound begins only after interaction. No recordings or external audio calls are used.
- **Summary:** Menu → Match summary shows valid moves, submission accuracy, best streak across your own turns, round wins and timeouts. Stats span the match and retain departed players' results. A new match resets them.
- **TV options:** saved Normal/Larger text and 4–6% screen margins, selectable with the remote. Automated Chromium checks cover 29 scenes, four TV resolutions and three calibration combinations, plus three phone sizes and 3–8-letter controls. Physical TV installation, vendor WebView/overscan, Safari and Firefox testing remain outstanding.

For focused emulator development checks, set `WORDSHIFT_TEST_FILE=online/upgrades-tests.mjs` before `npm run test:firebase`; CI runs the complete list by default. `node scripts/phone-layout.cjs` uses the same optional Playwright/BASE_URL variables as the TV checks.

## 0.9 categories and party features

Choose a mode on TV, then use the Create game options:

- **Category:** Animals, Food, Nature, Sport or Everyday words. Only the start/target words are themed; any valid unused intermediate word may connect them. Every offered pair has a verified dictionary route. The underlying word list remains unreviewed; themed endpoints are not a family-vetted pack.
- **Quick:** three rounds, up to 25 seconds per turn. Normal match lengths remain available.
- **Custom:** enter two different dictionary words of equal length (3–8 letters). Impossible pairs are rejected before a room is created. A custom match contains one puzzle/round in the chosen player/team mode.
- **Team huddle:** optionally give teammates ten discussion seconds before every turn clock starts. Moves/hints wait until it finishes. Pause/reload preserves both the discussion and turn time.
- **Daily Challenge:** one phone player, one UTC-date puzzle identical across rooms. A deterministic 36-day deck changes the puzzle on consecutive days. Difficulty/category votes and custom overrides cannot change it. The TV remains display-only.

**Hints:** each player has three hint points per match, shared across rounds. The active phone can see the exact letter change for one point, with its position selected and replacement highlighted on the alphabet. Reveal word costs two points and prepares a valid unused next word in the draft; the player still presses SHIFT. A saved word hint can be loaded again after reload without spending more points. Suggestions still have a route to the target. Clues stay private to that phone, survive reloads and do not submit a word, pass a turn, add score or extend the clock. A new match resets the budget.

**Round vote:** phones can choose category and difficulty in the lobby or between ordinary rounds. Each phone may replace its single vote; both settings are tallied separately. Ties keep the current setting when tied, otherwise use alphabetical order. Starting/advancing consumes the votes. Daily/custom puzzles stay fixed. Leaving/removal removes a phone's vote.

**Party Chaos:** Lightning uses shorter timers. Memory shows the target for five seconds, then hides it until the round ends; pausing freezes the reveal period too. Double Points doubles move/target points without stacking with the finale multiplier. One-letter, unused-word and alternating-turn rules stay the same.

**After a round:** Compare ladders shows the latest player trail beside the exact shortest dictionary route, with move/time/reset counts. Total moves include earlier reset attempts; the displayed trail begins at the last reset. Near-win/final-round banners build rivalry, and completed words get a brief celebration that respects Reduce motion.

**Badges:** Perfect Round needs at least one valid move and no invalid submission/timeout that round. Five-Word Streak spans five of your own successful turns; invalid words/timeouts break it. No Hints Needed requires valid participation in a completed match without spending hint points.

**Personal records:** Menu → Personal records stores best score, fastest target, fewest ladder moves in a round you won, and badges on this browser/app. Records are grouped by mode, format, difficulty, category and huddle setting; changed votes use a voted-mix group. Daily bests favour no-hint runs, then fewer moves, then faster time. There is no global leaderboard or account sync. Clearing browser/app data clears records.

The existing signed TV APK loads this web update; no signing-key change or new wrapper is needed. Reopen the TV app and refresh phone pages. Physical TV and Safari/Firefox testing remain outstanding.

## 0.9.1 reliability fixes

Repeated Create/Join taps now make one request. Phone drafts survive fast responses and pause/resume, and reset on a new turn even in solo play. Action responses update the screen directly when live events arrive late. Navigation returns to the current match phase; QR guests can return home and host another game. A late reconnect cannot reopen a game after leaving it.

Removed players cannot apply queued actions, and replay requires enough human players for the selected mode. Guests remain on the results screen while waiting for the TV/captain. Daily bests require a reached target and a measured completion time. Local-server clocks account for device clock differences; TV OK toggles the huddle checkbox. Muted music stays muted when the tab resumes.

GitHub Pages deployment waits for both Node tests and the complete isolated multiplayer/browser suite. The native APK is unchanged and loads the updated website.

The Firebase SDK/tooling and affected transitive packages are updated. `npm --prefix online audit --omit=dev` checks production dependencies; the Node local-server runtime still has no npm dependencies. The remaining development-only CLI advisories are tracked in `REVIEW.md`.

## 0.9.2 hints and category controls

Open **Category & difficulty** in the lobby, round results or game menu. The TV and phone captain can edit both selectors and press Apply. Lobby changes affect the first puzzle. During a round, changes are saved for the next round without changing the current word, target, turn or deadline. A choice during the final round or after completion applies to the next match. Saved choices survive TV reload.

An explicit TV/captain selection clears existing votes and takes priority for that puzzle. Phone voting reopens between later rounds once that selection is consumed. Daily Challenge and custom puzzles use fixed words; their screens explain how to choose a regular game with categories.

Hints now give an actionable letter replacement, highlight the matching alphabet key, and show a separate clue panel. Reveal word prepares the draft without submitting it. Hint panels, load buttons and the updated instructions are checked on the existing TV sizes and 360–412-pixel phone layouts.
