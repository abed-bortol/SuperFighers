# STORMDOCK: build plan

*(working title, easy to change)*

A fast 2D arena brawler for the browser: run, roll, climb, punch, grab a gun, blow
something up. Play solo against bots, two on one keyboard, over local Wi-Fi, or online.

Stormdock belongs to the same genre as Superfighters but is an original game: its own
name, cast, art, maps, weapon designs, music and code. Nothing is taken from the
original's files or recreated from its levels.

## 1. The game

**Setting.** Rival salvage crews fight over storm-battered sea platforms at night.
**Look.** Chunky flat-coloured fighters in bright raincoats and diving gear, dark teal
sea, orange work lights, rain and lightning. Drawn for this project.
**Twist.** The storm is part of the fight: the tide rises late in a round, lightning
strikes metal, and waves wash loose objects across the deck.

### Movement
| Action | Behaviour |
|---|---|
| Run / jump | Quick start and stop, variable jump height, some air control |
| Crouch / roll | Low profile; roll dodges shots briefly, then a short recovery |
| Climb | Ladders, ropes and ledges |
| Drop | Fall through thin platforms |
| Knockdown | Heavy hits and blasts throw fighters; they land, slide and get up |

### Combat
- **Melee:** three-hit combo, block, kick, grab and throw; found tools hit harder and break
- **Guns:** eight-direction aiming, limited ammo, recoil and reload per weapon
- **Throwables:** timed, sticky and fire types
- **World:** breakable crates, fuel drums, swinging crane loads, fire that spreads

| Weapon | Role |
|---|---|
| Flare pistol | Starter; sets fire to fuel |
| Rivet gun | Rapid, low damage |
| Scatter horn | Close range, big knockback |
| Harpoon rifle | Slow, precise, pins target to walls |
| Steam cutter | Short-range continuous stream |
| Depth charger | Lobbed explosive |

### Modes
1. **Brawl:** last fighter standing, 2-8 fighters, players and bots, optional teams
2. **Contracts:** a series of fights that get harder
3. **Holdout:** endless waves, solo or co-op

### Original maps
1. **Crane Deck:** tall, ladders, swinging loads
2. **Pump Hall:** tight indoor corridors, steam vents
3. **Wreck Reef:** broken ship halves joined by ropes, early tide

### Default keys
| | Player 1 | Player 2 (same keyboard) |
|---|---|---|
| Move / jump / crouch | W A S D | Arrow keys |
| Melee / shoot / throw | F / G / H | K / L / ; |
| Roll / use | R / E | I / O |

All keys can be changed; gamepads are supported.

## 2. Multiplayer

One server program covers both cases, so there is one network system to build and test.

- **Same network:** one player runs `npm start`. The screen shows an address such as
  `http://192.168.1.20:3000` and a QR code. Friends on that Wi-Fi open it; no install,
  no internet needed.
- **Internet:** the same server runs on a hosting service. A player creates a room and
  shares a short code or link. This needs a hosting account.

**How it stays fair and smooth**
- The server runs the real match at 60 steps per second; players send only their inputs.
- Your own fighter responds immediately (prediction) and is corrected if the server disagrees.
- Other fighters are drawn slightly in the past so movement stays smooth.
- Shots are checked against what the shooter saw, up to a fixed limit.
- WebSocket first. If tests on poor connections show stutter, evaluate WebRTC.
- A dropped player has 20 seconds to reconnect; a bot takes over meanwhile.

**Targets:** 4 players smooth at 100 ms delay with 2% packet loss; playable at 180 ms.

## 3. Technology

| Part | Choice | Reason |
|---|---|---|
| Language | TypeScript | Same code in browser and server |
| Drawing | PixiJS | Fast 2D with particles and lighting |
| Physics | Small custom engine | Tight controls, same result on both sides |
| Server | Node.js + `ws` | Simple, runs on a laptop or host |
| Build / tests | Vite, Vitest, Playwright | Quick feedback, real browser tests |

```
shared/   game rules, physics, weapons, maps, message formats (no drawing)
client/   drawing, input, sound, menus, prediction
server/   rooms, match loop, bots, serves the client
```

The rules live in `shared/` from day one. Adding online play later to a game that was
not built for it usually means rewriting it.

## 4. Steps

Each step ends with something to play. We move on only after you approve it.

| # | Step | Done when |
|---|---|---|
| 1 | **Movement room:** one fighter, grey boxes | Running, rolling and climbing feel right to you |
| 2 | **Network proof:** two browsers in that room | Two devices on one Wi-Fi move smoothly at simulated 100 ms |
| 3 | **Melee:** combo, block, grab, knockdown | A fists-only match is fun |
| 4 | **Weapons and explosions** | All six weapons work locally and online |
| 5 | **Crane Deck and final art style** | One map looks finished |
| 6 | **Bots and Brawl mode** | Complete matches from menu to results |
| 7 | **Rooms:** LAN address, QR, codes, reconnect | Friends can join without help |
| 8 | **Internet hosting** | A match works between two different homes |
| 9 | **Remaining maps, Contracts, Holdout** | All modes playable |
| 10 | **Sound, balance, polish** | Release version |

Networking comes second because it is the biggest risk.

## 5. Risks

| Risk | Response |
|---|---|
| Movement feels wrong | Tune in step 1 with live sliders before adding content |
| Online lag | Prove it in step 2; test every later step with simulated delay |
| Firewall blocks LAN play | Clear on-screen help; internet rooms as fallback |
| Too much scope | Steps 1-7 already form a complete game |

## 6. Still to check

The genre notes come from public descriptions, which are thin and sometimes disagree.
Pace, jump weight and knockback should be tuned from real play and your feedback.

## 7. Decisions for you

1. Is the Stormdock setting right, or do you prefer another original theme?
2. How many friends at once? The plan assumes up to 8 fighters, tuned for 4 people.
3. Computers only, or phones too? The plan assumes computers with keyboards.
