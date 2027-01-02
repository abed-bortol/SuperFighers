# Stormdock

A fast 2D arena brawler on storm-battered sea platforms. Work in progress: right now it is
eighteen maps and a practice room, with melee, weapons,
computer fighters, teams and rounds, for up to 8 players on the same network or over the internet. See `PLAN.md` for the full plan.

## Play

1. Install Node.js (LTS, version 22.12 or newer) from https://nodejs.org
2. Windows: double-click `start.bat`. Any system: run `npm install` once, then `npm start`
3. Open the "On this computer" address it prints
4. Press "Create a room". Send friends on the same Wi-Fi the link or the QR code, or let them open the
   "Friends on your Wi-Fi" address and type the room code. They install nothing

If the connection breaks or you refresh the page, your place, fighter and points wait for 30 seconds
and you come back by yourself. An empty room stays open for ten minutes. The game needs a keyboard.

If friends cannot connect, allow Node.js for **private networks** when Windows asks, or in
Windows Security > Firewall > Allow an app. Guest Wi-Fi often blocks computers from seeing
each other.

## Play over the internet

Put the game on [Render](https://render.com) once, and friends anywhere can open its link:

1. Sign up at Render with your GitHub account
2. Choose New > Blueprint, pick this repository and confirm. `render.yaml` has all the settings
3. After a few minutes Render shows the address, such as `https://stormdock.onrender.com`. Open it, create a room and
   send the invite link

On the free plan the game falls asleep after 15 minutes without players, and the first visit then takes about a minute.
Rooms are lost when it sleeps or restarts. Change `region` in `render.yaml` before the first start if your players are not near Germany.

Hits count where the target was on the screen of the attacker, up to a quarter of a second back.

## Matches

In the lobby, use the arrows beside a fighter to change it and click the map picture to see all maps. **Random map** gives every round another map. With **Select maps** you tick the maps you like, and the random ones come only from those.
Choose who takes each place (you, a second player on this keyboard, or a computer
fighter), the teams, the map and how many rounds win. Online, the person who made the room
sets the map, the rounds, the water and the computer fighters, and starts the match; everyone picks
their own fighter and team. When that person leaves, the next one takes over. A match needs at least two people;
computer fighters can fill the other places. The last fighter or team standing wins the round.
With "Powers" on, every fighter has a special power, see below. With "Rising water" on, the water comes up after a minute. "Endless rounds" goes on until you leave through the menu. Hold Tab for
the leaderboard: every round won is a point. Esc pauses when you play on one computer.

## Special powers

Switch them on in the lobby, or try them in Practice. The thin third bar on your card fills up in 25 seconds, and faster when you
hit or get hit. When it is full, **press block twice quickly**. Without an enemy it could reach, the bar is kept. No power
kills from full health, a raised guard or a good roll stops most of them, and team mates are left alone (but fire and bombs hurt everyone).

| Fighter | Power |
|---|---|
| Ultimate Hadi | Lightning dash: flies through everyone in the way |
| Hadi | Hack: the gun of the nearest enemy stops for 3 seconds |
| Abed Ice | Freeze: the enemy ahead turns to ice for a second and a half |
| Abed Fire | Fire wave: fire runs along the floor |
| Abed Dark | Shadow step: comes out behind the nearest enemy and hits |
| Boris | Ground slam: everyone near falls |
| Tomy | Lion roar: left and right are swapped for enemies near, for 2 seconds |
| Samar | Shadow twin: a shadow fights along for 3 seconds |
| Thor Wissam | Thunder: lightning strikes where the nearest enemy stood, so keep moving |
| Abed Ultra | Energy blast: a big shot that pushes far away |
| Scorpion | Fire circle: a ring of fire all around for 3 seconds |
| Abed Hero | Hero shield: nothing hurts for 2 seconds |
| Abed | Captain's call: the whole team moves and hits faster for 5 seconds |
| Billy | Supply drop: a box brings his own minigun, with endless bullets for 6 seconds. Hold the shoot button to keep firing |
| Marlow | Big wave: water pushes everyone ahead away and puts out fires |
| Brine | Bubble: the enemy ahead floats up in a bubble |
| Sparks | Turret: a small gun that shoots by itself for 5 seconds |
| Old Gull | Gull attack: seagulls fly at the nearest enemy |
| Kelp | Net: holds the enemy ahead for 2 seconds |
| Rivet | Crane drop: a container falls where the nearest enemy stood |
| Aicha | Air strike: a plane drops three small bombs |
| Wissam | Robot punch: the fist flies out and comes back |

## Controls

These are the standard keys. Settings, in the lobby, changes them for player 1 and for a second player on
the same keyboard, and has the volume and the switch for the sound. There is no music.

| Keys | Move |
|---|---|
| A / D or arrows | Run; tap twice and hold to sprint |
| W | Jump, climb; while sprinting, a higher jump |
| S | Crouch and stand still; while running, roll; while sprinting, dive, also in the air. Guns cannot hit you in a dive. Tap twice to drop through a thin floor |
| F | Punch, punch, kick; flying kick in the air. S + F on glass breaks it under you |
| G | Block; G + F lifts someone: walk with them, F throws, G puts them down. Carried yourself? Press the keys shown, in order |
| G, G | Special power, when its bar is full (see below) |
| G + F at a wooden box or fuel drum | Lift it: walk with it, F throws, W + F throws up, G puts it down. Drums explode where they land |
| F at somebody who is out | Kicks the body away |
| G + F at somebody who is out | Lift the body and carry it: F throws it at someone, W + F throws up, G puts it down. A dive cannot take it along |
| F at a wooden box or fuel drum | Pushes it, a kick the furthest. It hurts whoever it runs into or falls on. Thrown, kicked or falling it breaks glass. Boxes break after some kicks, drums do not. You can stand on both |
| H | Shoot: hold and move the aim with W and S, let go to fire. A quick tap fires ahead |
| J | Throw: aim the same way, hold longer to throw further |
| Walk over an item | Take it, if you have nothing of that kind |
| Dark opening in a wall | Walk in to come out of the opening with the same colour |
| Elevators | Go up and down by themselves. Jump on from below, tap S twice to drop through |
| Crane loads | Ride them, or shoot the cable: whoever is below is out, and the load stays where it lands |
| Bandage, medkit | Heal 25% or 100%: walk over it when hurt; with full health S + F only takes it away |
| S + F on an item, or F while rolling over it | Swap for it |
| 4 6 8 5, 7 9, 1 3 | Second player, in "This computer only" |

A burning fighter sets everyone they touch on fire, teammates too. Crates burn, and a fuel drum explodes after a second. Bodies burn too, and a burning body lights whoever it is thrown at. Roll twice to put it out; the small roll after a dive counts too.

## Work on it

`npm test` runs the tests. `npm run server` and `npm run dev` together reload on changes.

## Weapons on the ground

Nothing lies there at the start. Weapons and healing share the same places: 6 on small maps, 10 on big ones. After 3 to
10 seconds something appears, by luck. It lies there for 5 seconds, blinking in the last one, and is gone if nobody takes
it. Everything is equally likely.

## Effects

The picture is lit after it is drawn (`client/src/effects.ts`, with the maths in `client/src/optics.ts`). Settings has a
switch for it, and it turns itself off on a computer that is too slow. It never changes the rules of the game.

| Effect | What it does here |
| --- | --- |
| Ray tracing | A ray from every art pixel to each lamp: walls, floors, boxes and fighters throw shadows |
| PBR materials | Metal, wood, stone and wet floors each reflect light in their own way (GGX) |
| Volumetric light | Lamps and floodlights light up the air, and walls cut the beams |
| Emission | Lamps, fire, shots, rockets, explosions and lightning really give light |
| ACES tone mapping | A film curve, so bright light rolls off softly |
| Rayleigh scattering | Sky colours come partly from how air scatters sunlight |
| Motion blur | On dives, rolls, sprints, falls and shots |
| Instancing | Rain, sparks, splinters, cloth and feathers are drawn in a few calls |
| Quaternion rotation | Splinters, glass, bullet cases and feathers tumble in 3D |
| Subdivision surface | Thor Wissam's cloak: a coarse net, made smooth with Catmull-Clark |
| Inverse kinematics | Elbows and knees bend to where the hands and feet are |
| Feather groom | The wings of the gulls: many feathers grown from four guides |
