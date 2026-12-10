---
fn: engine
at: 0x403000
size: 0x800
note: Rust · wgpu
tags: [Rust, wgpu, data-oriented, low-end first]
---

I'm working on a game engine in Rust for my upcoming title: an old-school MMORPG with early 2000s DNA. It's data-oriented (no ECS), renders through wgpu and targets low-end hardware first: if it runs well on a 2-core Celeron, it runs well everywhere.

On the rendering side it has GTAO, shadows, volumetric fog and GPU particles. Every visual change is tested against approved images on a software Vulkan renderer.
