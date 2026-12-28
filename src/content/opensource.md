---
fn: opensource
heading: opensource.diagnostics
at: 0x405800
size: 0x400
note: Canonical · June 2022–December 2024
tags: [Python, Linux kernel, OpenStack, XFS, Hyperscan]
---

Before Multipass, I investigated kernel crashes, storage regressions and OpenStack outages on Canonical’s Sustaining Engineering team.

One customer saw I/O spike every time someone generated a PDF. I had over 50 GB of logs and a set of kernel traces to work with. I narrowed it down to one function in XFS. MinIO was storing metadata alongside the object data. Changing that setting stopped the spikes.

I helped turn a colleague’s prototype into [hotkdump](https://github.com/canonical/hotkdump), a Linux kernel crash dump analyzer. I added debuginfod support, HTML reports and Snap packaging.

I also [rewrote Searchkit’s timestamp search](https://github.com/dosaboy/searchkit/pull/10) and [tried Hyperscan in hotsos](https://github.com/canonical/hotsos/pull/595). With the prototype, one large diagnostic report took under seven minutes to analyze, down from 36. We never merged it.
