# Byzantine Generals Problem

**[Play it in your browser](https://akadirsanli.github.io/Byzantine-Generals-Problem-Simulation/)**

[![A gold mosaic of Byzantine generals under the headline "One of these generals is lying to you"](assets/preview.png)](https://akadirsanli.github.io/Byzantine-Generals-Problem-Simulation/)

An interactive guide to the problem at the heart of distributed consensus: how can a group agree when some of its members lie? You do not read about it first. You get lied to, then you do the lying, then you run the war.

## What you can do

1. **Judge two conflicting messages.** You are one of three generals, and someone is a traitor. See why you can never work out who.
2. **Be the traitor.** Choose every message you send. Three generals can be broken. Against four, you can exhaust every possible plan and lose each time.
3. **Check the seals.** See why unforgeable signatures change the answer.
4. **Command the war room.** Simulate 3 to 10 generals and up to 3 traitors, including a traitor commander. Play, pause or step through rounds, and inspect what each general heard.
5. **See the boundary appear.** Your browser attacks every army size and maps which ones hold.

Any war can be shared as a link.

The score is synthesised live in the browser: a chant over a drone that turns to war drums and hoofbeats while the messengers ride. It starts with your first click, and the button in the corner turns it off. The cursor follows the scene too, from a torch over the mosaic to a dagger over a loyal general.

## The results it demonstrates

| | Oral messages, OM(m) | Signed messages, SM(m) |
|---|---|---|
| Generals needed for `t` traitors | `3t + 1` | `t + 2` |
| Rounds needed | `t + 1` | `t + 1` |
| What a traitor can do | Misreport anything they heard | Withhold letters; only a traitor commander can sign two orders |

A run succeeds when both interactive consistency conditions hold:

- **IC1, agreement:** all loyal lieutenants make the same decision.
- **IC2, validity:** if the commander is loyal, they follow the commander's order.

## How the traitors think

"Search for the worst attack" runs a list of plans until one breaks the army. The strongest turns the paper's impossibility proof into a strategy: the traitors show each half of the loyal generals a different but perfectly consistent war. That breaks every tested army with `n ≤ 3t`. A search can only find failures, so the claim that other armies always hold rests on the theorem, not on the search.

## Run it locally

Open `index.html`. There is no build step, no server and no runtime dependency.

Run the engine tests with Node.js 20 or later:

```bash
node --test tests/*.test.js
```

The tests cover message counts, all plans of a single traitor against four generals, and every traitor placement for 3 to 7 generals.

## Project layout

| Path | Purpose |
|---|---|
| `js/engine.js` | The OM(m) and SM(m) algorithms, traitor strategies and attack search. No DOM. |
| `js/draw.js` | SVG generals, order tokens and diagrams |
| `js/mosaic.js` | Turns an SVG scene into the mosaic on a canvas |
| `js/sound.js` | The live score and sound effects, without audio files |
| `js/story.js` | The guided chapters |
| `js/warroom.js` | The simulator and the boundary map |

## Reference

Leslie Lamport, Robert Shostak and Marshall Pease, [The Byzantine Generals Problem](https://lamport.azurewebsites.net/pubs/byz.pdf), *ACM Transactions on Programming Languages and Systems* 4(3), 1982.

The bundled fonts, Metamorphous and Alegreya Sans, are under the SIL Open Font License. See `assets/fonts`.
