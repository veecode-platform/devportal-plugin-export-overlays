"""The tag convention of the 4.x images, on the functions and on this repository's own files.

The 3.x line publishes bs_<backstage>__<plugin version> to the same quay.io/veecode
repositories. These tests fail before a 4.x publication can write or read one of those tags.
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
import yaml

from bootstrapPluginBuilds import construct_registry_reference, get_outdated_workspaces
from generatePluginBuildInfo import resolve_fallback_tag
from plugin_utils import (
    build_workspace_mappings,
    read_external_images,
    read_image_tag_suffix,
    read_plugins_list,
)
from setImageTagSuffix import retag

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
VERSIONS = json.loads((REPO_ROOT / "versions.json").read_text(encoding="utf-8"))
ACTIVE = sorted(p.parent for p in (REPO_ROOT / "workspaces").glob("*/plugins-list.yaml"))
PACKAGES = [
    (path, yaml.safe_load(path.read_text(encoding="utf-8")))
    for workspace in ACTIVE
    for path in sorted(workspace.glob("metadata/*.yaml"))
]


def reference(suffix=""):
    return construct_registry_reference(
        "quay.io/veecode", "plugin-a", "1.2.3", "1.54.9", "", "", suffix
    )


def test_suffix_sits_between_backstage_and_plugin_version():
    assert reference("-4.0.0-rc.1") == "quay.io/veecode/plugin-a:bs_1.54.9-4.0.0-rc.1__1.2.3"


def test_without_suffix_the_tag_is_the_3x_one():
    assert reference() == "quay.io/veecode/plugin-a:bs_1.54.9__1.2.3"


def test_fallback_never_leaves_the_suffix(monkeypatch):
    """A missing 4.x image must not fall back to a 3.x one of the same repository."""
    asked = []

    def list_tags(registry, repository, prefix, auth, headers):
        asked.append(prefix)
        return [t for t in ["bs_1.54.9__1.2.2", "bs_1.54.9__1.2.3"] if t.startswith(prefix)]

    monkeypatch.setattr("generatePluginBuildInfo.list_tags_with_prefix", list_tags)
    assert resolve_fallback_tag(reference("-4.0.0-rc.1")) is None
    assert asked == ["bs_1.54.9-4.0.0-rc.1__"]


@pytest.mark.parametrize("before", ["bs_1.54.9__1.2.3", "bs_1.54.9-4.0.0-rc.1__1.2.3"])
def test_retag_replaces_the_suffix_and_keeps_the_rest(before):
    line = "  dynamicArtifact: oci://quay.io/veecode/plugin-a:{}!plugin-a\n  version: 1.2.3\n"
    assert retag(line.format(before), "-4.0.0") == line.format("bs_1.54.9-4.0.0__1.2.3")


@pytest.mark.parametrize("suffix", ["4.0.0", "-4.0.0__1", "-", "-4.0.0 x"])
def test_invalid_suffix_is_refused(tmp_path, suffix):
    (tmp_path / "versions.json").write_text(json.dumps({"imageTagSuffix": suffix}))
    with pytest.raises(ValueError, match="imageTagSuffix"):
        read_image_tag_suffix(tmp_path)


def test_external_image_needs_a_digest(tmp_path):
    (tmp_path / "external-images.yaml").write_text('images:\n  "@a/b": registry.example/a/b:1.0\n')
    with pytest.raises(ValueError, match="not pinned by digest"):
        read_external_images(tmp_path)


def test_script_accepts_a_suffix_that_starts_with_a_hyphen(tmp_path):
    shutil.copy(REPO_ROOT / "versions.json", tmp_path)
    result = subprocess.run(
        [sys.executable, str(REPO_ROOT / "scripts/setImageTagSuffix.py"), "-4.0.0-rc.9", "-d", str(tmp_path)],
        capture_output=True, text=True,
    )
    assert result.returncode == 0, result.stderr
    assert read_image_tag_suffix(tmp_path) == "-4.0.0-rc.9"


# This repository


def test_this_branch_publishes_under_a_4x_suffix():
    assert read_image_tag_suffix(REPO_ROOT).startswith("-4.")


def test_every_active_package_points_at_its_own_suffixed_tag():
    prefix = f"bs_{VERSIONS['backstage']}{VERSIONS['imageTagSuffix']}__"
    wrong = []
    for path, package in PACKAGES:
        spec = package["spec"]
        tag = spec["dynamicArtifact"].split("!")[0].rpartition(":")[2]
        if tag != f"{prefix}{spec['version']}":
            wrong.append(f"{path.relative_to(REPO_ROOT)}: {tag}")
    assert wrong == []


def test_no_active_workspace_would_publish_under_next():
    """The exporter gives next__<version>, without the suffix, to another Backstage minor."""
    assert get_outdated_workspaces(ACTIVE, VERSIONS["backstage"]) == {}


def test_every_active_package_is_in_its_plugins_list():
    """filterCatalogByAllowlist.py drops from the index a Package it cannot pair with a plugin."""
    mappings = build_workspace_mappings(REPO_ROOT)
    allowed = {
        f"{workspace.name}/{path}" for workspace in ACTIVE for path in read_plugins_list(workspace)
    }
    paired = {mappings.ws_path_to_npm[p] for p in allowed if p in mappings.ws_path_to_npm}
    missing = [
        str(path.relative_to(REPO_ROOT))
        for path, package in PACKAGES
        if package["spec"]["packageName"] not in paired
    ]
    assert missing == []


def test_every_listed_package_belongs_to_an_active_workspace():
    listed = yaml.safe_load((REPO_ROOT / "default.packages.yaml").read_text(encoding="utf-8"))
    names = [e["package"] for group in listed["packages"].values() for e in group]
    active = {package["spec"]["packageName"] for _, package in PACKAGES}
    assert sorted(set(names) - active) == []
    assert len(names) == len(set(names))
