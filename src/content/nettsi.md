---
fn: nettsi
at: 0x404240
size: 0x640
note: Technical founder and Head of Engineering · 2020–2022
tags: [C++20, C99 API, DPDK, Hyperscan, Deep packet inspection]
---

At Nettsi I designed the deep packet inspection engine, wrote the hiring exam and picked out our development machines. I interviewed over 100 candidates and led a team of 30 engineers and QA specialists.

I wrote the classifier core, plugin system and dispatcher. The interesting part was deciding which classifiers a packet could skip.

The dispatcher tries the predicted protocol first. Once a classifier rules itself out, it won’t see another packet from that flow. If it needs more data, the engine saves its function pointer and sends the next packet straight to it.

<!-- illustration -->

I built the dispatch table ahead of time and allocated classifier state once per flow. The dispatcher makes no heap allocations. I also cut the state per flow from 1,400 to 396 bytes. At a million concurrent flows that saves about 1 GB.

For postclassification, I benchmarked our Aho–Corasick matcher against Hyperscan on a randomly generated 32-character hostname. In that microbenchmark, switching to Hyperscan cut the time from 79 microseconds to 38 nanoseconds.

My last project there was a rewrite of the packet preprocessor. It decodes 45 protocols and handles tunnels inside tunnels. Everything fits on the stack, with about 500 bytes for the result. In benchmarks it averaged 20 nanoseconds per packet, roughly 20× faster than the old version.

The engine is still in production.
