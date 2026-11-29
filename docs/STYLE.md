# Writing style for the Easpel Knowledge Atlas

## A multi-perspective knowledge base

- Write for a competent Python developer who has never seen Easpel Knowledge Atlas.
  Start from the problem the author has, then the model, then the API.
- The site is a **multi-perspective knowledge base** organized by reader role and
  lens over one argument:
  - **Subject hubs (`docs/content/appendix/subjects/`)** — generated from
    `docs/content/subjects.yml` by `docs/scripts/kb.py`; each hub connects
    *Overview · Guide · Spec · API · Philosophy · Review* for one concept.
  - **Sequential guide (`docs/content/book/`)** — a preface and four parts over
    the monitored-estate example, written to be read in order.
  - **Philosophy (`docs/content/appendix/philosophy/`)** — why a graph is an
    argument, the two axes plus fulfilment, and design anti-patterns.
  - **Public reference (`docs/content/appendix/reference/`)** — exact names,
    CLI (`ekatlas`), viewers, iteration ledger, OpenCode plugin, document shapes
    and failure catalogue.
  - **Normative specifications, architecture & review (`docs/content/appendix/spec/`,
    `kernel/`, `framework/`, `developer/`, `review/`)** — `SPEC-*`
    requirements, Easpel protocols, internal boundaries, decisions and measured
    verification evidence.
- Order an explanation from meaning and design to data and implementation where
  the model permits. Say that the order is a reading order, not a claim that a
  real project evolves one way.

## Sequential guide chapters

- Start with a concrete question, problem or example.
- Each chapter carries one movement of the argument and assumes the previous
  chapter, restating a rule when the reader needs it rather than forcing a hop
  to another page.
- Repetition across perspectives is deliberate: the guide explains why a rule
  matters in context, while specifications and reference state the same rule
  precisely for lookup.
- Use H2 headings that state a claim or a turn in the argument. Do not use
  `What it is`, `Rules`, `Example`, `Limits` as a fixed chapter template.
- Carry one running example through a part. Return to it as the idea grows.
- Include code only when it is valid against the current public API. Prefer a
  small, real declaration over a signature dump.
- End with `## Next` and exactly one link to the next chapter.
- A chapter is usually 1,800–3,200 words excluding code and tables. Length
  follows the argument; do not compress by deleting what the reader needs.

## Appendices and perspective pages

- Exact signatures, requirement tables, document shapes, refusal messages and
  internal interfaces belong in `docs/content/appendix/`. They are written for
  checking and cross-lens lookup, not for reading front to back.
- Follow `scripts/kb.py` section templates: index pages require
  `## In this section`, `## Pages`, `## Next` (`## In this book`, `## Parts`,
  `## Next` for `book/index.md`); reference pages require `## Surface` and
  `## Details`; specification pages require `SPEC-###`, `R-` numbered `MUST`/
  `SHOULD` requirements, `evidence` paths, and `sources` + `verified` dates.
- Do not hand-edit `generated: true` files (`appendix/subjects/*.md`,
  `appendix/spec/index.md`) or `<!-- BEGIN GENERATED:... -->` blocks; regenerate
  them with `./generate.sh`.

## Voice

- Write as one author walking beside the reader.
- Present tense. State the current model as if it were the only one.
- No `"currently"`, `"recently"`, `"now"`, `"we"`, `"our"`, `"TODO"` or
  `"FIXME"`.
- Do not write a changelog or compare the knowledge base with an older version.
  That belongs in the change report.
- Name the public type when the reader can use it. Explain an internal mechanism
  only when it changes what the author writes or observes.
- State null behaviour, grain and refusal explicitly. Those are the three things
  authors get wrong.
- A green test run is evidence, not a design review.

## Language and links

- Use sentence case headings.
- Use Quartz callouts: `> [!note]`, `> [!warning]`, `> [!tip]`.
- Use absolute site links such as `/book/part-2/04-values-and-nullability` and
  `/appendix/reference/api`. Every internal link must resolve to an existing
  page under `docs/content/`.
- Do not link to retired guide routes (`/author/...`, `/pipeline/...`,
  `/operate/...`, `/start/...`), and do not embed `.png` screenshots inside
  `docs/content/`.

## Teach, don't just specify

- Introduce the problem a feature solves before its syntax.
- Explain why a rule exists in terms the author can act on: what goes wrong
  without it, what error appears and what changes in the graph.
- Use short narrative paragraphs between examples. Do not dump a signature and
  leave the reader to infer when to use it.
- Prefer a worked explanation over a shallower summary. Depth is welcome.
