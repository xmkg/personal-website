const languages = 'C++11–23, C, Python, C#, SQL';
const concurrency = 'Multithreading, synchronization, asynchronous I/O';
const systems = 'memory management, virtual memory, IPC, shared memory, reverse engineering';

export const cv = {
  role: 'Senior C++ Systems Engineer',
  summary: 'I work on virtualization and low-latency networking in C++. At Canonical, I designed and built the Windows backend for Multipass. As Nettsi’s technical founder and Head of Engineering, I led a team of 30 and wrote the core of our production deep packet inspection engine. I co-authored CMake Best Practices.',
  contacts: [
    ['mustafagilor@gmail.com', 'mailto:mustafagilor@gmail.com'],
    ['github.com/xmkg', 'https://github.com/xmkg'],
    ['LinkedIn', 'https://www.linkedin.com/in/mustafakemalgilor/'],
  ],
  jobs: [
    {
      company: 'Canonical', location: 'Urla, İzmir · Remote', anchor: 'multipass',
      tenure: { title: 'Software Engineer', dates: 'Jun 2022 – Present' },
      roles: [
        {
          title: 'Multipass · Desktop Engineering', dates: 'Dec 2024 – Present',
          achievements: [
            'Independently specified, designed and built a Multipass backend for every Windows edition, including Home. Used Microsoft’s Host Compute System (HCS), Host Compute Networking (HCN) and Virtual Disk APIs.',
            'Reverse engineered WSL to find the undocumented HCN flags that enable DHCP. Implemented snapshots and a migration path from Hyper-V that preserves the original VM.',
            'Built the end-to-end CLI and upgrade test frameworks for Linux, macOS and Windows releases. Wrote nearly all the upgrade tests, starting with a suite of 23 scenarios.',
            'Added the suite to CI on runners with nested virtualization. The tests caught a firmware change that prevented suspended VMs from resuming after an upgrade. The OVMF image had grown from 2 MB to 4 MB.',
            'Proposed the move to vcpkg and migrated 11 dependencies, including QEMU, Qt and libssh. Replaced forks, submodules and FetchContent builds with ports, overlays and triplets to simplify setup and track dependencies for the software bill of materials (SBOM).',
            'Fixed flaky tests across all three platforms, cutting CI test failures by 25%.',
            'Interview candidates and train engineers to test and debug Multipass and its HCS backend.',
          ],
          tools: 'C++17/20/23, Python, CMake, gRPC, Qt, vcpkg, Hyper-V, QEMU, LXD, GTest, pytest',
        },
        {
          title: 'Sustaining Engineering', dates: 'Jun 2022 – Dec 2024',
          achievements: [
            'Handled L3 escalations for Ubuntu, Juju, MAAS and OpenStack (Nova, Neutron and Keystone). Resolved kernel crashes and regional outages.',
            'Traced I/O spikes during PDF generation to an XFS regression. Changing how MinIO stored metadata stopped the spikes.',
            'Fixed an LDAP connection leak upstream in OpenStack Keystone. Backported fixes through Ubuntu’s Stable Release Update process.',
            'Co-developed hotkdump, a Linux kernel crash dump analyzer. Added debuginfod support, HTML reports and Snap packaging to a colleague’s prototype.',
            'Rewrote Searchkit’s timestamp search. In a separate hotsos prototype, Hyperscan cut analysis time for one large diagnostic report from 36 minutes to under seven.',
          ],
          details: [
            'Covered weekend escalations solo on a monthly rotation. Investigated incidents using kernel crash dumps, traces and logs.',
            'Benchmarked the experimental search backend on test fixtures and large customer reports. Also prototyped a domain-specific language for writing hotsos diagnostic scenarios.',
          ],
          tools: 'Python, GDB, kdump, Valgrind, strace, BPF, Wireshark, dpkg, quilt',
        },
      ],
    },
    {
      company: 'Nettsi Bilişim Teknoloji A.Ş.', location: 'İstanbul · Hybrid', anchor: 'nettsi',
      roles: [{
        title: 'Technical Founder & Head of Engineering', dates: 'Jan 2020 – Jun 2022',
        achievements: [
          'Reported to the CEO and made the final technical decisions on US$20 million in contracts. Designed the hiring process, interviewed over 100 candidates and built a team of 30 engineers and QA specialists.',
          'Defined requirements with stakeholders and designed the deep packet inspection engine. Wrote its C++20 classifier core, dispatcher and plugin system.',
          'Reduced per-flow state by 72%, from 1,400 to 396 bytes, saving about 1 GB per million concurrent flows.',
          'Rewrote the packet preprocessor to handle 45 protocols and nested tunnels without per-packet heap allocation. In benchmarks it averaged 20 ns per packet, about 20× faster than the previous version.',
          'Cut three weeks from developer onboarding with shared CMake tools. Built and ran the company’s IT infrastructure and CI/CD pipelines.',
        ],
        details: [
          'Managed all technical staff directly at first, then hired software architects to lead smaller teams. Conducted performance reviews and made staffing decisions.',
        ],
        tools: 'C++20, DPDK, Hyperscan, Python, CMake, Conan, Docker, GitLab CI',
      }],
    },
    {
      company: 'Netaş Telekomünikasyon A.Ş.', location: 'İstanbul · On-site', anchor: 'netas',
      roles: [{
        title: 'Senior Product Development Engineer · Cyber Security', dates: 'Mar 2018 – Jan 2020',
        achievements: [
          'Built a zero-copy SIP stack and a stateful Boost.Asio proxy that translates SIP between UDP and TLS. Used memfd_create and mmap to map the circular buffer twice so reads and writes stay contiguous across its end.',
          'Replaced Apache Ignite’s JVM-based client with its native C++ thin client, cutting three minutes off gateway startup.',
          'Improved firewall performance 20× by tuning PostgreSQL queries, tables and indexes.',
          'Designed the licensing system with RSA signatures and per-feature capacity limits. Built a messaging framework for C++ and Java and helped implement active-active redundancy.',
        ],
        tools: 'C++17, Boost.Asio, Linux, PostgreSQL, Protobuf, Apache Kafka, Apache Ignite, ZeroMQ',
      }],
    },
    {
      company: 'Industrial automation & independent contracting', location: 'İzmir', anchor: 'early-work',
      roles: [{
        title: 'Software & Embedded Systems Engineer', dates: '2017 – 2018',
        achievements: [
          'Wrote the parking software that the valet service at İzmir Adnan Menderes Airport used for years.',
          'Prototyped a monitoring system for a hotel in Gaziemir. Wrote Arduino PLC firmware and a C# desktop app to monitor HVAC, pumps, fire alarms, backup generators, water levels and utility meters.',
        ],
        details: ['Integrated 3-D Secure payments and prototyped a tool to synchronize MySQL and SQL Server whenever data changed.'],
        tools: 'C++, C#, WPF, MySQL, Arduino, Modbus, Ethernet',
      }],
    },
  ],
  projects: [
    { name: 'tdslite', role: 'Author', url: 'https://github.com/tdslite/tdslite', anchor: 'tdslite',
      description: 'Wrote a header-only C++11 driver for Microsoft SQL Server with no external dependencies. It implements TDS and streams rows through a fixed buffer on microcontrollers with 2 KB of RAM.' },
    { name: 'Independent MMORPG', role: 'Technical direction', url: '/engineering/',
      description: 'I design the Rust engine and its wgpu renderer, set performance targets and verify the results. AI agents write all the code. Under my direction they patched our local copy of Mesa to cache shader stages. With a warm cache, this cut the time for 60 rendering tests by 72%, from 152 to 43 seconds.' },
    { name: 'Nexus', role: 'Author', url: 'https://github.com/madturks/nexus',
      description: 'Built a C++20 networking library for massively multiplayer games using MsQuic and FlatBuffers.' },
  ],
  publication: { title: 'CMake Best Practices', url: 'https://ieeexplore.ieee.org/document/10163528', credit: 'Co-author · Packt Publishing, 2022', description: 'How to write and maintain build systems with modern CMake.' },
  education: { school: 'Cyprus International University', dates: 'Sep 2012 – Feb 2017', degree: 'BSc in Computer Engineering · Honour Student · CGPA 3.33/4.00' },
  // The optional third column replaces the row in print. A null value merges it into another row.
  skills: [
    ['Languages', languages, ['Programming', `${languages} · ${concurrency}`]],
    ['C++', 'Template metaprogramming, compile-time programming, zero-cost abstractions, custom allocators'],
    ['Systems', `Linux and Windows internals, ${systems}`, ['Systems', `Linux/Windows internals, ${systems}`]],
    ['Concurrency', concurrency, null],
    ['Performance', 'Low-latency systems, cache-aware programming, zero-copy I/O, allocation-free programming, profiling, benchmarking',
      ['Performance', 'Low latency, cache-aware programming, zero-copy I/O, allocation-free code, profiling, benchmarking']],
    ['Networking', 'Network protocol design, TCP/IP, UDP, TLS, SIP, DNS, QUIC, DPI, DPDK, Boost.Asio, Hyperscan'],
    ['Virtualization', 'Hyper-V, HCS, HCN, QEMU, LXD, virtual networking'],
    ['Diagnostics', 'GDB, perf, ftrace, BPF, Valgrind, strace, Wireshark, kernel crash dump analysis'],
    ['Build & testing', 'CMake, Meson, Conan, vcpkg, GoogleTest, pytest, CI/CD, cross-platform testing'],
    ['Data & messaging', 'SQL Server, PostgreSQL, MySQL, Redis, Protobuf, FlatBuffers, Kafka, ZeroMQ'],
    ['Spoken languages', 'Turkish (native), English (C2)'],
    ['Interests', 'Indie MMORPG design, role-playing games, homebrewing, gravel cycling and sim racing'],
  ] as const,
};
