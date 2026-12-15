---
title: How my local VM ended up on Akamai’s network
accent: Akamai’s network
date: "2026-12-15"
keywords: [Multipass, Hyper-V, Windows, Internet Connection Sharing, Process Monitor]
description: A Multipass upgrade test, a very long round trip to a local VM and five bytes Windows left behind in hosts.ics.
lead: One of my Multipass upgrade tests was failing on Windows 11 Pro. SSH kept timing out trying to connect to a VM I’d just cloned. So I pinged it.
cover: /assets/engineering/akamai.svg
socialTerminal:
  - "> ping upg-clone.mshome.net"
  - "Reply from 2.20.21.142: bytes=32 time=258ms TTL=46"
alt: Ping to upg-clone.mshome.net got a reply from 2.20.21.142 in 258 ms with TTL 46.
caption: Four packets sent, four received. Average round trip, 258 ms.
---

That’s a fairly impressive round trip for a packet that was supposed to stay on my computer.

Also, what the hell is `2.20.21.142`?

The reverse lookup came back with `a2-20-21-142.deploy.static.akamaitechnologies.com`. The address falls in [a block announced by Akamai](https://ipctl.io/prefix/2.20.20.0/22). I pinged the IP directly and got much the same round-trip time.

My VM was still sitting on my machine. Apparently, I’d been trying to SSH into Akamai.

## Where did Windows get that address?

I was testing [Multipass](/#multipass)’s old Hyper-V backend, which used Hyper-V’s Default Switch. Windows Internet Connection Sharing (ICS) kept the VM hostname mappings in `C:\Windows\System32\drivers\etc\hosts.ics`.

Sure enough, I found this in the file.

```text
2.20.21.142 upg-clone.mshome.net # 2026 7 2 7 19 16 8 771
```

Stick a `17` in front of that address and you get `172.20.21.142`. That looked an awful lot like something the Default Switch would hand out, especially given the next few entries.

```text
2.20.21.142   upg-clone.mshome.net
172.20.30.91  upg-cloudinit.mshome.net
172.20.16.25  upg-debian.mshome.net
172.20.16.60  upg-delete.mshome.net
```

There was one slight problem with my theory. I couldn’t reach `172.20.21.142` either.

I scrolled up. Two lines above the Akamai address was another entry for the same VM. This one was newer, on a different subnet, and answered to `172.26.254.244`.

I asked Windows what addresses it had for the name.

```text
> Resolve-DnsName upg-clone.mshome.net

Name                   Type  IPAddress
upg-clone.mshome.net   A     172.26.254.244
upg-clone.mshome.net   A     2.20.21.142
```

Both. I’ve omitted a couple of columns, but that’s the order they came back in. You already know which one `ping` picked.

Naturally, I dropped the `17` from the first two addresses in the file and pinged those as well.

| In hosts.ics | Without the 17 | Average RTT |
|---|---|---|
| 172.26.240.1 | 2.26.240.1 | 122 ms |
| 172.26.247.66 | 2.26.247.66 | 108 ms |

Both of those answered, too.

We already knew which virtual switch the VM was attached to. Filtering out addresses outside its subnet would’ve been a perfectly reasonable workaround in Multipass.

I was considerably more interested in where the `17` had gone.

## Five bytes

The header of `hosts.ics` has the following instructions.

> Please do not make changes to the HOSTS.ICS file.

I emptied it and restarted the Internet Connection Sharing service.

Windows regenerated a perfectly good file. On the third attempt I got a broken one. This time I had Process Monitor running.

Keep an eye on PID 2756.

<figure class="ics-trace">
  <table>
    <caption>hosts.ics · Selected ProcMon events · All writes start at offset 0</caption>
    <thead><tr><th>Time</th><th>PID</th><th>Operation</th><th>Bytes</th></tr></thead>
    <tbody>
      <tr><td>16:36:58.401</td><td>4396</td><td>CreateFile</td><td>–</td></tr>
      <tr><td>16:36:58.413</td><td>4396</td><td>WriteFile</td><td>637</td></tr>
      <tr><td>16:37:05.901</td><td>4780</td><td>ReadFile</td><td>637</td></tr>
      <tr><td>16:37:05.907</td><td>4780</td><td>WriteFile</td><td>632</td></tr>
      <tr><td>16:37:05.943</td><td>4780</td><td>WriteFile</td><td>632</td></tr>
      <tr><td>16:37:06.014</td><td>2756</td><td>ReadFile</td><td>2</td></tr>
      <tr><td>16:37:06.014</td><td>2756</td><td>ReadFile</td><td>635</td></tr>
      <tr><td>16:37:06.294</td><td>4780</td><td>WriteFile</td><td>637</td></tr>
    </tbody>
  </table>
  <div class="ics-controls" hidden>
    <div class="ics-steps"><button type="button" data-prev>← Prev</button><span></span><button type="button" data-next>Next →</button></div>
    <div class="ics-bytes" aria-hidden="true"></div>
    <output aria-live="polite"></output>
  </div>
</figure>

PID 4780 wrote 632 bytes at offset zero. Then it did it again. A fraction of a second later, PID 2756 read two bytes at offset zero and another 635 at offset two.

Where did the extra five bytes come from?

I went back to the `CreateFile` events. The writer opened the file with [`OpenIf`](https://learn.microsoft.com/en-us/windows-hardware/drivers/ddi/wdm/nf-wdm-zwcreatefile), the equivalent of `OPEN_ALWAYS` in Win32. Open the file if it exists, create it otherwise. Write the entire table at offset zero. Close the handle.

That works beautifully as long as the new table is at least as long as the old one.

There’s no operation in the trace that shortens the file. Both 632-byte writes replaced bytes 0 through 631. Bytes 632 through 636 were still there when the next process came along to read them.

Here’s how my regenerated file ended.

```text
172.26.243.178 upg-cloudinit.mshome.net # 2026 7 4 16 13 28 18 191
191
```

With Windows line endings, the four valid records and the header take up exactly 632 bytes. At offset 632 I had three digits, a carriage return and a line feed. Five bytes.

You don’t even have to remove a lease to make the file shorter. The timestamps after the `#` aren’t zero-padded. Renew a lease at 5 seconds past the minute instead of 50 and you’ve just lost a byte.

## Where the 17 went

Windows was quite happy to ignore a line containing just `191`. I’d also tried changing the suspect address to `2.20.21.444` and watched it disappear from the resolver’s output. Unfortunately for me, `2.20.21.142` is a perfectly good IPv4 address.

I didn’t have a copy of `hosts.ics` from immediately before the original failure, so I couldn’t tell you exactly what sequence of lease updates ate the `17`. But by then I knew how to make it disappear.

Take a file with five records. Drop the last one and let two of the remaining timestamps grow by a digit apiece. Say the seconds go from `5` to `50` on one line and `7` to `57` on another. The new table now ends two bytes into the old fifth record.

<figure class="ics-replay">
  <figcaption>Reconstruction · The old fifth record starts at byte 629.</figcaption>
  <div class="ics-controls" hidden>
    <label>Extra timestamp digits <input type="range" min="0" max="3" value="2" step="1"/><output>2</output></label>
    <label><input type="checkbox"/> Truncate after writing</label>
  </div>
  <div class="ics-line">Old fifth record <code><del>17</del>2.20.21.142</code></div>
  <div class="ics-line">New table length <code data-length>631 bytes</code></div>
  <div class="ics-line">Left on the next line <code data-tail>2.20.21.142 upg-clone.mshome.net</code></div>
  <output aria-live="polite">Two digits gone. There’s the address that answered my ping.</output>
</figure>

The bit I particularly like about this bug is that you can reproduce it with a single thread, two writes and no networking whatsoever. All you need is a file and a slightly shorter file.

The fix? A call to [`SetEndOfFile`](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-setendoffile) after a successful write would do the trick.

I sent the ProcMon capture, the corrupted `hosts.ics` and a <a href="/assets/engineering/ics-poc.py" download>small Python reproducer</a> I’d put together with Copilot to a friend at Microsoft.

A few weeks later, he got back to me. They’d fixed it.
