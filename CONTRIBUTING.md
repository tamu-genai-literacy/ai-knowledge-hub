# Contributing

Thank you for helping! Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to help

- **Suggest a resource:** use the [Suggest a resource form](../../issues/new?template=suggest-resource.yml). No Git knowledge needed.
- **Report a problem:** for a broken link, wrong information or a site bug, use the [problem form](../../issues/new?template=bug-report.yml).
- **Improve the code or docs:** open a pull request. Please open an issue first if the change is large.
- **Review a description:** check a batch of drafted descriptions against their sources. See [below](#review-a-description).

## What makes a good resource

- Useful to someone learning generative AI, at any level.
- Free to access, or clear about what access it needs.
- Stable: the original source, not a re-upload or a shortened link.
- Not already listed. The check compares links after removing tracking parameters, so `youtu.be/x` and `youtube.com/watch?v=x` count as the same link.

## Adding resources with a pull request

1. Fork the repository and create a branch.
2. Add one JSON file per resource in `data/resources/`. The file name is the title in lowercase, with words joined by hyphens.
   The [README](README.md#suggest-a-resource) lists the fields.
3. To add a new topic, add it to `data/topics.json`, and to the topic list in
   `.github/ISSUE_TEMPLATE/suggest-resource.yml` (a test checks that the two match).
   To place it on the Explore map, add it to `data/taxonomy.json`.
4. Run `npm run validate` and `npm test`.
5. Open the pull request. Checks run automatically, and a maintainer reviews it.

## AI-written text

The site labels any field drafted by a language model **AI-written**. If you use AI to draft a summary,
list the field in `ai_generated` and name the model in `ai_model`. Then check the text against the source yourself.

## Review a description

Most descriptions were drafted by a language model. Each batch of about ten entries is a pull request, with an issue
labelled [help wanted](../../issues?q=is%3Aopen+label%3A%22help+wanted%22) that lists its entries. You need a GitHub
account, but no coding.

1. **Claim a batch.** Comment "I'll take this" on the issue, so two people don't review the same batch.
2. **Open the pull request** linked in the issue, and go to **Files changed**. Each file is one resource.
3. **Open each link** and check the entry against the source:
   - **summary:** says what the resource is and what a learner gets from it, with nothing the source doesn't support
     (no invented numbers, authors or features);
   - **difficulty:** `beginner`, `intermediate` or `advanced` fits the source;
   - **prerequisites** and **estimated_time:** reasonable for a learner;
   - **link:** works and goes to the original source, not a copy.
4. **Fix what's wrong.** Click a line, then **Add a suggestion** to propose new text, or leave a comment. If you rewrite
   a field yourself, also take it out of `ai_generated`: it is now written by a person. Leave fields you only checked
   in `ai_generated`, since the AI-written label tells readers where the text came from.
5. **Finish the review.** Choose **Review changes**, then **Approve** with "Checked against sources", or **Request
   changes**. Tick the entries you checked in the issue.

A maintainer merges the batch once one person has checked every entry. Reviewers are credited in
[CONTRIBUTORS.md](CONTRIBUTORS.md) if they want to be.

## Code changes

- Plain HTML, CSS and JavaScript in `src/`. Node 20+ scripts in `scripts/`, with no dependencies.
- Keep pages usable with a keyboard and a screen reader, and in light and dark mode.
- Add or update tests in `tests/` for script changes. `npm test` must pass.
- Run `npm start` to try the site at `http://localhost:8000/ai-knowledge-hub/`.

## Licensing of contributions

By contributing, you agree that your code is released under the [MIT licence](LICENSE) and
your resource data under [CC BY 4.0](data/LICENSE.md).
