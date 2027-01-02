# STORMDOCK: build plan

*(working title)*

A fast 2D arena brawler for the browser: run, roll, climb, punch, grab a gun, blow
something up. Play solo against bots, two on one keyboard, over local Wi-Fi, or online.

Stormdock belongs to the same genre as Superfighters but is an original game: its own
name, cast, art, maps, weapon designs, music and code. Nothing is taken from the
original's files or recreated from its levels.

## 1. The game

**Setting.** Rival salvage crews fight over storm-battered sea platforms at night.
**Look.** Retro pixel art: small, chunky fighters with dark outlines and a different
silhouette each, dark teal sea, orange work lights, rain and lightning. Drawn for this
project.
**Crew.** Abed the captain, also in five more looks (Hero, Dark, Fire, Ice, Ultra), Billy the field scout, Hadi the programmer, Ultimate Hadi with his lightning, Samar the dusk warden, Tomy the lion of the storm, Aicha the stunt pilot, Wissam the deck robot, Boris the dock guard, Thor Wissam the thunder warrior, Scorpion the fire ninja, Marlow the skipper, Brine the deep diver, Sparks the welder, Old Gull the bosun,
Kelp the net runner, Rivet the crane boss.
**Twist.** The storm is part of the fight: the tide rises late in a round, lightning
strikes metal, and waves wash loose objects across the deck.

### Movement
| Action | Behaviour |
|---|---|
| Sprint | Tap left or right twice and keep holding. Lasts 5 s, refills in 10 s, usable when part full |
| Run / jump | Quick start and stop, variable jump height, some air control. A jump while sprinting goes higher |
| Crouch / roll | Low profile, standing still. Crouch while running rolls, which dodges everything briefly; a dive ends in a small roll |
| Climb | Ladders, ropes and ledges |
| Drop | Tap down twice to fall through a floor you can jump up through |
| Dive | Crouch while sprinting, from the floor or in the air. A curved leap, up and then down, ending in a small roll. Takes along the first fighter it hits, who lands knocked down; rolling dodges it: knocks fighters down, breaks glass |
| Falls | Stepping off a one-storey roof is safe, jumping off it is not. The fighter leans back and waves their arms when a fall will hurt; a clean dive landing is safe, hitting a wall mid-dive is not |
| Knockdown | Heavy hits and blasts throw fighters; they land, slide and get up |

### Combat
- **Melee:** two buttons. Attack: punch, punch, kick; flying kick. Block: stops hits
  from the front. Both together: lift someone overhead, walk, then throw or put them down; they get
  free by pressing 2 keys shown for one second. Punches miss crouchers, grabs beat blocks, rolls dodge everything. Found tools come with the weapons
- **Guns:** hold fire to aim, W and S move the aim smoothly, let go to shoot. Limited ammo,
  recoil and a wait between shots per weapon
- **Throwables:** grenade (timed, everyone starts with 3), tar charge (sticky), oil bottle (fire)
- **Healing:** bandages (25%) and a medkit (100%) lie in the arena
- **Found tool:** pipe wrench, hits harder and wears out
- **World:** breakable crates, fuel drums, swinging crane loads, fire that spreads

| Weapon | Role |
|---|---|
| Pistol | Starter, quick single shots; 15 hits to knock out |
| SMG | Burst of six; 30 hits |
| Assault rifle | Burst of four; 24 hits |
| Magnum | Slow. Head 40, body 30, legs 20 |
| Shotgun | Knocks down when close; 5 full blasts |
| Sniper rifle | Few shots. Head kills, body 50, legs 30 |
| RPG | Explodes on walls. A fighter it hits flies along and steers it into something, or someone |
| Flamethrower | Long burst, 5 fuel each. The flame flies far, then falls to the nearest ground. What it touches burns 5 seconds; a fighter burns until they roll twice, and sets anyone they touch on fire, crates and fuel drums too |

### Modes
1. **Brawl:** last fighter standing, 2-8 fighters
   - **Offline:** one player against 1-7 bots, or two players on one keyboard plus bots
   - **Online or same Wi-Fi:** 2-8 people; empty places can be filled with bots
   - **Teams:** every person and bot can be put in any team, so bots can fight on your
     side. Each bot has its own difficulty. "No team" means everyone for themselves
2. **Contracts:** a series of fights that get harder
3. **Holdout:** endless waves, solo or co-op

### Match feel
- The camera follows all fighters: it zooms in for close fights and out when they spread
- Each fighter has a health bar and a sprint bar; dives and high jumps start from a sprint
- Arenas are layered: rooms, rooftops, ladders and moving footholds between them
- Glass, crates and lights break and stay broken for the round
- Rounds are short, about one to two minutes

