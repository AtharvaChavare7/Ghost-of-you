# Ghost of You

A party game for phones, for 2 to 8 players. Five ghosts drift through a room. Four are recordings of earlier play. One is your friend, playing right now. Spot the living one.

It runs in the browser: no install, no accounts, no build step.

## How it plays

1. **Warm-up.** Everyone haunts the room alone for 20 seconds. Those recordings become the fake ghosts.
2. **Rounds.** Players take turns being alive. The living ghost snuffs candles by stopping beside them, while trying to move like a recording.
3. **The hunt.** Everyone else gets one guess. A snuffed candle goes dark on their screens 2 seconds late, so they have to remember who was near it.
4. **The reveal.** You see the living ghost's path, and whose recording each fake was. The round is then recorded too, so your habits come back to haunt you.

| | Points |
|---|---|
| Right guess within 7 s / 13 s / later | 3 / 2 / 1 |
| Living ghost, per candle snuffed | 1 |
| Living ghost, per fooled friend | 2 (up to 6) |

## Put it online

In this repository, open **Settings → Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`. After a minute or two it is live at `https://<your-username>.github.io/ghost-of-you/`. Create a room there and send friends the invite link.

## Run it locally

```
npm start    # http://localhost:8080 (needs Python 3)
npm test     # game rules (needs Node 18+)
```

## How it works

| File | Job |
|---|---|
| `js/engine.js` | Rules: candles, casting, scoring, bot movement |
| `js/host.js` | Runs the match on the host's phone |
| `js/net.js` | Rooms over WebRTC, using PeerJS |
| `js/art.js` | Carpet, candles and ghosts, drawn on canvas |
| `js/game.js` | Screens, controls and playback |

- **No tell-tale lag.** Every frame is released only when the living player's position arrives. If their connection stutters, all five ghosts pause together.
- **Recordings are mirrored** and the ghosts reshuffled each round, so the same path is hard to recognise.

## Good to know

- The host must keep the game open. If they close it, the room ends.
- Phones find each other through the free public PeerJS server. If it is down, rooms won't open, but practice with bots still works. To use your own [PeerJS server](https://github.com/peers/peerjs-server), add `?peer=your.host:443` to the address.
- Some strict mobile or office networks block direct connections. Try Wi-Fi if a friend can't join.
- The host's phone knows which ghost is alive, so a host who opens developer tools could cheat.

## Credits

[PeerJS](https://peerjs.com) (MIT). Fonts: Alegreya Sans and Grenze Gotisch (SIL Open Font License). Licences are in `vendor/`.
