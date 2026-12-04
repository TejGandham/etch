#!/usr/bin/env bash
# Release the etch plugin to the Engen-Tech plugin marketplace.
#
#   scripts/release_marketplace.sh etch--v<version> [--dry-run] [--marketplace <url>]
#
# Run from an etch checkout that has the tag and origin/main. Steps, as in
# the marketplace design "Release pipeline (product side)":
#   1. check the tag: a plugin of this repo, a MAJOR.MINOR.PATCH version,
#      a commit on origin/main, and .claude-plugin/plugin.json,
#      .codex-plugin/plugin.json and pyproject.toml [project] version all at
#      that version;
#   2. (steward only: run the suite at the tag; nothing to do here);
#   3. assemble the plugin folder at the tag: an explicit allowlist of
#      tracked paths, taken with git archive so no working-tree file leaks
#      in and nothing else of the repo ships (not etch's own catalog, the
#      Codex mirror under plugins/, web/, tests/, scripts/ or images/).
#      The MCP server starts with `uvx --from ${CLAUDE_PLUGIN_ROOT} etch`,
#      which builds from pyproject.toml, so etch.py, pyproject.toml and its
#      readme README.md must ship; README's doc links ship with it. No build
#      step. Removed: OS/editor junk;
#   4. no pi resources: the pi lists are empty;
#   5. hand all of it to scripts/publish_marketplace.py, which commits and
#      (without --dry-run) pushes.
# The token, if any, is read by the publisher from MARKETPLACE_TOKEN.
set -euo pipefail

PLUGINS="etch"
SOURCE="https://github.com/TejGandham/etch"
SHIPPED=(
  .claude-plugin/plugin.json
  .codex-plugin/plugin.json
  skills
  etch.py
  pyproject.toml
  README.md
  install.md
  how-it-works.md
  .env.example
  docs/how-to/claude-code.md
  docs/how-to/codex.md
)
SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

fail() { echo "release_marketplace: $*" >&2; exit 1; }

tag="${1:-}"
[ -n "$tag" ] || fail "usage: release_marketplace.sh etch--v<version> [--dry-run] [--marketplace <url>]"
shift
publish_args=()
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) publish_args+=(--dry-run); shift ;;
    --marketplace) [ $# -ge 2 ] || fail "--marketplace needs a URL"; publish_args+=(--marketplace "$2"); shift 2 ;;
    *) fail "unknown argument: $1" ;;
  esac
done

repo="$(git rev-parse --show-toplevel)"
cd "$repo"

# Step 1: check the tag.
case "$tag" in
  *--v*) plugin="${tag%%--v*}"; version="${tag#*--v}" ;;
  *) fail "tag $tag is not <plugin>--v<version>" ;;
esac
case " $PLUGINS " in
  *" $plugin "*) ;;
  *) fail "$plugin is not a plugin of this repo ($PLUGINS)" ;;
esac
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "version $version is not MAJOR.MINOR.PATCH"
commit="$(git rev-parse --verify --quiet "refs/tags/$tag^{commit}")" || fail "no tag $tag"
git merge-base --is-ancestor "$commit" origin/main || fail "$tag ($commit) is not on origin/main"
for path in .claude-plugin/plugin.json .codex-plugin/plugin.json; do
  git cat-file -e "$commit:$path" 2>/dev/null || fail "$path is missing at $tag"
  found="$(git show "$commit:$path" | python3 -c 'import json, sys; print(json.load(sys.stdin).get("version"))')"
  [ "$found" = "$version" ] || fail "$path at $tag says version $found, the tag says $version"
done
path="pyproject.toml"
git cat-file -e "$commit:$path" 2>/dev/null || fail "$path is missing at $tag"
# tomllib is Python 3.11+; the runner's python is unknown, so fall back to
# reading the version line of the [project] table.
found="$(git show "$commit:$path" | python3 -c '
import re, sys
text = sys.stdin.read()
try:
    import tomllib
except ImportError:
    tomllib = None
if tomllib is not None:
    print(tomllib.loads(text).get("project", {}).get("version"))
else:
    table = re.search(r"^\[project\][ \t]*$(.*?)(?=^\[|\Z)", text, re.M | re.S)
    line = table and re.search(r"^version\s*=\s*[\"\x27]([^\"\x27]*)[\"\x27]", table.group(1), re.M)
    print(line.group(1) if line else None)
')"
[ "$found" = "$version" ] || fail "$path at $tag says [project] version $found, the tag says $version"
echo "tag $tag: $plugin $version at $commit"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Step 3: the shipped set, the allowlist above.
for path in "${SHIPPED[@]}"; do
  git cat-file -e "$commit:$path" 2>/dev/null || fail "$path is missing at $tag"
done
folder="$work/$plugin"
mkdir "$folder"
git archive "$commit" -- "${SHIPPED[@]}" | tar -x -C "$folder"
find "$folder" \( -name .DS_Store -o -name Thumbs.db -o -name '*.swp' -o -name '*.swo' \
  -o -name '*~' -o -name '*.orig' -o -name '*.rej' \) -exec rm -rf {} +

# No symlinks: the publisher's copy would follow them and ship whatever
# they point at. Checked on dry runs too.
links="$(cd "$folder" && find . -type l | sed 's|^\./||' | LC_ALL=C sort)"
if [ -n "$links" ]; then
  {
    echo "release_marketplace: symlinks are not allowed in the shipped set at $tag:"
    while IFS= read -r link; do echo "  $link"; done <<<"$links"
  } >&2
  exit 1
fi

# Step 4 and 5: publish. No pi resources.
python3 "$SCRIPTS_DIR/publish_marketplace.py" \
  --name "$plugin" --version "$version" --source "$SOURCE" \
  --tag "$tag" --commit "$commit" --folder "$folder" --pi '{}' \
  ${publish_args[@]+"${publish_args[@]}"}
