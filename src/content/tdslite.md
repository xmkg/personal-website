---
fn: tdslite
at: 0x404800
size: 0x800
range: true
note: fits in here
tags: [C++11, Arduino, SQL Server, TDS, 2 KB SRAM, Header-only, Wire protocols, Embedded systems]
link: https://github.com/tdslite/tdslite
---

Someone once told me an Arduino couldn’t talk directly to Microsoft SQL Server because there was no driver for it. Three days later, I had a working prototype.

That became [arduino-mssql](https://github.com/xmkg/arduino-mssql). People around the world emailed me when they ran into its limitations. Their questions convinced me to rewrite it from scratch.

The result is tdslite, a header-only C++11 implementation of the TDS wire protocol. It uses a single fixed network buffer and streams results one row at a time. It runs on microcontrollers with 2 KB of RAM. That’s the entire address range reserved for this section of the page, from `0x404800` to `0x404fff`.

<!-- illustration -->
