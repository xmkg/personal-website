#!/usr/bin/env python3
"""Run with Python 3.6+ to reproduce two short rewrites of hosts.ics.

Both examples use synthetic records and a temporary file. No Windows
services, network access or administrator privileges are needed.
"""
from tempfile import TemporaryFile


def table(records):
    # Only the length of the original header matters for the offsets.
    header = b"#".ljust(372) + b"\r\n"
    return header + b"".join(line.encode("ascii") + b"\r\n" for line in records)


def rewrite(old, new):
    with TemporaryFile() as file:
        file.write(old)
        file.seek(0)
        file.write(new)
        # Uncomment the next line to discard the stale bytes.
        # file.truncate()
        file.seek(len(new))
        tail = file.read()
    print(f"{len(old)} -> {len(new)} bytes written. Left over: {tail!r}")


if __name__ == "__main__":
    records = [
        "172.26.240.1 test-router-main.mshome.net # 2026 7 4 16 13 37 7 134",
        "172.26.247.66 test-node.mshome.net # 2026 7 4 16 11 23 50 112",
        "172.26.254.244 test-host.mshome.net # 2026 7 4 16 13 28 18 163",
        "172.26.243.178 test-cloud-vm.mshome.net # 2026 7 4 16 13 28 18 191",
    ]

    # Three seconds fields and one milliseconds field shrink by five bytes total.
    shorter = [
        records[0],
        records[1].replace("50 112", "5 7"),
        records[2].replace("18 163", "7 163"),
        records[3].replace("18 191", "8 191"),
    ]
    rewrite(table(records), table(shorter))

    # In this separate reconstruction the fifth record starts at offset 629.
    # Two extra digits in the first four records overwrite just the leading 17.
    old = shorter.copy()
    old[0] = old[0].replace("test-router-main", "test-router-a")
    new = old.copy()
    old.append("172.20.21.142 upg-clone.mshome.net # 2026 7 2 7 19 16 8 771")
    new[1] = new[1].replace("23 5 7", "23 50 7")
    new[2] = new[2].replace("28 7 163", "28 57 163")
    rewrite(table(old), table(new))
