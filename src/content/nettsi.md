---
fn: nettsi
at: 0x403e40
size: 0x640
note: 2020–2022 · Allocation-free dispatch · 20 ns per packet for preprocessing
tags: [C++20, C99 API, DPDK, Hyperscan, Deep packet inspection, Protocol classification, Allocation-free programming, Performance engineering, Engineering leadership]
---

As Nettsi’s technical founder, I designed the deep packet inspection engine, wrote the hiring exam and picked out our development machines. I interviewed over 100 candidates and led a team of 30 as Head of Engineering.

I wrote its classifier core, plugin infrastructure and dispatcher. One of the more interesting problems was deciding which code *not* to run. I built the dispatch table ahead of time and allocated classifier state once per flow. Dispatching a packet requires no heap allocation.

The dispatcher tries the predicted protocol first and skips classifiers that have already ruled themselves out. If a classifier needs another packet to make up its mind, the engine remembers its function pointer. The next packet goes straight to that classifier.

<!-- illustration -->

Replacing our Aho–Corasick matcher with Hyperscan cut postclassification time from 79 microseconds to 38 nanoseconds in a microbenchmark using a randomly generated 32-character hostname.

My last project there was a ground-up rewrite of the packet preprocessor. It decodes 45 protocols and handles tunnels inside tunnels without touching the heap. Everything lives on the stack, and the result structure takes about 500 bytes.

In benchmarks, the rewrite averaged 20 nanoseconds per packet, roughly 20× faster than its predecessor.

The engine is still in production.
