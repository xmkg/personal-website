---
title: I don’t write the code on this project.
series: Building an MMORPG with AI agents
accent: this project.
date: "2026-12-15"
keywords: [Rust, Game engines, MMORPG, AI agents, Unreal Engine]
description: I wanted to figure out how much damage a warrior should deal. Somehow I ended up with six AI agents working around the clock on a game engine.
lead: I’m building a multiplayer RPG in Rust. AI agents write every line of code. I choose the architecture, set the constraints and decide which changes make it into the game.
cover: /assets/engineering/dawn.png
alt: Sunrise through a bank of fog above the roofs of a market square
caption: Testing sunlight in fog. Two agents once sent me a comparison of a lighting effect I couldn’t see.
nextNote: Next up, how I keep six agents working together when the conversation they started with is long gone.
---

I used to lead 30 engineers and QA specialists at [Nettsi](/#nettsi). I still ask the same question when someone says “done.” What did you actually check?

In the case of the sun rays, the worker had checked whether the pixel values changed. The lead agent sent me the comparison without looking at it.

## How I ended up here

I started developing Knight Online server emulators before I went to university. I spent a good chunk of my university years working on them, too.

I’d always wanted to make an MMORPG of my own. Towards the end of 2024, I figured it was about time I did something about it.

My first exercise in Unreal Engine 5 was to recreate an arena I knew particularly well from a game I used to play.

<figure class="arena-shot">
  <a href="/assets/engineering/arena-courtyard.png"><img src="/assets/engineering/arena-courtyard.png" width="1920" height="1080" loading="lazy" alt="A stone fountain between the temple steps and the iron gates of the arena, with cliffs rising behind the walls"/></a>
  <figcaption>The courtyard in my first Unreal project. <a href="/assets/engineering/arena-courtyard.png">Full size ↗</a></figcaption>
  <details>
    <summary>View from above</summary>
    <a href="/assets/engineering/arena-overlook.png"><img src="/assets/engineering/arena-overlook.png" width="1920" height="1080" loading="lazy" alt="The courtyard from above, looking across the fountain and through the gates towards the domed pavilion"/></a>
  </details>
</figure>

I have a tendency to get carried away with details. A couple of months later, I was still working on the arena. I didn’t feel any closer to having a game I could play. Eventually I lost interest and took a few months off.

The second time around, I decided to get the core gameplay mechanics out of the way first.

I spent the better part of a year learning Unreal’s Gameplay Ability System, animation blueprints, materials, behavior trees and what have you.

Around the time I migrated the project to UE 5.8, I started experimenting with AI. I used it for some Blueprint work. The agent and I also went back and forth quite a bit on the design and implementation of the transactional inventory system.

Once I had a working gameplay loop, I had to decide how much damage a warrior should deal.

How much of it should come from his equipment? How do I make sure a skill he learns at level 15 is still worth having on his hotbar at level 60?

Turns out this is ridiculously difficult to get right.

I bought a book on game balance and started playing around with formulas in Excel. I moved the simulations over to Python when things got complicated. Then I ended up with a dedicated balance editor written in TypeScript, complete with an expression editor, combat simulators and revision history.

<figure>
  <a href="/assets/engineering/balance-editor.png"><img src="/assets/engineering/balance-editor.png" width="1280" height="810" loading="lazy" alt="Balance editor showing the damage budget and individual skills of a level 60 warrior"/></a>
  <figcaption>My level 60 warrior. The target was 1,500 damage per second. The simulator reckons he can manage 1,596. <a href="/assets/engineering/balance-editor.png">Full size ↗</a></figcaption>
</figure>

I still have thirteen revisions of the original workbook. Revision 12 has a particularly interesting property. The damage curve I was using to validate the warrior’s ability kit was derived from the very same ability kit.

It occurred to me that I already had a perfectly good playground for these experiments. I knew Knight Online inside out, I had the source code and I could actually play the damn thing to see how my changes felt.

I decided to port the old codebase to Rust, starting with the client. I handed that job to a single agent and was genuinely surprised by how little guidance it needed. We ported the server next.

Then I realized this was exactly how I wanted my game to look. I’d been fighting Unreal to get that early-2000s MMORPG look and here I was, sitting on a modern implementation of an early-2000s MMORPG.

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
  <figcaption>Switch the lighting off and watch the carved post. The lamp still glows. It just stops lighting anything.</figcaption>
</figure>

I was also having second thoughts about how well Unreal’s Iris replication system would work at the scale I had in mind. By the time Epic [announced that Blueprints wouldn’t be making it into UE6](https://www.unrealengine.com/news/an-update-on-blueprints-and-the-path-to-ue6), I was already having a great deal of fun adding dynamic shadows, ground-truth ambient occlusion and volumetric fog to the renderer. That announcement was the last nail in the coffin.

I had complete control over the rendering pipeline, the networking stack and the simulation. Why not turn my balance playground into [the engine for my own game](/#engine)?

## One lead and five workers

As the list of things I wanted to build grew, I started wondering why the UI had to wait for shadows. The two barely touched the same code. So I started running several agents in parallel.

That worked rather well until I had to integrate all the branches.

At one point we ran roughly 35 branches through the integration test suite individually, at about 13 minutes apiece. That’s seven and a half hours of testing. I’d already asked the lead to batch compatible changes.

On another occasion, I was waiting for a playable build. The agent responsible for producing it had scheduled the build for when the integration queue emptied and kept adding more work to the queue.

When the queue finally emptied, the script waiting for it to empty was matching its own command line with `pgrep`.

By then, the original agent was already acting as the lead. We’d accumulated quite a bit of know-how over the course of our sessions. I’d go to it for progress updates, report bugs, discuss architectural decisions and have it coordinate the work with the other agents.

The more I learned about what goes into an LLM’s context window, the less comfortable I became with how much of that knowledge lived in a conversation. You spend weeks establishing how you want things done and why, and eventually the whole thing gets summarized to make room for more conversation.

I wanted to be able to kill every single agent working on the project, start fresh sessions and carry on where we left off.

I now work with the lead in chat and through an engineering board backed by Markdown files in Git. Tasks, bug reports, design decisions, test results and the discussions that led to them all live there.

I also got tired of reminding agents of rules I’d written down for the sole purpose of never having to remind them again.

Anything that can be proven deterministically should be. If an agent says a branch has been merged into `main`, the board can ask Git.

I spend more time working through awkward cases when I write specifications, too. If two players try to pick up the same item and one disconnects, I’d like us to agree on who gets it while we’re still designing the inventory system. That habit has carried over into my day job.

I review every architectural decision. There’s usually quite a bit of pushback involved. I keep an eye on what the agents are doing and dive into the code when something looks off.

Sometimes all I need to know is where they got their numbers. An agent once profiled my gameplay sessions and concluded that character instancing wasn’t worth implementing on my machine.

I was farming trolls in a party of three.

We have dedicated crowd benchmarks now.

## Do I miss writing code?

Not that much, surprisingly.

I have one lead agent and five workers running around the clock. The whole operation costs me $200 a month, excluding the electricity bill. I reckon I’ve accomplished more in the last two months than I could’ve managed in two years working alone.

Would I start another project this way? Absolutely. Particularly with the setup I have today.

Delegation has bought me free time. I can focus on the things I want to build instead of having to lay every single brick by hand.

I still get the same joy out of seeing something I’ve designed come to life as I would if I’d written it myself. The architecture, the way the game behaves, the way it looks and the occasionally unreasonable lengths we go to save a millisecond on a Celeron are all very much my doing.

Besides, I’ve wanted to make an MMORPG for the better part of my life.

I’m finally getting around to it.
