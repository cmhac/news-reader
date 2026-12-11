# A ready-to-work cloud machine for this repo

## In short

The repo now describes its own development machine, so GitHub Codespaces can start a cloud computer with every tool installed and the project ready to run, in about the time it takes to open a browser tab.

## What problem this solves

Working on the project used to mean installing Node, Python, the database tools, a test browser and more, at the exact versions the automated checks use, before typing a line. Chris wanted to be able to open a fresh machine from GitHub and start right away, from any computer.

## What changes

A `.devcontainer` folder holds the machine's recipe: the same tool versions the automated checks use, Docker for the local database, a browser for the screen tests, the GitHub command line and Claude Code. Setting up the machine also installs the project's code checks that run on every commit, and stops with an error if they're missing. A new check makes sure the recipe's versions keep matching the rest of the repo. GitHub can also build the machine ahead of time ("prebuilds"), which Chris turns on once in the repository settings, following `docs/setup/codespaces.md`. That page also explains the costs: the machine needs 4 cores, and prebuilds use storage.

## Where it fits

Developer tooling, outside the app itself. It uses the checks from 002 and 003 and the local database setup from 004. It leaves out the tools for building the phone and desktop apps (027), which run in the automated checks or on a Mac.

## Status

Ready for review (pull request 71).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Setup guide for Codespaces](../../docs/setup/codespaces.md)
- Related: [002-ci-checks](../002-ci-checks/)
- Related: [004-environments-and-release](../004-environments-and-release/)
- Related: [027-native-shells](../027-native-shells/)
