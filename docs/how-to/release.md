# Release etch to the plugin marketplace

etch ships to the Engen-Tech plugin marketplace
(github.com/Engen-Tech/plugin-marketplace) from a release tag. This page is
for maintainers. It is not shipped with the plugin.

## Release a version

1. Set the new version in all three files. They must match:
   - `.claude-plugin/plugin.json` (`"version"`)
   - `.codex-plugin/plugin.json` (`"version"`)
   - `pyproject.toml` (`[project] version`)
2. Merge the change to `main` and push `main` to origin (Forgejo,
   `stackhouse/etch`).
3. Tag a commit that is on `main` and push the tag to origin:

   ```bash
   git tag -a etch--v<version> -m "etch <version>"
   git push origin etch--v<version>
   ```

The tag starts `.forgejo/workflows/release-marketplace.yml`. It runs
`scripts/release_marketplace.sh`, which checks the tag, builds the shipped
file set and commits `release: etch <version>` to the marketplace.

The workflow needs the Forgejo Actions secret `MARKETPLACE_TOKEN` in
`stackhouse/etch`.

## Dry run

Run the release on your machine without pushing anything:

```bash
scripts/release_marketplace.sh etch--v<version> --dry-run
```

The tag must exist locally and its commit must be on `origin/main`. The
script clones the marketplace read-only, makes the release commit in a temp
clone, prints the clone path and `git show --stat HEAD`, and stops. Add
`--marketplace <url>` to use another marketplace repo.

## When something goes wrong

- A failed run leaves the marketplace unchanged. Fix the cause, then re-run
  the job from the Actions page in Forgejo.
- A bad release is fixed with a new patch version and a new tag. Do not move
  or re-push an existing tag.
