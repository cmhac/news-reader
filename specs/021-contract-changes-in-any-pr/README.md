# Data definition changes allowed in any pull request

## In short

Drops the rule that changes to the shared data definitions must go through their own separate feature, and replaces it with automatic checks on the change itself.

## What problem this solves

Since 007, any change to the shared data definitions or database tables had to be made in a dedicated feature, enforced by a check on the branch name. In practice small fixes such as 020 needed awkward exceptions, and Chris decided the extra feature added no safety.

## What changes

The project rules, the agent instructions and two agent guides now say a feature changes the data definitions in its own pull request. The branch-name guard is gone. In its place: every public database table must have a data definition, any database change must come with a database test, and the overall check result lists the data-definition files a pull request changes so Chris sees them. All the existing correctness checks stay.

## Where it fits

Changes the rules from 007 and the checks from 002. Every later feature that touches data relies on it.

## Status

Shipped Dec 9, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [007-data-contract](../007-data-contract/)
- Related: [020-sender-address-tagging](../020-sender-address-tagging/)
- Related: [002-ci-checks](../002-ci-checks/)
