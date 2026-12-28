---
fn: engine
at: 0x405400
size: 0x400
note: MMORPG in development
tags: [Rust, WGSL, wgpu, Data-oriented design]
---

I want my game to look like the MMORPGs I played in the early 2000s and run on a two-core Celeron N4000. That’s my reference machine for the renderer.

I design the engine, set performance targets and decide which changes to keep. Six AI agents write all the code. The engine uses a data-oriented design in Rust and renders through wgpu.

It started as a way to try out damage formulas for a warrior. I got a little carried away.

[I don’t write the code on this project →](/engineering/i-dont-write-the-code/)
