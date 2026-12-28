---
fn: netas
at: 0x404880
size: 0x380
note: 2018–2020
tags: [C++17, Boost.Asio, Linux, Apache Ignite, SIP, TLS, VoIP]
---

At Netaş I built a stateful SIP proxy for a VoIP security gateway. I wrote it from scratch using Boost.Asio. It translates SIP between UDP and TLS and edits headers on the fly.

For the proxy’s circular buffer, I mapped the same physical pages twice, side by side in virtual memory. Reads and writes stay contiguous even when they cross the end of the buffer. The MMU does the wrapping for you.

<!-- illustration -->

I also designed and built the second version of the gateway’s licensing system. It verifies RSA-signed licenses, detects clock tampering and enforces capacity limits for each feature.

Switching from Apache Ignite’s JVM-based client to its native C++ thin client cut three minutes off startup.
