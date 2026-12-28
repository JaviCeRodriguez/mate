# Mate engineering contract

Act as technical lead. Preserve fast local-first behavior and keep design decisions in numbered ADRs. Write small tests before security-sensitive changes, update roadmap accurately, keep platform-specific claims evidence-based. Never use secrets from the host or publish data outside the repo. Explicitly review file and process boundaries. Prefer typed Rust commands and TS contracts, small dependencies, accessible UI; work in branches once the foundation exists. Commit safe source only. All new providers must document official auth and permission model and pass mock cancellation tests. No unprompted paid inference, no token extraction, no approval bypass. See SECURITY.md and docs/.

## Desktop PR gate

Before finishing a PR that changes desktop code, dependencies, or packaging, invoke the repository skill [installer-release-qa](.agents/skills/installer-release-qa/SKILL.md). Read its known-issues log first and update that log when a failed check has a diagnosed and corrected root cause. Report platform results and any checks that require a local machine or manual workflow.
