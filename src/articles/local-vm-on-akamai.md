---
title: How my local VM ended up on Akamai’s network
accent: Akamai’s network
date: "2026-12-15"
modified: "2026-12-29"
keywords: [Multipass, Hyper-V, Windows, Internet Connection Sharing, Process Monitor]
description: It took 258 ms to ping a VM on my own computer. I followed the reply back to an extra entry in the Windows hosts.ics file.
lead: During a Multipass upgrade test on Windows 11 Pro, SSH kept timing out on a VM I’d just cloned. So I pinged it.
cover: /assets/engineering/akamai.svg
socialTerminal:
  - "> ping upg-clone.mshome.net"
  - "Reply from 2.20.21.142: bytes=32 time=258ms TTL=46"
alt: Ping to upg-clone.mshome.net got a reply from 2.20.21.142 in 258 ms with TTL 46.
caption: All four packets came back. The round trip averaged 258 ms.
---

That’s a fairly impressive round trip for a packet that was supposed to stay on my computer.

Also, what the hell is `2.20.21.142`?

The reverse lookup returned `a2-20-21-142.deploy.static.akamaitechnologies.com`. The IP falls in [a block announced by Akamai](https://ipctl.io/prefix/2.20.20.0/22). Pinging it directly took about as long.

Apparently, I’d been trying to SSH into Akamai.

## Where did Windows get that address?

The [old Hyper-V backend in Multipass](/#multipass) used Hyper-V’s Default Switch. Windows Internet Connection Sharing (ICS) kept the VM hostnames and addresses in `C:\Windows\System32\drivers\etc\hosts.ics`.

Here’s the entry I found for my clone.

```text
2.20.21.142 upg-clone.mshome.net # 2026 7 2 7 19 16 8 771
```

Stick a `17` in front of that address and you get `172.20.21.142`. That looked a lot more like the addresses the Default Switch had handed out to the next few VMs.

```text
2.20.21.142   upg-clone.mshome.net
172.20.30.91  upg-cloudinit.mshome.net
172.20.16.25  upg-debian.mshome.net
172.20.16.60  upg-delete.mshome.net
```

I couldn’t reach `172.20.21.142` either.

I scrolled up. Two lines above the Akamai address was a newer entry for the same VM on a different subnet. My clone answered at `172.26.254.244`.

I asked Windows to resolve the hostname.

```text
> Resolve-DnsName upg-clone.mshome.net

Name                   Type  IPAddress
upg-clone.mshome.net   A     172.26.254.244
upg-clone.mshome.net   A     2.20.21.142
```

I’ve omitted a couple of columns, but that’s the order the addresses came back in. `ping` picked the second one.

Naturally, I dropped the `17` from the first two addresses in the file and pinged those as well.

| In hosts.ics | Without the 17 | Average RTT |
|---|---|---|
| 172.26.240.1 | 2.26.240.1 | 122 ms |
| 172.26.247.66 | 2.26.247.66 | 108 ms |

Both answered. Multipass knew which virtual switch the VM was on, so we could work around the problem by ignoring addresses outside its subnet.

I was considerably more interested in where the `17` had gone.

## Five bytes

The header of `hosts.ics` is quite clear.

> Please do not make changes to the HOSTS.ICS file.

I emptied it and restarted the Internet Connection Sharing service.

Windows regenerated a perfectly good file. On the third attempt I got a broken one, this time with Process Monitor running. Watch how many bytes PID 2756 reads.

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

PID 4780 wrote 632 bytes at offset zero, twice. A fraction of a second later, PID 2756 read two bytes at offset zero and another 635 at offset two. That’s 637 bytes, five more than the last writer put there.

I went back to the `CreateFile` events. The writer used [`OpenIf`](https://learn.microsoft.com/en-us/windows-hardware/drivers/ddi/wdm/nf-wdm-zwcreatefile), the equivalent of `OPEN_ALWAYS` in Win32. It opens the file if it exists and creates it otherwise.

Nothing in the trace shortened the file. Each write replaced bytes 0 through 631. PID 2756 could still read bytes 632 through 636 from the old table.

Here’s how my regenerated file ended.

```text
172.26.243.178 upg-cloudinit.mshome.net # 2026 7 4 16 13 28 18 191
191
```

With Windows line endings, the header and four valid records took up exactly 632 bytes. The stray `191`, a carriage return and a line feed accounted for the other five.

You don’t even have to remove a lease to make the file shorter. The timestamps after the `#` aren’t zero-padded. Renew a lease at 5 seconds past the minute instead of 50 and the table shrinks by a byte.

## How two digits could go missing

Windows ignored the line containing just `191`. When I changed the suspect address to `2.20.21.444`, that entry disappeared from the resolver’s output too. Unfortunately for me, `2.20.21.142` is a perfectly good IPv4 address.

I didn’t have a copy of `hosts.ics` from just before the original failure, so I can’t say which lease updates ate the `17`. I could reproduce the missing digits, though.

Start with five records. Drop the last one and let the seconds field grow from `5` to `50` on one line and `7` to `57` on another. The new table ends two bytes into the old fifth record, right after the `17`.

<figure class="ics-replay">
  <figcaption>Reconstruction · The old fifth record starts at byte 629.</figcaption>
  <div class="ics-controls" hidden>
    <label>Extra timestamp digits <input type="range" min="0" max="3" value="2" step="1"/><output>2</output></label>
    <label><input type="checkbox"/> Truncate after writing</label>
  </div>
  <div class="ics-line">Old fifth record <code><del>17</del>2.20.21.142</code></div>
  <div class="ics-line">New table length <code data-length>631 bytes</code></div>
  <div class="ics-line">Left on the next line <code data-tail>2.20.21.142 upg-clone.mshome.net</code></div>
  <output aria-live="polite">The new table covers the leading 17. What’s left is the address that answered my ping.</output>
</figure>

I could reproduce the bug with one thread, two writes and no network. A call to [`SetEndOfFile`](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-setendoffile) after a successful write would discard the leftover bytes.

I sent a friend at Microsoft the ProcMon capture, the corrupted `hosts.ics` and a <a href="/assets/engineering/ics-poc.py" download>small Python reproducer</a> I’d put together with Copilot.

A few weeks later, he got back to me. They’d fixed it.
