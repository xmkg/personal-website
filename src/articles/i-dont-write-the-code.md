---
title: I don’t write the code on this project.
series: Building an MMORPG with AI agents
accent: this project.
date: "2026-12-15"
modified: "2026-12-29"
keywords: [Rust, Game engines, MMORPG, AI agents, Unreal Engine]
description: I started with a spreadsheet to work out how much damage a warrior should deal. Now I have six AI agents writing a game engine in Rust.
lead: Six AI agents write every line of code for my MMORPG. I design the engine, set the constraints and decide what goes into the game. Sometimes that means staring at two screenshots trying to spot the difference.
cover: /assets/engineering/dawn.png
alt: The sun rises over a foggy market square with patches of snow between the stalls.
caption: Testing sunlight in volumetric fog.
nextNote: In the next post I’ll show how I pick up where I left off with six fresh agent sessions.
---

An agent once sent me a pair of screenshots with sun rays switched on in one and off in the other. I couldn’t tell which was which.

“What did you actually check?” I used to ask that a lot when I led a team of 30 engineers and QA specialists at [Nettsi](/#nettsi). I still do.

The worker had checked that the pixel values changed. The lead agent had forwarded the screenshots without looking at them.

## The arena

I started writing Knight Online server emulators before university and spent a good chunk of my time there working on them. I’d always wanted to make my own MMORPG. In late 2024 I finally got around to it.

My first exercise in Unreal Engine 5 was to recreate an arena I knew by heart from a game I used to play.

<figure class="arena-shot">
  <a href="/assets/engineering/arena-courtyard.png"><img src="/assets/engineering/arena-courtyard.png" width="1920" height="1080" loading="lazy" alt="A stone fountain between the temple steps and the iron gates of the arena, with cliffs rising behind the walls"/></a>
  <figcaption>The courtyard in my first Unreal project. <a href="/assets/engineering/arena-courtyard.png">Full size ↗</a></figcaption>
  <details>
    <summary>View from above</summary>
    <a href="/assets/engineering/arena-overlook.png"><img src="/assets/engineering/arena-overlook.png" width="1920" height="1080" loading="lazy" alt="The courtyard from above, looking across the fountain and through the gates towards the domed pavilion"/></a>
  </details>
</figure>

A couple of months later I was still fiddling with the arena. I didn’t feel any closer to having a game I could play. I lost interest and took a few months off.

When I came back, I started with gameplay. I spent the better part of a year learning Unreal’s Gameplay Ability System, animation blueprints, materials and behavior trees.

Around the time I moved to UE 5.8, I tried using an AI agent for some Blueprint work. We went back and forth quite a bit on how to design and implement a transactional inventory system.

## How much damage should a warrior deal?

Once I had a working gameplay loop, I had to decide how much of a warrior’s damage should come from his equipment. I also wanted a skill he learned at level 15 to be worth a slot on his hotbar at level 60.

I bought a book on game balance and started playing around with formulas in Excel. When the simulations got unwieldy, I moved them to Python. By the time I was done, I had a TypeScript app with an expression editor, combat simulators and revision history.

<figure>
  <a href="/assets/engineering/balance-editor.png"><img src="/assets/engineering/balance-editor.png" width="1280" height="810" loading="lazy" alt="Balance editor showing the damage budget and individual skills of a level 60 warrior"/></a>
  <figcaption>My level 60 warrior. The target was 1,500 damage per second. The simulator reckons he can manage 1,596. <a href="/assets/engineering/balance-editor.png">Full size ↗</a></figcaption>
</figure>

I still have thirteen revisions of the Excel workbook. In revision 12, I checked the warrior’s abilities against a target damage curve I’d calculated from those same abilities.

It occurred to me that I already had a perfectly good place to try out these formulas. I knew Knight Online inside out, I had the source code and I could actually play the damn thing to see how the changes felt.

I asked a single agent to port the client to Rust. I was surprised by how little guidance it needed. We ported the server next.

I’d been fighting Unreal to get the look of an early-2000s MMORPG. Now I had one running in Rust.

<figure class="preset-shot">
  <fieldset>
    <legend>Moradon · Dynamic lighting</legend>
    <label><input type="radio" name="lighting" value="off"/> Off</label>
    <label><input type="radio" name="lighting" value="on" checked/> On</label>
    <div class="light-pair">
      <img src="/assets/engineering/moradon-lights-off.png" width="1280" height="800" loading="lazy" alt="A glowing street lamp beside a dark wooden post and a market stall at night"/>
      <img src="/assets/engineering/moradon-lights-on.png" width="1280" height="800" loading="lazy" alt="Warm lamplight picks out the carving on the post, the red awning and the cobblestones below"/>
    </div>
  </fieldset>
  <figcaption>Watch the carved post as you switch the lighting off. The lamp still glows. It just stops lighting anything.</figcaption>
</figure>

I had doubts about how well Unreal’s Iris replication system would handle the number of players I had in mind. Meanwhile I was having a great deal of fun adding dynamic shadows, ground-truth ambient occlusion and volumetric fog to the Rust renderer.

When Epic [announced that Blueprints wouldn’t make it into UE6](https://www.unrealengine.com/news/an-update-on-blueprints-and-the-path-to-ue6), that settled it for me. With the Rust port I controlled the renderer, networking and simulation. My test bed for damage formulas became [the engine for my own game](/#engine).

## One lead and five workers

I couldn’t see why the UI had to wait for shadows. The two barely touched the same code, so I started running agents in parallel. The original agent became the lead. I discussed the architecture with it, reported bugs and asked it to coordinate the other agents.

I’d asked the lead to batch compatible changes for testing. At one point we ran roughly 35 branches through the integration suite one at a time, at about 13 minutes apiece. That’s seven and a half hours of testing.

Another time I was waiting for a playable build. The agent had scheduled it for when the integration queue emptied, then kept adding work to the queue.

When the queue finally emptied, the script waiting for it was matching its own command line with `pgrep`.

## What belongs in Git

The lead and I had spent weeks working out how to do things and why. Most of that lived in a conversation that would eventually get summarized to make room in the context window.

I wanted to be able to kill every agent, start fresh sessions and carry on where we left off.

We still talk in chat. The tasks, bugs, design decisions, test results and the discussions behind them go on a board backed by Markdown files in Git.

I got tired of reminding agents of rules I’d written down for the sole purpose of never having to remind them again. Now the board checks whatever it can. If an agent says a branch has been merged into `main`, the board can ask Git.

I spend more time on awkward cases when I write a spec, too. If two players try to pick up the same item and one disconnects, who gets it? I’d like us to agree while we’re still designing the inventory system. That habit has carried over into my day job.

I review every architectural decision, usually with quite a bit of back and forth. When something looks off, I read the code.

Sometimes all I need to know is where they got their numbers. An agent once profiled my gameplay sessions and concluded that character instancing wasn’t worth implementing on my machine.

I was farming trolls in a party of three.

We have dedicated crowd benchmarks now.

## Do I miss writing code?

Much less than I expected. I’d happily start another project this way.

One lead and five workers run around the clock for $200 a month, plus electricity. I reckon I’ve done more in the last two months than I could’ve managed in two years on my own.

I still get the same kick out of playing something I designed. I decide how the game looks and behaves, and now I have more time to spend on the parts I enjoy. Sometimes I spend it going to unreasonable lengths to save a millisecond on a Celeron.
