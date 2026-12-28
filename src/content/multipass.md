---
fn: multipass
at: 0x402b00
size: 0x1740
note: Canonical · December 2024–present
tags: [C++23, Hyper-V, HCS, HCN, QEMU, DNS, SSH, vcpkg]
link: https://github.com/canonical/multipass
---

Multipass runs Ubuntu VMs on Linux, macOS and Windows. I work on the daemon, networking, the build system and release tests.

<h3 class="mp-symbol" data-out>multipass::virtualization()</h3>

My first assignment was to get Multipass running on Windows Home so we could eventually drop VirtualBox. That was the entire spec.

A month in, I had a working prototype and about 80% of the core code. The remaining 20% took four months.

I ended up reverse engineering WSL just to get a VM an IP address. Almost every example I could find for Microsoft’s Host Compute System (HCS) dealt with containers. The Host Compute Networking (HCN) flags for DHCP were undocumented. WSL knew how to do it, but Microsoft hadn’t open-sourced it yet.

I implemented [virtual disk snapshots](https://github.com/canonical/multipass/pull/4722) to match Hyper-V’s behavior. I also wrote the [migration code for the old Hyper-V backend](https://github.com/canonical/multipass/pull/5160). It copies your stopped VM to HCS and leaves the original intact in case you need to roll back.

The [HCS backend I designed and built for Multipass 1.17](https://github.com/canonical/multipass/pull/4080) supports every Multipass feature on all editions of Windows.

<h4 class="mp-subheading" data-out>VM hostnames on Windows</h4>

I wanted to SSH into [devbox.multipass.local](https://github.com/canonical/multipass/pull/5569) without looking up its IP address. I wrote an [authoritative DNS server](https://github.com/canonical/multipass/pull/5566) and used the [Windows Name Resolution Policy Table](https://github.com/canonical/multipass/pull/5567) to direct queries to it. I also [configured DNS on the virtual networks](https://github.com/canonical/multipass/pull/5568).

<h4 class="mp-subheading" data-out>VM boot time</h4>

We’d attached a virtual serial port for troubleshooting. Linux was printing kernel messages to it at 9,600 baud. [Removing the port cut about 50 seconds off boot time](https://github.com/canonical/multipass/pull/5222).

<details class="mp-topic">
<summary data-out>multipass::reliability()</summary>

We once shipped a version of QEMU that could segfault looking for a comma.

This was Multipass 1.16.4 for macOS. I traced the crash to [a missing `#include <string.h>`](https://github.com/canonical/multipass/pull/5348) in QEMU’s build system. The check found `strchrnul` in the SDK but missed the availability annotation in the header. On macOS versions older than 15.4, the weakly linked symbol resolved to a null pointer.

I forced the build to include the header. The check failed, so QEMU used its own implementation. I didn’t have to patch QEMU. I also made [unguarded calls to newer macOS APIs a build error](https://github.com/canonical/multipass/pull/5343) across Multipass and our vcpkg dependencies.

<h4 class="mp-subheading" data-out>SSH timeouts</h4>

Multipass had an SSH timeout of infinity. That made sense for SSHFS. You wouldn’t want a mount to disappear just because it was idle. Unfortunately, authentication and remote commands could wait forever too.

I [decoupled SFTP polling from the session timeout](https://github.com/canonical/multipass/pull/5238). Idle SSHFS mounts now send keepalives every 30 seconds, and established SSH sessions have a ten-second timeout.

I also [moved mount ownership into each VM object](https://github.com/canonical/multipass/pull/5588) so the daemon could drop its duplicate map of mount handlers.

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

To test the Windows backend, I built an [end-to-end test framework](https://github.com/canonical/multipass/pull/4220) around the Multipass CLI. We now use it to verify releases on Linux, macOS and Windows.

One of my [upgrade tests](https://github.com/canonical/multipass/pull/4973) suspends a VM, upgrades Multipass and tries to resume the VM. It caught a problem as soon as we changed the base image for our snap. The OVMF firmware had doubled from 2 MB to 4 MB. QEMU refused to restore the saved block into a region twice its size.

The first suite covered 23 upgrade scenarios. One builds a tree of snapshots, upgrades Multipass in place and restores each branch to check its files and resource settings. Others check that mount ownership mappings survive and that cloud-init leaves existing machines alone.

[How my local VM ended up on Akamai’s network →](/engineering/local-vm-on-akamai/)

The Linux CLI suite took about 80 minutes per snap. Mount and snapshot tests accounted for 63% of that time, so I used previous run times to [divide the work among four runners](https://github.com/canonical/multipass/pull/5626).

</details>

<details class="mp-topic">
<summary data-out>multipass::infrastructure()</summary>

When I joined Multipass, we maintained forks of most of our dependencies. That complicated the first build for new engineers and made it hard to audit the versions and patches we shipped.

I proposed moving to vcpkg and migrated 11 dependencies, including [Qt](https://github.com/canonical/multipass/pull/4530), [libssh](https://github.com/canonical/multipass/pull/4614) and [QEMU](https://github.com/canonical/multipass/pull/4799). I wrote custom ports, overlays and triplets to make builds reproducible across all three platforms.

My QEMU port applies our patches, links dependencies statically and omits features we don’t use. Both snap and non-snap builds use that copy regardless of what’s installed on the host.

Linking libssh statically [broke initialization on Windows](https://github.com/canonical/multipass/pull/4812). The library used to call `ssh_init()` from `DllMain`. No DLL, no `DllMain`. Linux and macOS kept working thanks to a compiler-specific constructor attribute. I made initialization explicit in both the daemon and the CLI.

I also wrote a port for [out_ptr](https://github.com/canonical/multipass/pull/4900). Once I [enabled C++23](https://github.com/canonical/multipass/pull/5462), I had the pleasure of [deleting it](https://github.com/canonical/multipass/pull/5463) in favor of `std::out_ptr`.

<details class="mp-more">
<summary data-out>Tooling and crash diagnostics</summary>

- [Finding candidates for designated initialization with LLVM’s AST](https://github.com/canonical/multipass/pull/5346)
- [Replacing Qt types with standard C++ in the VM image vault](https://github.com/canonical/multipass/pull/4741)
- [Moving snap builds to CMake presets](https://github.com/canonical/multipass/pull/4458)
- Collecting crash dumps in CI on [Linux](https://github.com/canonical/multipass/pull/3958) and [macOS](https://github.com/canonical/multipass/pull/4829)
- [Saving Windows debug symbols for postmortem debugging](https://github.com/canonical/multipass/pull/4915)

</details>

</details>

[All my merged Multipass pull requests →](https://github.com/canonical/multipass/pulls?q=is%3Apr+is%3Amerged+author%3Axmkg)
