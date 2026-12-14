# Security and privacy

Only the files explicitly listed in tools/release.py belong in a review archive.
The archive builder rejects links, non-text inputs and common personal identifiers,
credentials and local paths. Automated checks cannot identify every business
secret. Review all diffs and generated archives manually before sharing.

Never add plant layouts, traces, real task times, model checkpoints, provider
responses, credentials, identifying metadata or private simulator code. Use
synthetic fixtures for tests. Even aggregate costs may be sensitive. Obtain
authorization before sending any feedback to a model provider. Do not run
model-generated code without review and isolation.

Report suspected exposures through a private channel to the maintainer or
the anonymous review system. Do not post sensitive excerpts in public issues.
Revoke exposed credentials and inspect prior releases before republishing.
