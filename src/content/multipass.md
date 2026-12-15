---
fn: multipass
at: 0x402700
size: 0x1740
note: Canonical · December 2024–present
tags: [C++23, Hyper-V, HCS, HCN, QEMU, DNS, SSH, vcpkg, Virtualization, CI/CD, End-to-end testing]
link: https://github.com/canonical/multipass
---

Multipass runs Ubuntu VMs on Linux, macOS and Windows. I work on the daemon, networking, builds and release testing.

<h3 class="mp-symbol" data-out>multipass::virtualization()</h3>

As soon as I joined the team, I was asked to get Multipass running on Windows Home so we could eventually ditch VirtualBox. That was the entire spec.

I had a working prototype in a month. By then I’d written about 80% of the backend’s core code. The remaining 20% took four months.

I ended up reverse engineering WSL just to get a VM an IP address. Almost every Host Compute System example I could find dealt with containers. The Host Compute Networking (HCN) flags that controlled DHCP were undocumented. WSL obviously knew how to do it, but Microsoft hadn’t open-sourced it yet.

I implemented [virtual disk snapshots](https://github.com/canonical/multipass/pull/4722) to match Hyper-V’s snapshot behavior. I also built [a migration path from the old Hyper-V backend](https://github.com/canonical/multipass/pull/5160). You keep the original stopped VM until you’re happy with the copy.

The [backend I designed and built](https://github.com/canonical/multipass/pull/4080) for Multipass 1.17 works on every edition of Windows and supports all Multipass features out of the box.

<h4 class="mp-subheading" data-out>VM hostnames on Windows</h4>

I wanted to SSH into [devbox.multipass.local](https://github.com/canonical/multipass/pull/5569) without looking up its IP address. That involved writing an [authoritative DNS server](https://github.com/canonical/multipass/pull/5566), integrating it with the [Windows Name Resolution Policy Table](https://github.com/canonical/multipass/pull/5567) and [configuring DNS on the virtual networks](https://github.com/canonical/multipass/pull/5568).

<h4 class="mp-subheading" data-out>VM boot time</h4>

One of my favorite optimizations was [shaving about 50 seconds off VM boot time](https://github.com/canonical/multipass/pull/5222) by removing a virtual serial port. We’d attached it for troubleshooting. Linux was printing kernel messages at 9,600 baud.

<details class="mp-topic">
<summary data-out>multipass::reliability()</summary>

We once shipped a version of QEMU that could segfault looking for a comma.

This was Multipass 1.16.4 on macOS. I traced the crash to [a missing `#include <string.h>`](https://github.com/canonical/multipass/pull/5348) in QEMU’s build system.

The build found `strchrnul` in the SDK. It missed the availability annotation in the header. On macOS versions older than 15.4, the weakly linked symbol resolved to a null pointer.

I forced the build to include the header. The check failed and QEMU used its own implementation, all without a source patch. While I was there, I made [unguarded calls to newer macOS APIs a build error](https://github.com/canonical/multipass/pull/5343) across Multipass and our vcpkg dependencies.

At some point in its history, Multipass acquired an SSH timeout of infinity.

It made sense for SSHFS. You wouldn’t want a mount to disappear just because it was idle. Unfortunately, SSH authentication and command execution were equally entitled to wait forever.

I [decoupled SFTP polling from the session timeout](https://github.com/canonical/multipass/pull/5238). Idle SSHFS mounts now send keepalives every 30 seconds, and established SSH sessions have a ten-second timeout.

I [moved mount ownership into the VM](https://github.com/canonical/multipass/pull/5588) so the daemon could drop its separate map of mount handlers.

<details class="mp-more">
<summary data-out>More reliability fixes</summary>

- [Mounts disappearing when the daemon restarted](https://github.com/canonical/multipass/pull/4007)
- [Crashes when SSHFS callbacks outlived their owners](https://github.com/canonical/multipass/pull/3978)
- [Concurrent PowerShell calls hanging the daemon](https://github.com/canonical/multipass/pull/5291)
- [Linux child processes inheriting a blocked `SIGTERM` across `fork()`](https://github.com/canonical/multipass/pull/4237)
- [Multiple processes trying to commit the same JSON file](https://github.com/canonical/multipass/pull/4294)
- [Stale DHCP leases returning an IP on the wrong network](https://github.com/canonical/multipass/pull/5017)
- [A race between VM teardown and callback delivery in the HCS tests](https://github.com/canonical/multipass/pull/5003)
- [Regenerating gRPC certificates after an issuer mismatch](https://github.com/canonical/multipass/pull/4226)

</details>

</details>

<details class="mp-topic">
<summary data-out>multipass::testing()</summary>

I wanted to test the Windows backend I’d just written, so I built a [cross-platform end-to-end test framework](https://github.com/canonical/multipass/pull/4220) around the Multipass CLI. Then I started [testing upgrades](https://github.com/canonical/multipass/pull/4973).

If you suspend a VM today, upgrade Multipass tomorrow and try to resume it, do you get your machine back?

On one build, the answer was no.

A new base image for our snap had silently doubled the OVMF firmware size from 2 MB to 4 MB. QEMU refused to restore the saved block into a region twice its size.

The upgrade tests caught it immediately.

We started with 23 upgrade scenarios. One builds a branching snapshot tree, upgrades Multipass in place and restores each branch to check its files and resource settings. Others verify that mount ownership mappings survive and that cloud-init doesn’t decide to initialize an existing machine all over again.

We use the suite to verify releases on Linux, macOS and Windows.

[How my local VM ended up on Akamai’s network →](/engineering/local-vm-on-akamai/)

The Linux CLI suite took about 80 minutes per snap. Dividing it by file count wouldn’t help much. The mount and snapshot tests alone took 63% of that time.

I [split the suite across four parallel runners](https://github.com/canonical/multipass/pull/5626), using historical timings to decide which tests go where.

</details>

<details class="mp-topic">
<summary data-out>multipass::infrastructure()</summary>

When I joined Multipass, we maintained our own forks of most of our dependencies. That complicated setup for new engineers and made it harder to audit the versions and patches we shipped.

I proposed moving everything to vcpkg and migrated 11 dependencies myself. I wrote custom ports, overlays and triplets for reproducible builds on all three platforms. [Qt](https://github.com/canonical/multipass/pull/4530) and [libssh](https://github.com/canonical/multipass/pull/4614) were on the list. So was [QEMU](https://github.com/canonical/multipass/pull/4799).

The QEMU port I wrote applies our patches, links dependencies statically and strips out features we don’t use. Both snap and non-snap builds use our copy of QEMU regardless of what’s installed on the host.

Linking libssh statically [broke initialization on Windows](https://github.com/canonical/multipass/pull/4812). The library used to call `ssh_init()` from `DllMain`. No DLL, no `DllMain`. Linux and macOS kept working thanks to a compiler-specific constructor attribute. I made initialization explicit in both the daemon and the CLI.

One of the ports I wrote was for [out_ptr](https://github.com/canonical/multipass/pull/4900). After I [enabled C++23](https://github.com/canonical/multipass/pull/5462), I had the pleasure of [deleting it](https://github.com/canonical/multipass/pull/5463) in favor of `std::out_ptr`.

<details class="mp-more">
<summary data-out>Tooling and crash diagnostics</summary>

- [Finding candidates for designated initialization with LLVM’s AST](https://github.com/canonical/multipass/pull/5346)
- [Replacing Qt types with standard C++ in the VM image vault](https://github.com/canonical/multipass/pull/4741)
- [Moving snap builds to CMake presets](https://github.com/canonical/multipass/pull/4458)
- Collecting crash dumps in CI on [Linux](https://github.com/canonical/multipass/pull/3958) and [macOS](https://github.com/canonical/multipass/pull/4829)
- [Saving Windows debug symbols for postmortem debugging](https://github.com/canonical/multipass/pull/4915)

</details>

</details>

[View all my merged Multipass pull requests →](https://github.com/canonical/multipass/pulls?q=is%3Apr+is%3Amerged+author%3Axmkg)
