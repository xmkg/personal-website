---
fn: multipass
at: 0x403800
size: 0x800
note: "Windows backend: headline feature of 1.17"
tags: [C++, Host Compute System, vcpkg, end-to-end tests]
link: https://github.com/canonical/multipass
---

Multipass is Canonical's tool for spinning up Ubuntu VMs on any desktop with a single command.

I designed and built its new [Windows backend](https://github.com/canonical/multipass/releases/tag/v1.17.0#new-host-compute-system-hcs-driver-on-windows) on Microsoft's Host Compute System APIs, from the API wrappers to snapshots and a [migration path for existing Hyper-V users](https://canonical.com/multipass/docs/stable/how-to-guides/customise-multipass/migrate-from-hyperv-to-hcs-on-windows/).

Besides that: I moved the build to vcpkg, laid the groundwork for the CLI end-to-end tests and the upgrade test harness, fixed a long tail of daemon crashes and flaky tests across Windows, Linux and macOS, and keep pulling the codebase towards modern C++.
