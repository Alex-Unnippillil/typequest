# TypeQuest

[**Play TypeQuest on GitHub Pages**](https://alex-unnippillil.github.io/typequest/) · [Latest changes](https://github.com/Alex-Unnippillil/typequest/commits/main/)

![A knight overlooking the Colosseum and the river at sunset](assets/rome.webp)

A typing adventure through 40 historical passages. Start with Marcus Aurelius, meet writers and thinkers across five illustrated landscapes, and finish with Simón Bolívar. Each level includes a short historical note and a link to the text behind the quote.

## Play

Start typing the first passage. On a phone, tap the text to open the keyboard. Each correct character lights up, adds a point to the live XP counter, and moves the gold marker. A missed key resets your streak. Type the highlighted character to recover. You can leave Backspace alone.

- **Campaign** unlocks the next quote on completion. A violet flag on replays tracks the average speed of your best run.
- **Versus** gives both players the same text. Both can finish. Lower elapsed time wins.
- **Co-op** splits a quote near its midpoint. You get the first half as host and the second half as guest. Team time stops when both halves are complete.
- **Stats** shows your best speed, streaks, perfect passages, wins and recent results. Progress and settings are saved in the current browser.

Press **Esc** to restart a solo run. Press **Enter** on the result screen to continue. Use the speaker button to mute the game. Settings include strict capitals for solo play, animation controls and a pace marker toggle. The game also respects your device’s reduced-motion setting.

## Invite a friend

1. Open [the game](https://alex-unnippillil.github.io/typequest/) and select **Multiplayer**.
2. Choose **Versus** or **Co-op** and a passage. Leave **Direct connection** off for the default online room.
3. Select **Create room**, then **Copy link**. Send the link privately to one friend and keep the host tab open.
4. Your friend opens the link and selects **Join room**. Both select **Ready to play**. Start on the countdown.
5. The host can offer a rematch or move on to the next passage. Leaving a room ends that session for both players.

New invitations expire after 20 minutes if nobody joins. If a connection fails, create a fresh room. If a network blocks one connection method, try the other or host a local game.

### Run a LAN server

Use Node.js 22 or newer. The game needs no package installation or build step.

```sh
git clone https://github.com/Alex-Unnippillil/typequest.git
cd typequest
npm start
```

Open [localhost on port 8080](http://localhost:8080/) on the host. Create a room as usual. The server uses an available private IPv4 address for the invite. Your friend must be able to reach that computer on the same trusted network. If multiple network adapters are present, open the printed LAN address directly or specify a different local address.

For example, in Windows PowerShell, replace the sample address with the host’s LAN IPv4 address.

```powershell
$env:LAN_ADDRESS = "192.168.1.42"
$env:PORT = "8080"
node server.mjs
```

Allow inbound access on the private network if your firewall prompts. The local server serves the game and relays the match over plain HTTP. Keep it on the LAN. Stop it with **Ctrl+C**.

## Scoring

| Measure | Rule |
| --- | --- |
| WPM | Correct characters divided by five, divided by elapsed minutes. Spaces and punctuation count. |
| Accuracy | Correct presses divided by all attempted characters, rounded down to a whole percent. |
| Stars | One for a finish, two at 95% accuracy, three at 100%. |
| XP | One per correct character, 15 per additional star, five per complete group of ten in your longest streak. XP is banked on completion. |
| Personal best | Highest WPM on a full passage. Co-op halves earn XP and stay out of full-passage records. |

Solo timing starts on the first attempted character. Opening an in-game panel pauses solo timing. Multiplayer uses a ready check, round-trip timing estimate and three-second countdown. Each browser measures elapsed time with a monotonic clock. These are friendly matches with client-reported results.

## How rooms work

- The host browser manages the match. GitHub Pages serves static files. Room invitations use a random value in the URL fragment. Anyone with the link can try to join, so keep it private.
- The default hosted mode uses the public [Metapage WebSocket Router](https://router.metapage.io/). The game derives a channel name from the invite and uses the browser’s Web Crypto API to encrypt game messages with AES-GCM. The relay can observe connection metadata, frame sizes and timing. Its availability depends on a third party.
- The optional direct mode uses [PeerJS](https://peerjs.com/) and its public discovery and WebRTC infrastructure. A direct connection may reveal your IP address to your friend. Some networks restrict WebRTC.
- The built-in LAN server bypasses both online services. Rooms are held in memory. Only match control, progress counts, speed, accuracy and timing are exchanged. Raw typed characters and local profiles stay in the browser.

## Development

Run `npm test` for the typing, campaign, record, server and match tests. Run `npm start` to test locally. All imports and assets are relative so GitHub Pages can serve this project under `/typequest/`.

| Code | Responsibility |
| --- | --- |
| `index.html`, `style.css`, `app.js` | Layout, keyboard and touch input, menus and game state |
| `engine.js`, `profile.js` | Typing rules, scoring and local records |
| `quotes.js` | Campaign text, authors, dates, context and sources |
| `matches.js`, `rooms.js`, `socket.js` | Round state, room membership and online transports |
| `server.mjs` | Static server and two-player LAN relay |
| `sounds.js`, `audio/` | Decoded keyboard and reward sound effects |

GitHub Pages publishes the root of `gh-pages`. After testing a release on `main`, fast-forward the publishing branch to the same revision with `git push origin main:gh-pages`. Confirm the Pages deployment succeeded and play a round at the public URL.

## Sources and credits

The passage collection is a curated selection. Historical dates may be approximate. Several texts use older English translations. Capitalization, punctuation and line breaks have been normalized for standard English keyboards. Click the author or open the results to inspect the source. The illustrated scenery is thematic.

- [Phosphor Icons](https://phosphoricons.com/) 2.1.1, MIT. The bundled sprite contains a selection of icons.
- Outfit, JetBrains Mono, Pixelify Sans and Vollkorn via [Fontsource](https://fontsource.org/), with license files under `assets/`.
- PeerJS 1.5.5, MIT, bundled in `vendor/` for direct mode.
- Original pixel-art landscapes generated for TypeQuest using OpenAI image generation. Original sound effects generated with OpenAI Sound and edited into one audio sprite. See [audio credits](audio/credits.txt).
