# Publishing with a private email

Use the noreply address shown in [GitHub email settings](https://github.com/settings/emails). Turn on **Keep my email addresses private** for web edits and merges. GitHub also offers a setting to block command line pushes that expose your personal address.

Set `user.email` with `git config --local` in each clone. Check both `git var GIT_AUTHOR_IDENT` and `git var GIT_COMMITTER_IDENT` privately. Environment variables can override Git configuration. Never paste the output into a public log.

## Before a release

1. Start from the current public base. Create the integration commit locally under the project’s release identity. Keep the existing parents and use a normal fast-forward push after review.
2. Run `python3 -B tools/release/git_identity.py` from the checkout root before pushing. Check the actual merge commit too. The check inspects both parents, authors, committers and messages, including co-author trailers. A PR head check cannot inspect a future merge created on GitHub.
3. Run `python3 -B scripts/oss/verify_hygiene.py --strict` in a full, clean distribution clone. Publish only the reviewed files. Keep Git metadata, local audit reports and raw logs out of release archives.

The public merge of #6 has an existing identity finding. The checks identify that exact object by its full ID and report it separately. Its message, file changes and every other commit remain subject to inspection. Any later commit with the same address fails. The old object remains public. Do not reproduce its address in a mailmap, fixture, log or allowlist.
