# Contributing

Thank you for helping! Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to help

- **Suggest a resource:** use the [Suggest a resource form](../../issues/new?template=suggest-resource.yml). No Git knowledge needed.
- **Report a problem:** for a broken link, wrong information or a site bug, use the [problem form](../../issues/new?template=bug-report.yml).
- **Improve the code or docs:** open a pull request. Please open an issue first if the change is large.
- **Review AI summary drafts:** check that each draft matches its source.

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

## Code changes

- Plain HTML, CSS and JavaScript in `src/`. Node 20+ scripts in `scripts/`, with no dependencies.
- Keep pages usable with a keyboard and a screen reader, and in light and dark mode.
- Add or update tests in `tests/` for script changes. `npm test` must pass.
- Run `npm start` to try the site at `http://localhost:8000/ai-knowledge-hub/`.

## Licensing of contributions

By contributing, you agree that your code is released under the [MIT licence](LICENSE) and
your resource data under [CC BY 4.0](data/LICENSE.md).
