const languages = 'C++11–23, C, Python, C#, SQL';
const concurrency = 'Multithreading, synchronization, asynchronous I/O';
const systems = 'memory management, virtual memory, IPC, shared memory, reverse engineering';

export const cv = {
  role: 'Senior C++ Systems Engineer · Systems Architecture & Technical Leadership',
  summary: 'I specialize in systems programming, low-latency networking and performance engineering. At Canonical, I designed Multipass’s Windows backend. As Nettsi’s technical founder and Head of Engineering, I led a team of 30 and wrote the core of a production deep packet inspection engine. I co-authored CMake Best Practices.',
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
            'Independently specified, designed and built the Multipass backend for all Windows editions, including Home, using Microsoft’s Host Compute System (HCS), Host Compute Networking (HCN) and Virtual Disk APIs.',
            'Reverse engineered WSL to enable DHCP on VM networks using undocumented HCN flags. Implemented VM snapshots and migration from the previous Hyper-V backend.',
            'Built the CLI end-to-end testing framework and upgrade harness used to verify Linux, macOS and Windows releases. Wrote nearly all the upgrade tests. The initial suite covered 23 scenarios.',
            'Integrated the suite into CI where runners support nested virtualization. It caught a change in OVMF firmware size from 2 MB to 4 MB that prevented suspended VMs from resuming after an upgrade.',
            'Proposed and completed the migration of 11 dependencies to vcpkg, including QEMU, Qt and libssh. Replaced custom forks, submodules and FetchContent builds with ports, overlays and triplets to simplify onboarding and track dependencies for a software bill of materials (SBOM).',
            'Reduced CI test failures by 25% by fixing flaky tests across all three platforms.',
            'Interview and onboard engineers. Teach the team how to test and debug Multipass and its HCS backend.',
          ],
          tools: 'C++17/20/23, Python, CMake, gRPC, Qt, vcpkg, Hyper-V, QEMU, LXD, GTest, pytest',
        },
        {
          title: 'Sustaining Engineering', dates: 'Jun 2022 – Dec 2024',
          achievements: [
            'Resolved L3 escalations involving Ubuntu, Juju, MAAS and OpenStack (Nova, Neutron and Keystone), including kernel crashes and regional outages.',
            'Used kernel traces to isolate an XFS regression during PDF generation. Changing how MinIO stored metadata resolved the I/O spikes.',
            'Fixed an LDAP connection leak upstream in OpenStack Keystone. Backported fixes through Ubuntu’s Stable Release Update process.',
            'Co-developed hotkdump, expanding a colleague’s Linux kernel crash dump analyzer with debuginfod support, HTML reports and Snap packaging.',
            'Rewrote Searchkit’s timestamp search. A separate Hyperscan prototype for hotsos cut analysis time for one large diagnostic report from 36 minutes to under seven.',
          ],
          details: [
            'Served as the sole weekend escalation engineer on a monthly rotation. Investigated production incidents using kernel crash dumps, traces and large log files.',
            'Benchmarked the search backend against test fixtures and large customer reports. I also designed a domain-specific language to simplify hotsos diagnostic scenarios. Both remained prototypes.',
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
          'Reported directly to the CEO and made the final technical decisions on US$20 million in contracts. Designed the hiring process, interviewed 100+ candidates and built a team of 30 engineers and QA specialists.',
          'Defined technical requirements with stakeholders, designed the deep packet inspection engine and wrote its C++20 classifier core, dispatcher and plugin system.',
          'Reduced per-flow state by 72%, from 1,400 to 396 bytes, saving about 1 GB per million concurrent flows.',
          'Rewrote the packet preprocessor to handle 45 protocols and nested tunnels without per-packet heap allocation. It averaged 20 ns per packet, roughly 20× faster than the previous implementation.',
          'Built and ran the company’s IT infrastructure and CI/CD pipelines. Cut developer onboarding time by three weeks with shared CMake tooling.',
        ],
        details: [
          'Initially managed all technical staff directly. As the team grew, I hired software architects to manage smaller teams. Conducted performance reviews and made staffing decisions.',
        ],
        tools: 'C++20, DPDK, Hyperscan, Python, CMake, Conan, Docker, GitLab CI',
      }],
    },
    {
      company: 'Netaş Telekomünikasyon A.Ş.', location: 'İstanbul · On-site', anchor: 'netas',
      roles: [{
        title: 'Senior Product Development Engineer · Cyber Security', dates: 'Mar 2018 – Jan 2020',
        achievements: [
          'Built a zero-copy SIP stack and a stateful Boost.Asio proxy that translates between UDP and TLS. Implemented a double-mapped circular buffer with memfd_create and mmap so reads and writes stay contiguous across the wraparound boundary.',
          'Cut gateway startup time by three minutes by replacing the JVM-based Apache Ignite client with the native C++ thin client.',
          'Improved firewall performance 20× by tuning PostgreSQL queries, tables and indexes.',
          'Designed the licensing framework with RSA signatures and per-feature capacity limits. Built a messaging framework for C++ and Java and co-developed active-active redundancy.',
        ],
        tools: 'C++17, Boost.Asio, Linux, PostgreSQL, Protobuf, Apache Kafka, Apache Ignite, ZeroMQ',
      }],
    },
    {
      company: 'Industrial automation & independent contracting', location: 'İzmir', anchor: 'early-work',
      roles: [{
        title: 'Software & Embedded Systems Engineer', dates: '2017 – 2018',
        achievements: [
          'Built the parking management software used for years by the valet service at İzmir Adnan Menderes Airport.',
          'Prototyped a monitoring system for a hotel in Gaziemir. Wrote the Arduino PLC firmware and a C# desktop application to monitor HVAC, pumps, fire alarms, backup generators, water levels and utility meters.',
        ],
        details: ['Developed a 3-D Secure payment integration and a prototype for synchronizing MySQL and SQL Server on data changes.'],
        tools: 'C++, C#, WPF, MySQL, Arduino, Modbus, Ethernet',
      }],
    },
  ],
  projects: [
    { name: 'tdslite', role: 'Author', url: 'https://github.com/tdslite/tdslite', anchor: 'tdslite',
      description: 'Wrote a header-only C++11 driver for Microsoft SQL Server with no external dependencies. It implements TDS directly and streams rows through a fixed buffer on microcontrollers with 2 KB of RAM.' },
    { name: 'Independent MMORPG', role: 'Technical direction', url: '/engineering/',
      description: 'I design the Rust/wgpu engine, set performance targets and verify the results. AI agents write all the code. I directed a local Mesa optimization that cut runtime for 60 rendering tests by 72%, from 152 to 43 seconds with a warm cache.' },
    { name: 'Nexus', role: 'Author', url: 'https://github.com/madturks/nexus',
      description: 'Built a C++20 networking library for massively multiplayer games using MsQuic and FlatBuffers.' },
  ],
  publication: { title: 'CMake Best Practices', url: 'https://ieeexplore.ieee.org/document/10163528', credit: 'Co-author · Packt Publishing, 2022', description: 'A practical guide to writing maintainable build systems with modern CMake.' },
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
