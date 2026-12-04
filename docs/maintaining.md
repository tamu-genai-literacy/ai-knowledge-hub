# Maintaining the hub

## Reviewing a suggestion

1. A suggestion arrives as an issue labelled `resource-suggestion`. The **Suggestion to pull request** workflow
   validates it and either comments with problems (label `needs-changes`) or opens a pull request.
2. Open the pull request. GitHub holds checks on pull requests opened by a bot, so click
   **Approve and run workflows** near the bottom of the pull request. The **validate** check must pass
   before you can merge. Then check that:
   - the link opens and is the original source;
   - the type and topics fit;
   - the description is accurate.
   You can edit the file in the pull request before merging. Once the pull request exists, editing the
   issue no longer changes it, so your edits are never overwritten.
3. Merge it. The site redeploys in about a minute, and the issue closes automatically.

If the **Approve and run workflows** button is missing and no checks appear, close the pull request and reopen it.

## Reviewing AI summary drafts

On the 1st of each month (or when you click **Actions → Draft AI summaries → Run workflow**),
the workflow drafts a summary, prerequisites, time and difficulty for up to 10 resources that have no summary.
It then opens a pull request labelled `ai-summary`. Click **Approve and run workflows** on it, then check each draft against its source, and edit or delete anything wrong.
Drafted fields stay labelled **AI-written** on the site. To keep a reviewed field but drop the label, remove the field
from `ai_generated`. Do this only if you rewrote the text yourself.

This needs the repository secret `OPENROUTER_API_KEY`. The model defaults to `openrouter/auto`; to choose one,
set the repository variable `OPENROUTER_MODEL`.

## Recommended repository settings

- **Settings → Pages:** source **GitHub Actions**.
- **Settings → Actions → General:** workflow permissions **Read repository contents**, plus
  **Allow GitHub Actions to create and approve pull requests**. If the repository belongs to an organization,
  tick the same box in the organization's **Settings → Actions → General** first; otherwise it stays greyed out.
- **Settings → Branches → main:** require a pull request and the **validate** check before merging, and block force pushes.
  Require approvals only once there are two or more maintainers, because GitHub does not let you approve your own pull request.
- **Settings → Code security:** turn on private vulnerability reporting, Dependabot alerts and secret scanning.
- **Settings → General:** tick **Template repository** so other campuses can click **Use this template**.

## Keeping usage numbers

GitHub keeps repository traffic (views, unique visitors, clones, referrers and popular pages of the repository on
github.com) for only 14 days. The **Archive traffic** workflow saves it once a day to `traffic.json` on the
`traffic-data` branch, so the numbers can be reported later. It reads GitHub's own counts; the site itself still
has no analytics script or cookies, and GitHub Pages gives no visit counts for the site.

To turn it on, a repository admin creates a token once:

1. GitHub → **Settings → Developer settings → Fine-grained tokens → Generate new token**. Resource owner: the
   organization; repository access: only this repository; permissions: **Administration: Read-only** (GitHub
   requires this permission to read traffic). Pick an expiry and put a reminder in your calendar to renew it.
2. In this repository, **Settings → Secrets and variables → Actions → New repository secret**, named
   `TRAFFIC_TOKEN`.
3. **Actions → Archive traffic → Run workflow** to save the first 14 days now.

Without the secret the workflow does nothing and says so in its summary. The counts on `traffic-data` are public,
like the rest of the repository; they hold no personal data.

## Editing topics and the Explore map

- `data/topics.json`: the topic list and the order of sections on Browse. Keep the topic list in
  `.github/ISSUE_TEMPLATE/suggest-resource.yml` the same; `npm test` checks this.
- `data/taxonomy.json`: the Explore tree. A leaf claims resources by exact `titles` or `contentTypes` first,
  then by `tags` (topics). Each resource appears once. Resources no leaf claims are shown in a
  "More to explore" area on the map, and on Browse. A top-level area's `description` is the line shown
  under its name on the home page.

## Updating the AI Atlas tab

The **AI Atlas** tab (`atlas.html`) is a copy of the AI Atlas from the ENTC 689 course site
(https://sabit-ekin.github.io/entc689-ai/atlas.html), shown with the hub's header, fonts and theme. To pick up
changes to the Atlas, run

```
npm run sync:atlas
```

and open a pull request with the result. The script rewrites `src/atlas.html` and `src/assets/atlas/`; do not edit
those by hand. It scopes the Atlas's styles to the page, renames the CSS variables and class names it shares with
the hub, points links to course sections at the course site, and stops with a message if the course page has
changed shape. The hub's colours and fonts for the tab are set in the "AI Atlas tab" block of
`src/assets/styles.css`. The Atlas loads MathJax from cdnjs.cloudflare.com when a concept with a formula is opened;
it is the only page that loads anything from another site.

## Releasing

Update `CHANGELOG.md` and the `version` in `package.json` and `CITATION.cff`, then create a GitHub release with a
`vX.Y.Z` tag.
