# Security policy

The AI Knowledge Hub is a static website: it has no server, database, accounts or cookies.
The main risks are in the automation (GitHub Actions) and in untrusted text from issues and linked pages.

## Supported versions

Only the latest version on the `main` branch, which is the live site, gets fixes.

## Reporting a vulnerability

Please **do not** open a public issue. Use GitHub's private reporting instead:
[**Report a vulnerability**](../../security/advisories/new) on the Security tab.

We aim to acknowledge a report within 5 working days and to publish a fix or a mitigation within 30 days.
We credit reporters in the advisory unless they ask us not to.

## How the project protects itself

- Actions are pinned to commit hashes. Dependabot updates them, and CodeQL and OpenSSF Scorecard run weekly.
- Workflows start with no permissions and grant each job only what it needs.
- Issue text reaches scripts only through environment variables, never through shell expansion.
- The only secret is the optional `OPENROUTER_API_KEY`. It is stored in GitHub Actions secrets and never sent to the site.
- Resource links are restricted to `https://`, and the site builds its pages without `innerHTML`.
