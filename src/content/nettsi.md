---
fn: nettsi
at: 0x404800
size: 0x800
note: < 20 ns per packet
tags: [C++20, C99 API, traffic classification, no heap allocation]
---

From 2020 to 2022 I was the technical founder and head of development at Nettsi, leading a 30-person team. Our main product was a traffic classification library: you feed it packets, it tells you which protocol and which application each flow belongs to. I designed the core, the plugin system and the dispatcher that decides which classifiers run for each packet, and set up the build, CI and release side of things.

I also wrote its packet preprocessor from scratch. It decodes 45 L2–L6 protocols, handles tunnel-in-tunnel setups and never touches the heap. Around 20 ns per packet on average, roughly 20x faster than the one it replaced.
