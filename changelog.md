# Changelog

All notable changes to localenv-cli are documented here.

## [1.1.4] - 2026-03-31

Added `.npmignore` to clean up what gets shipped to npm — excludes development files, local config, and anything that doesn't belong in the published package.

## [1.1.3] - 2026-03-31

Fixed the update nudge. The version check was firing in the background without being awaited, so the prompt would either never show or flash and continue before you could respond. It now waits for the check to complete before prompting.

## [1.1.2] - 2026-03-31

First version with a proper git history. Functionally the same as 1.1.1.

## [1.1.1] - 2026-03-25

Fixed the CLI so it actually works end to end — init, stack detection, config generation, and start all functioning correctly.

## [1.1.0] - 2026-03-25

Internal cleanup and stability improvements after the initial release.

## [1.0.2] - 2025-03-10

Patch fixes following initial publish.

## [1.0.1] - 2025-03-10

Patch fixes following initial publish.

## [1.0.0] - 2025-03-10

Initial release. Did not work correctly — do not use.