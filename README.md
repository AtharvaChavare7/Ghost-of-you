# Party games for phones

Two browser games that share the same room codes and invite links. No install, no accounts, no build step.

The front page (`/`) lets you pick a game.

- **[Wobble](wobble/)** (3D): cross a rope between two skyscrapers while your friends knock you off.
- **[Ghost of You](ghost/)** (2D): spot which ghost is your friend playing live.

## Wobble

One player walks, everyone else attacks, then you swap. 2 to 8 players, or practise with bots.

- **Walker:** hold the screen to walk, tilt the phone to balance. Dragging and arrow keys also work.
- **Attackers:** spend energy on punches, fakes, pigeons, rope shakes and clouds. Each gives a 0.75 second warning.
- **Points:** 1 per metre, a bonus for crossing, and 10 for knocking someone off.

| Graphics technique | Where |
|---|---|
| Physically based materials (cloth sheen, clearcoat, metal), HDR light and ACES tone mapping | everywhere |
| Image-based reflections, captured from the city itself | glass, puddles, metal, eyes |
| Real-time soft shadows that follow the walker | `wobble/js/stage.js` |
| Bloom, colour grading, vignette, chromatic aberration, radial blur when falling, 4x MSAA | `wobble/js/stage.js` |
| Interior mapping: ray-traced rooms behind flat windows | `wobble/js/city.js` |
| Height fog that glows toward the sun, procedural clouds, water and traffic | `wobble/js/city.js` |
| Characters sculpted from signed distance fields, skinned to a 16-bone skeleton | `wobble/js/sdf.js`, `wobble/js/hero.js` |
| Inverse kinematics for hands and feet, procedural walking and falling | `wobble/js/hero.js` |
| Dynamic resolution to hold the frame rate | `wobble/js/stage.js` |

Everything is generated in code, so there are no model or texture files. Tilt needs an `https` address.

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

In this repository, open **Settings → Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`. After a minute or two it is live at `https://atharvachavare7.github.io/Ghost-of-you/`. Pick a game, create a room and send friends the invite link. It also works on Vercel with no extra settings.

## Run it locally

```
npm start    # http://localhost:8080 (needs Python 3)
npm test     # game rules (needs Node 18+)
```

## How it works

| File | Job |
|---|---|
| `ghost/js/engine.js` | Rules: candles, casting, scoring, bot movement |
| `ghost/js/host.js` | Runs the match on the host's phone |
| `ghost/js/net.js` | Rooms over WebRTC, using PeerJS |
| `ghost/js/art.js` | Carpet, candles and ghosts, drawn on canvas |
| `ghost/js/game.js` | Screens, controls and playback |

- **No tell-tale lag.** Every frame is released only when the living player's position arrives. If their connection stutters, all five ghosts pause together.
- **Recordings are mirrored** and the ghosts reshuffled each round, so the same path is hard to recognise.

## Good to know

- The host must keep the game open. If they close it, the room ends.
- Phones find each other through the free public PeerJS server. If it is down, rooms won't open, but practice with bots still works. To use your own [PeerJS server](https://github.com/peers/peerjs-server), add `?peer=your.host:443` to the address.
- Some strict mobile or office networks block direct connections. Try Wi-Fi if a friend can't join.
- The host's phone knows which ghost is alive, so a host who opens developer tools could cheat.

## Credits

[PeerJS](https://peerjs.com) (MIT). Fonts: Alegreya Sans and Grenze Gotisch (SIL Open Font License). Wobble uses [three.js](https://threejs.org) (MIT) and Barlow Condensed (SIL Open Font License). Licences are in the `vendor/` folders.
