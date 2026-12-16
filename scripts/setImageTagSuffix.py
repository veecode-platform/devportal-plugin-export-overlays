#!/usr/bin/env python3
"""Set the product version that every plugin image tag carries.

    python3 scripts/setImageTagSuffix.py -4.0.0-rc.2

Writes imageTagSuffix in versions.json and rewrites the dynamicArtifact of every Package
in an active workspace to bs_<backstage><suffix>__<plugin version>. Run it once per
release candidate and per release, and commit the result: a published tag is never
written again, so each publication needs its own suffix.

--check changes nothing and exits 1 when a file would change.
"""

import argparse
import json
import re
import sys
from pathlib import Path

from plugin_utils import IMAGE_TAG_SUFFIX_RE


def retag(text: str, suffix: str) -> str:
    """The dynamicArtifact line of a Package, with the suffix between Backstage and plugin version."""
    return re.sub(
        r"^(\s*dynamicArtifact:\s*[\"']?oci://quay\.io/veecode/[^:@!\s]+:bs_\d+\.\d+\.\d+)[^_!@\s\"']*__",
        lambda m: f"{m.group(1)}{suffix}__",
        text,
        flags=re.MULTILINE,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("suffix", nargs="?", help="e.g. -4.0.0-rc.2; default: the one in versions.json")
    parser.add_argument("-d", "--overlays-dir", default=".")
    parser.add_argument("--check", action="store_true")
    # A suffix starts with a hyphen, which argparse would take for an option.
    argv = [f" {a}" if re.match(r"^-\d", a) else a for a in sys.argv[1:]]
    args = parser.parse_args(argv)

    root = Path(args.overlays_dir)
    versions_file = root / "versions.json"
    versions = json.loads(versions_file.read_text(encoding="utf-8"))
    suffix = args.suffix.strip() if args.suffix is not None else versions.get("imageTagSuffix", "")
    if not IMAGE_TAG_SUFFIX_RE.match(suffix):
        parser.error(f"invalid suffix {suffix!r}: expected a hyphen and the product version")

    changes: dict[Path, str] = {}
    if versions.get("imageTagSuffix", "") != suffix:
        versions["imageTagSuffix"] = suffix
        changes[versions_file] = json.dumps(versions, indent=4) + "\n"
    for path in sorted(root.glob("workspaces/*/metadata/*.yaml")):
        if not (path.parent.parent / "plugins-list.yaml").exists():
            continue
        text = path.read_text(encoding="utf-8")
        new = retag(text, suffix)
        if new != text:
            changes[path] = new

    for path, text in changes.items():
        print(path.relative_to(root))
        if not args.check:
            path.write_text(text, encoding="utf-8")
    print(f"{len(changes)} file(s) {'would change' if args.check else 'changed'}; suffix {suffix!r}")
    return 1 if args.check and changes else 0


if __name__ == "__main__":
    sys.exit(main())
