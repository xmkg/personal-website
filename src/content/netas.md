---
fn: netas
at: 0x404480
size: 0x380
note: 2018–2020
tags: [C++17, Boost.Asio, Linux, Apache Ignite, SIP, TLS, VoIP, Asynchronous I/O, Virtual memory]
---

At Netaş I worked on a VoIP security gateway. I designed and built its second-generation licensing framework, including RSA-signed licenses, detection of system clock manipulation and per-feature capacity limits.

I built a stateful SIP proxy from scratch on Boost.Asio. It translates SIP between UDP and TLS and edits headers on the fly. For its circular buffer, I mapped the same physical memory twice, side by side in virtual address space. Reads and writes crossing the end of the buffer stay contiguous. The MMU does the wrapping for you.

<!-- illustration -->

Replacing the JVM-backed Apache Ignite client with its native C++ thin client shaved three minutes off the gateway’s startup time.
