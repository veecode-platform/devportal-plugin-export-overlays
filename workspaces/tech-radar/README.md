# Tech Radar patch

`patches/1-proxy-addr-2.0.8.patch` raises `proxy-addr` from 2.0.7 to 2.0.8 (CVE-2026-90711) in `workspaces/tech-radar/yarn.lock`. Remove it when `source.json` moves to a ref whose lock resolves `proxy-addr` 2.0.8 or later.
