# Catching text boxes the keyboard covers

## In short

An automatic test that opens every text box in the app with a pretend phone keyboard and fails if the keyboard would hide one.

## What problem this solves

On a phone, the keyboard once covered the results while searching for a topic. That was fixed (spec 132), but only a few screens had tests, so another text box could break the same way without anyone noticing.

## What changes

Nothing changes for people using the app. For people working on it, the test runs before their code is sent to GitHub (a "push") and again on GitHub's test machines, whenever the app's screens change. It also fails when someone adds a text box and forgets to add it to the test.

Browser tests like this normally run only on GitHub, so the project's rulebook needs one short exception, which Chris has to approve.

## Where it fits

It builds on the keyboard fix in [spec 132](../132-keyboard-safe-popups/spec.md) and reuses its pretend keyboard. A real phone can still behave differently, so trying one by hand remains worthwhile.

## Status

In progress. The check runs on GitHub; running it before a push waits for approval of the rulebook exception.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [The keyboard fix it protects](../132-keyboard-safe-popups/README.md)
