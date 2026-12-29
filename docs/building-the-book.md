# Building this book

The documentation in this repository is a **Jupyter Book (MyST Markdown)** project.
`myst.yml` at the repository root declares the table of contents; every page is the
real repository document — the blueprints, the build prompts, the test plans and the
kernel README are not copied, they are the pages themselves.

## Build and preview

```bash
npm install -g mystmd        # the MyST CLI (Node 20+)
myst start                   # local preview on http://localhost:3000
myst build --html            # static site → _build/html
myst build --pdf             # PDF (needs a LaTeX toolchain or the typst template)
```

CI runs `myst build --html` on every change to a page and uploads the site as the
`book-html` artifact (`.github/workflows/book.yml`).

## Table of contents

`myst.yml` → `project.toc`:

| Section | Pages |
|---|---|
| landing | `README.md` |
| **Blueprints** | `blueprint/AgentNetwork-Live-v2-MASTER-BLUEPRINT-BUILD-PROMPT.md` · `blueprint/AgentNetwork-Live-Ultimate-7.0-MAX-BLUEPRINT-BUILD-PROMPT.md` |
| **Build prompts — Live v2** | `prompts/00-MASTER.md` … `prompts/09-SECURITY-QUALIFICATION.md` |
| **Test plans** | `test-plans/00-OVERVIEW.md` … `test-plans/09-SECURITY-QUALIFICATION.md` |
| **Kernel** | `kernel-skeleton/README.md` |
| **Book** | this page |

To add a page: drop the `.md` file in the folder it belongs to and add one line to the
matching `children:` list in `myst.yml` — no `toctree` directive is needed, the YAML
toc is the single source of order.

## MyST conventions used here

- **Admonitions** for the rules that must not be missed:

  ````markdown
  ```{important}
  1. **No mocks, no fabricated results.** …
  ```
  ````

  The shared "part of a 10-file prompt set" banner at the top of every prompt and test
  plan is a `{note}` directive.

- **Labels and cross-references.** The two blueprints carry labels —
  `(blueprint-v2)=` and `(blueprint-70)=` — so a page can point at them with
  `` {ref}`blueprint-v2` `` or `` {ref}`blueprint-70` ``. The prompt and test-plan
  indexes carry `(prompts-index)=` and `(test-plans-index)=`.

- **Code fences and tables** are ordinary Markdown; the toc lists each page with its
  first `#` heading as the title.

## Reading order

1. {ref}`blueprint-v2` — what exists today: the 63 views, the 50 collections, the wire map, the acceptance sentence of every view.
2. {ref}`blueprint-70` — how the reference architecture is replaced by the Rust security kernel, PostgreSQL, signed receipts and isolated workers (phases R0–R9).
3. {ref}`prompts-index` — the ten per-platform build prompts.
4. {ref}`test-plans-index` — the ten per-platform test plans.
5. `kernel-skeleton/README.md` — the isomorphic TypeScript kernel and its 15 tests.
