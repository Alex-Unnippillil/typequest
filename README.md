# TypeQuest

[**Play TypeQuest on GitHub Pages**](https://alex-unnippillil.github.io/typequest/) · [Latest changes](https://github.com/Alex-Unnippillil/typequest/commits/main/)

![A knight overlooking the Colosseum and the river at sunset](assets/rome.webp)

Break the wards of 64 bosses by typing historical passages across eight illustrated chapters. Journey from Marcus Aurelius in Rome to Nelson Mandela at the Cape of Hope. Along the way, meet Ashoka, Murasaki Shikibu, Thiruvalluvar, Olaudah Equiano, Albert Einstein and many others. Every level includes a short historical note and a link to the source.

## Boss battles

Each character you type correctly, including spaces and punctuation, removes **1 HP**. The HP bar has three phases. Cross each threshold to break a ring around the boss. Complete the passage to break the last ward and defeat the boss. A mistake triggers the encounter’s counterspell and resets your streak. You keep all the damage you have dealt.

The 64 stages pair a landscape with a new illustrated island, a still boss portrait, and a pair of animated spells. Select the author's name during a solo run to see the spells and the historical source. In Newton’s hall, orbits and a prism trace the battle. On the lunar surface, a leap meets a meteor shower. Open **Level map** to preview the opponents. In **Multiplayer**, the host can pick any of the 64 passages.

Five passages credit a text, gathering, organization or mission. Their bosses are original symbolic guardians.

| Passage | Guardian |
| --- | --- |
| Dhammapada | Golden lotus |
| Seneca Falls Convention | Mechanical figure of justice |
| Bhagavad Gita | Celestial chariot wheel |
| United Nations | Globe and olive branches |
| Apollo 11 | Lunar lander |

## Play

Start typing the first passage. On a phone, tap the text to open the keyboard. Each correct key lights up a letter, adds XP, launches a spell and stirs the weather. A missed key breaks your shield and resets your streak. Type the highlighted character to recover. You can leave Backspace alone.

- **Campaign** unlocks the next passage on completion. Collect 24 stars per chapter. A violet flag on replays tracks your best pace.
- **Daily quest** is in the level map and leaderboard. Everyone gets the same passage at midnight UTC. Earn 100 extra XP for the first daily clear and build a streak on consecutive days.
- **Leaderboard** lets you pick a published time and race a flag moving at that player's average pace. Try to finish before the flag reaches the end. The daily quest and pace races preserve your campaign position.
- **Versus** gives each player an independent boss with the same HP and passage. Lowest elapsed time wins.
- **Co-op** divides a quote into sections at word boundaries. All players damage a single shared boss. Its HP equals the total number of assigned keys. Spaces between separate assignments are excluded. The team wins when the last section is complete.
- **Stats** shows best speed, streaks, perfect passages, wins and recent results. The current browser saves progress and settings.

Press **Esc** to restart a solo run. Press **Enter** on the result screen to continue. Use the speaker button to mute the game. Settings include strict capitals for solo play, animation controls and a pace marker toggle. The game respects the device’s reduced-motion setting.

## Host a party

1. Open [the game](https://alex-unnippillil.github.io/typequest/) and select **Multiplayer**.
2. Choose a mode, nickname and passage. Leave **Direct connection** off for the default online room.
3. Select **Create room**. Choose the party size limit from one to four and the countdown from off, three, five or ten seconds.
4. Use **Copy invite** or the device share button to send a private link. Keep the host tab open. Guests open the link, enter a nickname and choose **Join room**.
5. The host can start with any number of connected players, including just the host. A lobby can have open seats at the start.
6. Rematch, go to the next level, or return to the lobby to switch modes, change settings or invite others using the same link. Use **Lobby** during play to end an unfinished round.

Guests can join while the lobby is open. A player who leaves Versus before finishing is marked as having left. If a player leaves Co-op with an unfinished section, the others return to the lobby to redistribute the passage. Removing a guest ends that connection. Anyone with the link can try to reconnect. Create a new room to replace an invite. Closing the host tab ends the party.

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
| Personal best | Highest WPM on a full passage. Co-op sections earn XP and stay out of full-passage records. |

Solo timing starts on the first attempted character. Opening an in-game panel pauses solo timing. Multiplayer uses a host start, round-trip timing estimate and optional countdown. Each browser measures elapsed time with a monotonic clock. These are friendly matches with client-reported results.

## Global leaderboard

Finish a solo passage with at least 90% accuracy and a measured speed of 1 to 300 WPM. Select **Share** on the result sheet, enter a public nickname and confirm with **Post score**. Sharing is optional. Reading the board creates no identity. Submitting the first score creates a dedicated signing identity in this browser. Clearing site data loses access to that identity.

The board shows the fastest result per identity overall or on a selected passage. Higher accuracy breaks speed ties, then lower elapsed time. Only improvements replace existing entries. Public nicknames can be reused by other people. The game validates timing, error counts and signatures. The rankings are community-reported, so treat them as friendly competition.

GitHub Pages serves the client. The game queries independent public Nostr relays when you open the leaderboard or submit a score. Each signed record includes a public identifier, timestamp, chosen nickname and the level numbers, times and error counts of all the bests you elected to share. Use a pseudonym. Public copies can persist indefinitely. Relays can observe connection metadata. They may limit queries, expire entries or be unavailable.

The client uses addressable event kind `39127` with a game-specific `d` tag. It requests up to 250 recent records per relay, merges the newest valid records and displays up to 100 leaders plus your own rank when present. A write succeeds after a matching positive acknowledgement. Testing uses in-memory relays so it never posts scores to the public board.

## How rooms work

- The host browser manages the match. GitHub Pages serves static files. Room invitations use a random value in the URL fragment. Anyone with the link can try to join, so keep it private.
- The default hosted mode uses the public [Metapage WebSocket Router](https://router.metapage.io/). The game derives a channel name from the invite and uses the browser’s Web Crypto API to encrypt game messages with AES-GCM. The relay can observe connection metadata, frame sizes and timing. Its availability depends on a third party.
- The optional direct mode uses [PeerJS](https://peerjs.com/) and its public discovery and WebRTC infrastructure. A direct connection may reveal your IP address to your friend. Some networks restrict WebRTC.
- The built-in LAN server bypasses both online services. Rooms are held in memory. Rooms exchange display names, match controls and aggregate progress and timing metrics. Raw typed characters and local profiles stay in the browser.

## Development

Run `npm test` for the typing, campaign, record, server and match tests. Run `npm start` to test locally. All imports and assets are relative so GitHub Pages can serve this project under `/typequest/`.

| Code | Responsibility |
| --- | --- |
| `index.html`, `style.css`, `app.js` | Layout, keyboard and touch input, menus and game state |
| `engine.js`, `profile.js` | Typing rules, scoring and local records |
| `battle.js`, `encounters.js`, `battle.css` | Health, phase thresholds, team damage and battle UI |
| `arena.js`, `frames.js` | Sprite and island placement, shield rings and chapter loading |
| `magic-early.js`, `magic-late.js` | 64 hand-coded pairs of animated spells |
| `quotes.js` | Campaign text, authors, dates, context and sources |
| `matches.js`, `rooms.js`, `socket.js` | Round state, room membership and online transports |
| `server.mjs` | Static server and four-seat LAN relay |
| `scenery.js`, `backdrop.js`, `assets/world-*.webp` | 64 original panoramas, weather and spell effects |
| `leaderboard.js` | Opt-in signed scores and public relay access |
| `sounds.js`, `audio/` | Decoded keyboard and reward sound effects |

GitHub Pages publishes the root of `gh-pages`. After testing a release on `main`, fast-forward the publishing branch to the same revision with `git push origin main:gh-pages`. Confirm the Pages deployment succeeded and play a round at the public URL.

## Sources and credits

The passage collection is a curated selection. Historical dates may be approximate. Several texts use older English translations. Capitalization, punctuation and line breaks have been normalized for standard English keyboards. Click the author or open the results to inspect the source. Scenery and portraits are artistic interpretations. The historical figures are still illustrations. Animated effects depict the weather, spells and magic wards.

- [Phosphor Icons](https://phosphoricons.com/) 2.1.1, MIT. The bundled sprite contains a selection of icons.
- Outfit, JetBrains Mono, Pixelify Sans and Vollkorn via [Fontsource](https://fontsource.org/), with license files under `assets/`.
- [nostr-tools](https://github.com/nbd-wtf/nostr-tools) 2.26.1 with Noble Curves and Hashes 2.0.1. Bundled notices are in [vendor/nostr.LICENSE](vendor/nostr.LICENSE).
- PeerJS 1.5.5, MIT, bundled in `vendor/` for direct mode.
- Original pixel-art landscapes, islands and portraits generated for TypeQuest using OpenAI image generation. Original sound effects generated with OpenAI Sound and edited into one audio sprite. See [audio credits](audio/credits.txt).