### Original maps
1. **Crane Deck:** two docks and a tower crane, eight ladders, four levels, three swinging loads whose cables can be cut
2. **Wind Yard:** a jail, a wide yard with a wind pump, and a shed; the biggest map
3. **Billboard Heights:** two city blocks, a deadly alley and a lit sign
4. **Pump Hall:** small and indoors, over green water
5. **Wreck Reef:** two halves of a ship at sunset, joined by a mast and rocks
6. **Frost Station:** a snow base, a radio mast and an ice cliff
7. **Red Canyon:** a mine, a water tower and a saloon, with rope bridges
8. **Neon Market:** a small night market, everything close together
9. **Crystal Deep:** a crystal mine over a lake, two elevators
10. **Cloud Harbor:** an airship and a wooden tower above the clouds, two elevators
11. **Midnight Clock:** inside a giant clock; its weights are the elevators
12. **Abyss Station:** glass domes on the sea floor around one long elevator
13. **Ember Foundry:** a foundry over a river of lava, elevators on chains
14. **Server Room:** server cabinets with blinking lights over a pool of cooling water
15. **Dark Mode:** inside a code editor, every floor is a line of code
16. **Motherboard:** chips around a big processor with a turning fan
17. **Merge Conflict:** the floors are branches, yours on the left and theirs on the right
18. **Night Deploy:** an office of programmers at night around a glass elevator

Maps 2 to 8 have wall passages: walk into one opening, come out of its partner.

### Default keys
| | Player 1 | Player 2 (same keyboard) |
|---|---|---|
| Move / jump / crouch | W A S D | Arrow keys |
| Attack / block | F / G | K / L |
| Shoot / throw | H / J | ; / ' (practice room: 1 / 3) |
| Pick up / swap | Walk over it with empty hands; S + F or F while rolling to swap | Down + attack on it |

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
| 4 | **Weapons and explosions** | All weapons work locally and online |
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

## 6. Decisions

| Topic | Decision |
|---|---|
| Players | 8 fighters at most; online needs at least 2 people |
| Bots | Offline solo play, and bots can join any team |
| Devices | Computers only for now |
| Theme | Stormdock |
| Fighter style | Retro pixel art with original characters; replaces the smooth fighters in `concepts/` |

## 7. Progress

- **Step 1, movement room:** done. Run `npm install`, then `npm run dev`.
  Run, jump, crouch, roll, dive, ladders, drop-through platforms, breakable glass and
  swinging cargo work. A second fighter can be played on the same keyboard with 4 8 6 5. Ledge grabbing and ropes come after the basic feel is approved.

A gameplay recording was used to understand pace, camera and match flow only. Exact
speeds and jump heights will be tuned by playing step 1.
- **Step 2, network proof:** works on two computers over Wi-Fi. Up to 8 players share one room.
  The server runs the match; each browser predicts its own fighter and smooths the others.
  Tested with simulated 100 ms delay and 2% loss. Rooms, codes, QR and bots are later steps.
- **Step 3, melee:** works on one computer and online. Hits are judged where the
  server sees the fighters; allowing for long-distance delay comes with step 8.
- **Step 4, weapons and explosions:** ready to try, on one computer and online. Eight guns, three
  throwables, a wrench, fire, breakable crates and exploding drums. Messages must get smaller before internet play (step 8).
- **Step 5, maps and final art style:** ready to try, on one computer and online. Eight maps and
  the practice room; online, any player can move everyone to another map.
  **Random map** draws another map for every round, never the same one twice in a row, from all maps or only from the selected ones.
- **Step 6, computer fighters and matches:** ready to try, on one computer and online. Up to 8 places,
  each a person or a computer fighter (easy, normal, hard), four teams, rounds, results, a pause
  screen, lightning, and rising water after one minute if chosen in the menu. The practice room is not used for matches.
- **Step 7, rooms:** ready to try on the same network. Room codes, invite link, QR code, several rooms at
  once, and your place back after a lost connection or a refresh. Internet play comes with step 8.
- **Special powers:** twelve are ready to try (Ultimate Hadi, Hadi, Abed Ice, Abed Fire, Abed Dark, Boris, Tomy, Samar, Thor Wissam, Abed Ultra, Scorpion, Abed Hero). A bar that fills
  up, block twice to use it, on or off in the lobby. The other ten follow in small groups.
- **Step 8:** ready to host (`render.yaml`), with messages about 8 times smaller, hits judged by what the attacker saw (at most
  a quarter of a second back), and limits on guessing codes, rooms and connections. Still to do: a match between two homes.
- **Lobby, settings and sound:** fighter cards with arrows, all maps on one screen, keys that can be changed
  (both players on one keyboard), and sounds made in code, with volume and mute. No music.
