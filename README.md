# AI Knowledge Hub

An open, curated library of papers, videos, courses and tools for learning generative AI.
Part of the **Texas A&M Generative AI Literacy Initiative**, led by Sabit Ekin.

**Live site:** https://tamu-genai-literacy.github.io/ai-knowledge-hub/

- **Explore** (the home page): a zoomable map of the field, from foundations to building AI apps.
  Each dot is one resource; zoom into an area, then a topic, to see what to read or watch.
- **Browse:** search everything, and filter by topic, type and difficulty.
- **No accounts, no tracking.** It is a static site on GitHub Pages and costs nothing to host.
- **Open to contributions.** Anyone can suggest a resource through a form. A bot checks it, and a maintainer reviews it.

## Suggest a resource

The easiest way is the [**Suggest a resource** form](../../issues/new?template=suggest-resource.yml).
When you submit it, an automated check validates the link, rejects duplicates and opens a
pull request. A maintainer reviews it, and the site updates a minute after the merge.

You can also open a pull request yourself. Add one file to `data/resources/`, named after the title:

```json
{
  "title": "Attention Is All You Need",
  "url": "https://arxiv.org/abs/1706.03762",
  "type": "Paper",
  "topics": ["Transformers"],
  "difficulty": "advanced",
  "summary": "The 2017 paper that introduced the Transformer architecture.",
  "prerequisites": "Neural networks, linear algebra",
  "estimated_time": "1 hour",
  "added": "2026-12-04"
}
```

| Field | Required | Notes |
|---|---|---|
| `title` | yes | As the authors give it. |
| `url` | yes | Public `https://` link. No search results, personal OneDrive or SharePoint files, or placeholders. |
| `type` | yes | `Paper`, `Video`, `Course`, `Book`, `Notes`, `Article`, `Code`, `Repository`, `Platform`, `Tool`, `Site` or `Expert`. |
| `topics` | yes | One or more names from [`data/topics.json`](data/topics.json). |
| `added` | yes | `YYYY-MM-DD`. |
| `difficulty` | no | `beginner`, `intermediate` or `advanced`. |
| `summary`, `prerequisites`, `estimated_time` | no | Plain text. 600, 300 and 60 characters at most. |
| `ai_generated`, `ai_model` | no | Fields drafted by a model, so the site can label them **AI-written**. |

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full guide.

## Run it locally

You need [Node.js](https://nodejs.org/) 20 or newer. There are no packages to install.

```bash
git clone https://github.com/tamu-genai-literacy/ai-knowledge-hub.git
cd ai-knowledge-hub
npm start          # builds into _site/ and serves http://localhost:8000/ai-knowledge-hub/
```

| Command | What it does |
|---|---|
| `npm run validate` | Checks every resource file. Add `-- --links all` to also test every link. |
| `npm test` | Runs the unit tests. |
| `npm run build` | Writes the site to `_site/`. |

## Set up a copy for your campus

You need a GitHub account. No server, database or paid plan is required.

1. Click **Use this template**, then **Create a new repository**. Make it **public**, which free
   GitHub Pages requires. Any name works; the site address will be `https://<you>.github.io/<name>/`.
2. In the new repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open **Settings → Actions → General**. Under *Workflow permissions*, tick
   **Allow GitHub Actions to create and approve pull requests**. The suggestion form needs this. If the repository
   belongs to an organization, tick the same box in the organization's settings first.
4. Edit [`site.config.json`](site.config.json) to set your title, initiative, curator and institution. Then replace
   `tamu-genai-literacy/ai-knowledge-hub` with your own `owner/repository` in `README.md`, `CITATION.cff`, `data/LICENSE.md`
   and `.github/ISSUE_TEMPLATE/config.yml`, and put your username in `.github/CODEOWNERS`.
5. Create three labels under **Issues → Labels**: `resource-suggestion`, `needs-changes` and `ai-summary`.
6. Commit. The **Deploy to GitHub Pages** workflow publishes the site in about a minute.
   Links to your repository update automatically.

Optional extras:

- **Your own resources.** Delete the files in `data/resources/` and add yours. Edit `data/topics.json`
  and `data/taxonomy.json` (the Explore map) to match.
- **AI summary drafts.** Add an [OpenRouter](https://openrouter.ai/) key as the repository secret
  `OPENROUTER_API_KEY`. You can also set a repository variable `OPENROUTER_MODEL`.
  Each month, a workflow opens a pull request with drafts for you to review.
- **Branch protection.** Require a pull request and the **validate** check before merging to `main`.

More detail is in [docs/maintaining.md](docs/maintaining.md).

## How it works

```
data/resources/*.json ─┐
data/topics.json       ├─ scripts/build.mjs ─► _site/ (HTML, CSS, JS, resources.json) ─► GitHub Pages
data/taxonomy.json     │
site.config.json ──────┘
```

- `src/`: the pages (plain HTML, CSS and JavaScript, with no framework). `index.html` is Explore, `browse.html` is
  Browse, and `src/partials/` holds the shared header and footer that the build pastes in.
- `scripts/`: build, validation, the local server, issue-to-pull-request intake, AI drafts and the Supabase import.
- `.github/workflows/`: deploy, checks, intake, AI drafts, CodeQL and OpenSSF Scorecard.
  Every action is pinned to a commit hash, and Dependabot keeps them current.

## History and credits

This hub began as a Next.js and Supabase web app built by Texas A&M students in 2025–2026
(see [CONTRIBUTORS.md](CONTRIBUTORS.md)). Version 1 of this repository rewrites it as a static
site so that anyone can host it for free. Ratings, comments and personalised recommendations
from the original are planned for a later phase.

## Licence

- Code: [MIT](LICENSE).
- Resource data and summaries: [CC BY 4.0](data/LICENSE.md).
- Linked resources belong to their authors.

If you use the hub in research or teaching, please cite it ([CITATION.cff](CITATION.cff)).
