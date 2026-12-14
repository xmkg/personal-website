---
fn: opensource
heading: opensource.diagnostics
at: 0x405400
size: 0x400
tags: [Python, Linux kernel, OpenStack, XFS, Hyperscan, Crash dump analysis, Performance profiling, Log analysis]
---

Before joining Multipass, I spent two and a half years on Canonical’s Sustaining Engineering team investigating kernel crashes, storage regressions and OpenStack outages.

One customer saw I/O spike every time someone generated a PDF. With over 50 GB of logs and a set of kernel traces, I tracked the spikes to a single function in XFS. MinIO was storing metadata alongside the object data. Changing that setting made the spikes disappear.

I helped turn a colleague’s prototype into [hotkdump](https://github.com/canonical/hotkdump), a tool for analyzing Linux kernel crash dumps. I also [rewrote Searchkit’s timestamp search](https://github.com/dosaboy/searchkit/pull/10) and tried Hyperscan in [an experimental version of hotsos](https://github.com/canonical/hotsos/pull/595). The prototype cut the time to analyze one large diagnostic report from 36 minutes to under seven. It never merged.
