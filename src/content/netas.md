---
fn: netas
at: 0x405000
size: 0x800
note: 2018–2020
tags: [C++, Boost.Asio, SIP, Linux]
---

At Netaş I worked on a VoIP security gateway: a SIP firewall and IDS/IPS written in C++ on Linux. I designed and built v2 of its licensing framework: RSA-signed license files, machine-bound IDs, clock tampering detection and per-feature capacity limits enforced right in the packet path.

I also worked on the SIP call tracker (CDRs, trunk load stats, less lock contention) and built a stateful SIP proxy from scratch on Boost.Asio. It translates SIP between plain UDP and TLS and edits headers on the fly, and it's still running in production today.
