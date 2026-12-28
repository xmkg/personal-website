---
fn: tdslite
at: 0x404c00
size: 0x800
range: true
tags: [C++11, Arduino, SQL Server, TDS, 2 KB SRAM]
link: https://github.com/tdslite/tdslite
---

Someone once told me an Arduino couldn’t talk directly to Microsoft SQL Server because there was no driver for it. Three days later, I had a working prototype.

That prototype became [arduino-mssql](https://github.com/xmkg/arduino-mssql). I started getting email from people all over the world who’d run into its limits. Their questions convinced me to start over.

I wrote tdslite as a header-only C++11 library. It speaks SQL Server’s TDS wire protocol and passes rows to your code one at a time. The same fixed-size network buffer serves the whole query.

It runs on microcontrollers with 2 KB of RAM. That’s how much space I reserved for this section in `site.elf`.

<!-- illustration -->
