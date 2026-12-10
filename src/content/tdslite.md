---
fn: tdslite
at: 0x404000
size: 0x800
nav: work
range: true
note: fits in here
tags: [header-only, C++11, 2 KB RAM, microcontrollers]
link: https://github.com/tdslite/tdslite
---

A Microsoft SQL Server connector for microcontrollers. Header-only C++11, runs in 2 KB of RAM — this whole region, 0x404000 to 0x4047ff.

It speaks the TDS wire protocol directly, so a small board on the network can query a real database without a middleman.
