import { execFile } from "node:child_process"
import { existsSync, readdirSync } from "node:fs"
import { readdir, readFile, rename } from "node:fs/promises"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

import { Plugin, Skill } from "@opencode/plugin"

/**
 * The entry point for an ekatlas project.
 *
 * It teaches four things the source cannot say by itself: the design skill is
 * attached when design work starts, seven invariants ride every request, generated artifacts
 * are protected by the project's permissions, and a failed `ekatlas check` or test
 * run is fed back to the session that caused it.
 */

type Options = {
  frameworkUrl?: string
  frameworkDirectory?: string
  projectDirectory?: string
}

const REMOTE_URL = "https://github.com/kpto/ekatlas.git"
const BUNDLED_FRAMEWORK = resolve(
  fileURLToPath(new URL("../..", import.meta.url)),
)
const DEFAULT_FRAMEWORK_DIRECTORY = "ekatlas"
const DEFAULT_PROJECT_DIRECTORY = "graph"
const REQUEST_POLL_MS = 1000
const CHECK_COOLDOWN_MS = 30_000
const SKILL_ID = "ekatlas-design"

const INVARIANTS = `This is an ekatlas project. Change declarations, never generated build artifacts.
Every declaration's Meaning (Purpose with Limitations, Claims) is a premise in one composed global argument, never an isolated docstring.
An adapter decodes only; transformations are declared relations, stages or steps.
Split DerivedRelations at epistemic boundaries (one domain concept / caveat set, no god derivations); keep pure operator mechanics inline or in a private Stage.
A target is a consumer: add it only when the graph's purpose names who consumes it.
Shipped readers, expressions and targets are a baseline, never a ceiling: write project-local value operations (expression/), relation operations, source adapters, passes or output targets (modules/) and compose them in manifest.py whenever the data, domain or consumer needs them — never distort the design to fit bundled defaults or write post-build scripts.
Read only this workspace and named sources; use the workspace framework checkout; run \`ekatlas check\` and \`pytest\` before reporting done.`

const AUTONOMY = `AUTONOMOUS MODE. Work the user's request to completion without asking for approval between layers.
- Read the data and make the semantic decisions yourself; state an assumption instead of asking, unless a missing fact blocks you.
- Declare sources, records, edges, derived relations and targets — adding project-local value operations (\`expression/\`), relation operations, source adapters, passes or custom targets (\`modules/\`) composed in \`manifest.py\` whenever the data, domain or consumer needs them; run \`ekatlas check\`, \`ekatlas workflow --project project --output build/workflow_plan.json\`, \`ekatlas run --project project\` and \`pytest\`; reconcile the outputs.
- Do not ask for approval to edit, declare, or continue. Finish the task.
- Fix a failure by changing the declaration, never the test or a built artifact; rerun until the gates pass.
- Record findings and proposals as you go.
- Do not create a revision. When the task is finished and the gates pass, stop and report the result and the revision you would record; the user records it.`

type QueuedRequest = {
  id?: string
  text?: unknown
  sessionID?: unknown
  kind?: string
  subject?: string
}

type SessionLike = { id?: string; parentID?: string }

type CommandResult = { code: number; output: string }

const execFileAsync = promisify(execFile)

type EkatlasProject = { root: string; package: string }

function findProject(directory: string): EkatlasProject | undefined {
  for (const root of [join(directory, "graph"), directory]) {
    if (!existsSync(join(root, "journal", "events"))) continue
    let entries: string[]
    try {
      entries = readdirSync(root)
    } catch {
      continue
    }
    const packages = entries.filter((name) =>
      existsSync(join(root, name, "manifest.py")),
    )
    const name = packages.includes("project") ? "project" : packages[0]
    if (name) return { root, package: name }
  }
  return undefined
}

function projectRoot(directory: string): string | undefined {
  return findProject(directory)?.root
}

function tail(text: string, limit = 2000): string {
  const value = text.trim()
  return value.length <= limit ? value : `…${value.slice(-limit)}`
}

async function runCommand(cwd: string, args: string[]): Promise<CommandResult> {
  try {
    const result = await execFileAsync("uv", args, {
      cwd,
      timeout: 120_000,
      maxBuffer: 4 * 1024 * 1024,
    })
    return { code: 0, output: `${result.stdout ?? ""}${result.stderr ?? ""}` }
  } catch (error) {
    const failure = error as {
      code?: unknown
      stdout?: unknown
      stderr?: unknown
      message?: unknown
    }
    const code = typeof failure.code === "number" ? failure.code : 1
    return {
      code,
      output: String(`${failure.stdout ?? ""}${failure.stderr ?? ""}${failure.message ?? ""}`),
    }
  }
}

async function hasChanges(root: string): Promise<boolean> {
  try {
    const result = await execFileAsync("git", ["status", "--porcelain"], {
      cwd: root,
      timeout: 10_000,
      maxBuffer: 1_000_000,
    })
    return Boolean(result.stdout.trim())
  } catch {
    // Not a repository: run the check rather than skip it.
    return true
  }
}

async function projectFailure(
  root: string,
  packageName: string,
): Promise<string | undefined> {
  const check = await runCommand(root, [
    "run",
    "ekatlas",
    "check",
    "--project",
    packageName,
  ])
  if (check.code !== 0) {
    return `ekatlas check failed\n${tail(check.output)}`
  }
  const tests = await runCommand(root, ["run", "pytest", "-q"])
  if (tests.code !== 0) {
    return `project tests failed\n${tail(tests.output)}`
  }
  return undefined
}

async function newestSession(ctx: any, directory: string): Promise<string | undefined> {
  const page = await ctx.session.list({ directory, limit: 20 })
  const sessions: SessionLike[] = page?.data ?? []
  const root = sessions.find((session) => !session.parentID)
  return (root ?? sessions[0])?.id
}

function failed(claimed: string): string {
  return claimed.replace(/\.processing$/, ".failed.json")
}

function done(claimed: string): string {
  return claimed.replace(/\.processing$/, ".done.json")
}

async function handleRequest(ctx: any, directory: string, file: string): Promise<void> {
  const record = JSON.parse(await readFile(file, "utf8")) as QueuedRequest
  const text = typeof record.text === "string" ? record.text.trim() : ""
  if (!text) throw new Error("request has no text")
  let sessionID = typeof record.sessionID === "string" ? record.sessionID : undefined
  if (!sessionID) sessionID = await newestSession(ctx, directory)
  if (!sessionID) throw new Error("no session in this project to prompt")
  await ctx.session.prompt({ sessionID, text, delivery: "queue" })
}

async function scan(ctx: any, directory: string, requests: string): Promise<void> {
  let names: string[]
  try {
    names = await readdir(requests)
  } catch {
    return
  }
  for (const name of names) {
    if (
      !name.endsWith(".json") ||
      name.endsWith(".done.json") ||
      name.endsWith(".failed.json")
    ) {
      continue
    }
    const file = join(requests, name)
    const claimed = file.replace(/\.json$/, ".processing")
    try {
      await rename(file, claimed)
    } catch {
      // Another plugin instance claimed it first.
      continue
    }
    try {
      await handleRequest(ctx, directory, claimed)
      await rename(claimed, done(claimed))
    } catch (error) {
      await rename(claimed, failed(claimed)).catch(() => undefined)
      console.error(`[ekatlas] request failed: ${String(error)}`)
    }
  }
}

function instructions(
  frameworkUrl: string,
  frameworkDirectory: string,
  projectDirectory: string,
  request: string,
  alreadyScaffolded = false,
): string {
  const isLocal =
    !/^(https?:\/\/|git@|ssh:\/\/|file:\/\/)/i.test(frameworkUrl) &&
    existsSync(frameworkUrl)
  const guideCommand = alreadyScaffolded
    ? `cd ${projectDirectory} && uv run ekatlas guide`
    : isLocal
      ? `uv run --project "${frameworkUrl}" ekatlas guide`
      : `uv run --project ${frameworkDirectory} ekatlas guide`
  const step1 = isLocal
    ? `Verify the local framework checkout at "${frameworkUrl}" and read framework files from "${frameworkUrl}" when needed (do not copy it into the workspace, and do not read any other checkout on the host).`
    : `Clone the framework:\n   \`git clone "${frameworkUrl}" ${frameworkDirectory}\`\n   Use that checkout for all framework reading; do not read another copy of\n   the framework on the host.`
  const step2 = isLocal
    ? `uv run --project "${frameworkUrl}" ekatlas init ${projectDirectory}`
    : `uv run --project ${frameworkDirectory} ekatlas init ${projectDirectory}`
  const stated = request.trim()
  const conversation = `This is a conversation, not one request with one answer. Work in stages:
read and propose, then declare one layer, then the next. At the end of each
stage, stop and report what you did, what you recorded, what you assumed, and
what you need confirmed. Never try to finish the whole graph in one turn.`
  const audience = `Talk to the user in their domain, not in this framework's vocabulary. Say "the
file", "the rows", "the question", "the reader", "what it cannot tell you". Do
not say source relation, binding, derived relation, target, manifest, blueprint
or START-HERE in conversation; when you must name one, translate it in the same
sentence ("a step that joins the loans to the members"). A high-level question
is "who is this for, and what would they do with it?" - ask it only when the
data cannot answer it; otherwise propose and let them correct you. Put the
framework's words in the declarations and the plan, not in the chat.`
  const opening = stated
    ? `Initialise an ekatlas project in this workspace.

The user states what they want:

  ${stated}

Treat that as the purpose they have already chosen. Do not ask them to restate
or confirm it. Read the data, record the purpose and its limitations, and start
the first layer of the graph in this turn. Ask at most one question, and only if
a missing fact blocks you - the data, the scope, or who reads it. Otherwise state
the assumption and proceed. If no data is present and the request names no
source, propose two or three public sources, say what each covers and its
licence, and fetch only after the user agrees.`
    : `Initialise an ekatlas project in this workspace.

A graph is an argument, so start with the argument. Read before you ask.

1. Look at what is here, and at anything the user named: files, formats, what
   one row or record is, what identifies it, how the inputs connect, what is
   missing or contradictory.
2. Propose, in plain language and with evidence from what you saw: the question
   this data can answer, who would read the result, the records and relations
   you would declare, and what the graph must not claim. Do not ask the user to
   supply a specification; draft it and let them correct you.
3. Ask at most one question, and only if two materially different graphs are
   possible. Otherwise proceed and state what you assumed. If there is no data
   and the request says nothing, ask one open question: what are you trying to
   find out, and where is the data? If the request names a question but no
   source, propose two or three public sources, say what each covers and its
   licence, and fetch only after the user agrees; keep the raw response under
   \`data/source/\`.`
  const setupSection = alreadyScaffolded
    ? `A fresh scaffold at \`${projectDirectory}/\`, its \`.venv\` environment, and local \`opencode.json\` permissions are already in place and approved (for example via \`ekatlas onboard --apply\`). Skip scaffolding and \`uv sync\`, and start directly from inside \`${projectDirectory}/\` (if \`${projectDirectory}/.venv\` is missing because \`--no-sync\` was used, run \`cd ${projectDirectory} && uv sync\` first):

Preconditions:
1. Other files in the workspace are input; do not delete or move them.
2. If \`uv\` is not on PATH, stop and say so.

Steps, in order:
1. Read the framework philosophy with \`${guideCommand}\`
2. \`cd ${projectDirectory} && uv run ekatlas check --project project\`
3. \`cd ${projectDirectory} && uv run ekatlas workflow --project project --output build/workflow_plan.json\`
4. Start the single console and design-viewer host in the background from
   \`${projectDirectory}/\` (logging to \`.ekatlas/console.log\`) and give the
   user both URLs:
   \`cd ${projectDirectory} && mkdir -p .ekatlas && uv run ekatlas console --project . --host 127.0.0.1 --port 8787 --no-open > .ekatlas/console.log 2>&1 < /dev/null &\`
   (On Windows PowerShell, launch the same command in the background writing to
   \`.ekatlas/console.log\`.)
   This single host serves **both** \`http://127.0.0.1:8787/console/\` (decisions:
   Findings, Proposals, Revisions and Evaluations) and \`http://127.0.0.1:8787/\`
   (the graph design viewer, reading \`build/workflow_plan.json\` at
   \`/snapshot\`). Keep it running for the session; if 8787 is taken, pick the
   next free port and report it. Use \`--host 0.0.0.0\` only when the user needs
   to reach it from another machine. After a design change, rerun
   \`uv run ekatlas workflow --project project --output build/workflow_plan.json\`
   (and restart the console host if needed so \`/snapshot\` picks up the new
   file) and tell the user to refresh \`/\`.
5. When the project has a target, \`cd ${projectDirectory} && uv run ekatlas run --project project\` executes
   the declared plan and writes the artifact the target names. On a fresh
   scaffold with no target there is nothing to write. Read the report; if it
   fails, fix the declaration it names.
6. \`cd ${projectDirectory} && uv run pytest -q\`

Step 6 is expected to fail on a fresh project: the template's tests demand an
answered START-HERE.md and a graph declaration with a purpose. That failure is
the next task, not a defect.`
    : `Preconditions:
1. If \`${projectDirectory}/\` is already an authored project or \`.ekatlas/\` exists at the workspace root, stop and say so. Other files are input; do not delete or move them.
2. If \`uv\` is not on PATH, stop and say so.

Approval gate:
Before creating directories or installing packages, tell the user briefly what will be added (${projectDirectory}/ scaffold, ${projectDirectory}/.venv Python environment via uv sync, read-only output permissions in opencode.json, and the local loopback viewer/console on 127.0.0.1:8787) while keeping existing files untouched, and get their approval once. Only after they approve, run Steps 1–7.

Steps, in order:
1. ${step1}
   Read its philosophy after step 1 with \`${guideCommand}\`.
2. \`${step2}\`
3. Create or merge into \`opencode.json\` in this directory (the workspace root),
   preserving any existing keys such as \`"plugins"\`, so \`"permissions"\`
   includes edit-deny rules for \`${projectDirectory}/build/*\`,
   \`${projectDirectory}/journal/events/*\`, \`${projectDirectory}/exports/*\`,
   \`${projectDirectory}/*graph.jsonl\`, and
   \`${projectDirectory}/*meta_graph.json\` (matching
   \`${projectDirectory}/.opencode/opencode.json\`). This is how generated
   artifacts become read-only for the rest of the session.
4. \`cd ${projectDirectory} && uv sync\`
5. \`uv run ekatlas check --project project\`
6. \`uv run ekatlas workflow --project project --output build/workflow_plan.json\`
6b. Start the single console and design-viewer host in the background from
   \`${projectDirectory}/\` (logging to \`.ekatlas/console.log\`) and give the
   user both URLs:
   \`cd ${projectDirectory} && mkdir -p .ekatlas && uv run ekatlas console --project . --host 127.0.0.1 --port 8787 --no-open > .ekatlas/console.log 2>&1 < /dev/null &\`
   (On Windows PowerShell, launch the same command in the background writing to
   \`.ekatlas/console.log\`.)
   This single host serves **both** \`http://127.0.0.1:8787/console/\` (decisions:
   Findings, Proposals, Revisions and Evaluations) and \`http://127.0.0.1:8787/\`
   (the graph design viewer, reading \`build/workflow_plan.json\` at
   \`/snapshot\`). Keep it running for the session; if 8787 is taken, pick the
   next free port and report it. Use \`--host 0.0.0.0\` only when the user needs
   to reach it from another machine. After a design change, rerun
   \`uv run ekatlas workflow --project project --output build/workflow_plan.json\`
   (and restart the console host if needed so \`/snapshot\` picks up the new
   file) and tell the user to refresh \`/\`.
6c. When the project has a target, \`uv run ekatlas run --project project\` executes
   the declared plan and writes the artifact the target names. On a fresh
   scaffold with no target there is nothing to write. Read the report; if it
   fails, fix the declaration it names.
7. \`uv run pytest -q\`

Step 7 is expected to fail on a fresh project: the template's tests demand an
answered START-HERE.md and a graph declaration with a purpose. That failure is
the next task, not a defect.`
  return `${opening}

${conversation}

${audience}

This is a declaration-first framework. The declaration is the product and the
build is replaceable.

${setupSection}

Then write the purpose into the project:
- fill section 1 of \`START-HERE.md\`: the question, the reader, what it must not
  claim, and who consumes it. If the user stated the purpose, record it as
  accepted; otherwise mark it proposed and say so;
- replace the placeholder purpose in \`${projectDirectory}/project/graph/graph.py\`
  with the same purpose, keeping the declaration's existing shape;
- add a limitation for the thing it must not claim;
- record the purpose in the ledger (below); if the user stated it, record it as
  accepted rather than proposed;
- rerun \`uv run pytest -q\`. Stop when it is green, or when only the user can
  decide what to write. Never edit the tests, the template or the records to
  make a check pass.

Record decisions as you take them; chat is not the record. From
\`${projectDirectory}/\`:
- \`uv run ekatlas finding add --observation "<what you found>" --evidence "<what you saw>" --metric "<the gate it must move>"\`
- \`uv run ekatlas proposal create --subject "<the declaration>" --rationale "<what changes and why>"\`
- \`uv run ekatlas revision record --based-proposal P-1 --message "<what changed>"\` when the change is made
- \`uv run ekatlas evaluation run --revision B-1 --result '{"status": "passed"}'\` after the gates run
- \`uv run ekatlas revision list\` or \`uv run ekatlas finding list\` to read what is recorded
A proposal is adopted by the revision that names it, or withdrawn; there is no
separate accept step. Record the proposal before you build on it. Record the
user's correction as a new event, never as a silent edit.

Rules:
- Talk in the user's domain, not the framework's. Say what the graph answers,
  what it cannot answer, and what you need from them. Do not explain assets,
  relations, bindings, adapters, planners or steps unless they ask how it works.
  Do not narrate each declaration as you make it; work, then report the outcome.
- Report every command with its exit status. Stop at the first failure and quote
  the failing output rather than retrying with a different command.
- Never edit a built artifact, generated view or lockfile to make a step
  pass. If a check fails, read the declaration it names and change that.
- Do not invent files the template does not contain. The template is the
  starting point; the user's graph is written later.
- Add a target only when the purpose names a consumer; no consumer, no target.
- Leave the console host running for the whole session. Do not stop it at the end
  of a turn; it is how the user watches both the decisions and the graph.
- A plan that is not run is not a graph. Once a target exists,
  \`uv run ekatlas run --project project\` must produce the artifact it names.
- End each turn with: what the user can now see or decide, what you recorded in
  one line, what you assumed, both URLs if they are running (decisions and
  graph), and the one question or next command. Keep it short; it is a report to
  the user, not a changelog. Then wait. Do not report the work as finished while
  a decision is still theirs.
- At the first stage boundary, tell the user they can say
  \`/ekatlas_auto <task>\` to let you finish the remaining work autonomously; it
  leaves the revision for them to record.`
}

export default Plugin.define({
  id: "ekatlas",
  async setup(ctx) {
    const options = (ctx.options ?? {}) as Options
    const defaultFramework = existsSync(join(BUNDLED_FRAMEWORK, "pyproject.toml"))
      ? BUNDLED_FRAMEWORK
      : REMOTE_URL
    const frameworkUrl = options.frameworkUrl ?? defaultFramework
    const frameworkDirectory =
      options.frameworkDirectory ?? DEFAULT_FRAMEWORK_DIRECTORY
    const projectDirectory =
      options.projectDirectory ?? DEFAULT_PROJECT_DIRECTORY
    const directory = ctx.location.directory

    const skillFile = fileURLToPath(
      new URL("../skills/ekatlas-design/SKILL.md", import.meta.url),
    )
    let skillContent = ""
    try {
      skillContent = await readFile(skillFile, "utf8")
    } catch (error) {
      console.error(`[ekatlas] skill not found: ${String(error)}`)
    }
    if (skillContent && (ctx as any).skill?.transform) {
      await (ctx as any).skill.transform((editor: any) => {
        editor.add({
          id: Skill.ID.make(SKILL_ID),
          name: Skill.Name.make("Knowledge Atlas design"),
          description:
            "How to change an ekatlas graph: declarations, meanings, workflow steps, adapters and targets",
          path: Skill.Info.fields.path.make(skillFile),
          content: skillContent,
        })
      })
    }

    // The skill is a manual, not a mantra: attach it where design work starts
    // and after a session loses its history, not on every prompt. The six
    // invariants in `context` are what ride every request.
    const skillAttached = new Set<string>()
    const autonomous = new Set<string>()
    const designPrompt = /\b(node|edge|relation|binding|module|target|schema|meaning|declar\w*|adapter|record|graph)\b/i

    await ctx.session.hook("prompt", (event: any) => {
      if (!projectRoot(directory)) return
      const key = String(
        event.sessionID ?? event.prompt?.sessionID ?? event.session?.id ?? "default",
      )
      const text = typeof event.prompt?.text === "string" ? event.prompt.text : ""
      if (skillAttached.has(key) && !designPrompt.test(text)) return
      const skills = (event.prompt.skills ??= [])
      if (!Array.isArray(skills)) return
      if (!skills.some((item: any) => item?.id === SKILL_ID)) {
        skills.push({ id: SKILL_ID })
      }
      skillAttached.add(key)
    })

    await ctx.session.hook("context", (event: any) => {
      if (!projectRoot(directory)) return
      if (Array.isArray(event.system)) {
        event.system.push({ type: "text", text: INVARIANTS })
      }
    })

    await ctx.command.transform((editor) => {
      editor.add({
        name: "ekatlas_init",
        description:
          "Initialise an ekatlas project; with a request, start from the purpose the user states",
        execute: async ({ sessionID, prompt, delivery }) => {
          const projectPath = join(directory, projectDirectory)
          const startHere = join(projectPath, "START-HERE.md")
          let alreadyScaffolded = false
          if (existsSync(projectPath)) {
            if (
              existsSync(startHere) &&
              (await readFile(startHere, "utf8")).includes(
                "Replace this with the project's answer.",
              )
            ) {
              alreadyScaffolded = true
            } else {
              throw new Error(
                `/ekatlas_init expects an uninitialised workspace or a fresh scaffold; ${projectPath} is already in use`,
              )
            }
          } else if (existsSync(join(directory, ".ekatlas"))) {
            throw new Error(
              `/ekatlas_init expects an uninitialised workspace or a fresh scaffold; ${join(directory, ".ekatlas")} is already in use`,
            )
          }
          const input: any = {
            sessionID,
            text: instructions(
              frameworkUrl,
              frameworkDirectory,
              projectDirectory,
              prompt.text,
              alreadyScaffolded,
            ),
            delivery,
          }
          input.skills = [{ id: SKILL_ID }]
          await ctx.session.prompt(input)
        },
      })

      editor.add({
        name: "ekatlas_auto",
        description:
          "Finish the current task without asking for approval; do not create a revision",
        execute: async ({ sessionID, prompt, delivery }) => {
          const project = findProject(directory)
          if (!project) {
            throw new Error(
              "/ekatlas_auto expects an ekatlas project; run /ekatlas_init first",
            )
          }
          const key = String(sessionID)
          const text =
            typeof prompt.text === "string" ? prompt.text.trim() : ""

          if (text.toLowerCase() === "off") {
            autonomous.delete(key)
            await ctx.session.instructions.entry
              .remove({ sessionID, key: "ekatlas-autonomy" })
              .catch(() => undefined)
            await ctx.session.prompt({
              sessionID,
              text: "Autonomous mode is off.",
              delivery,
            })
            return
          }

          autonomous.add(key)
          await ctx.session.instructions.entry.put({
            sessionID,
            key: "ekatlas-autonomy",
            value: AUTONOMY,
          })

          const task = text.toLowerCase() === "on" ? "" : text
          await ctx.session.prompt({
            sessionID,
            text: task
              ? `Autonomous mode is on. Work this request to completion:\n\n${task}\n\nDo not stop between layers or ask for approval to edit. Finish the task; do not create a revision.`
              : "Autonomous mode is on. Continue the current task; finish it without asking for approval to edit, and do not create a revision.",
            skills: [{ id: SKILL_ID }],
            delivery,
          })
        },
      })
    })

    const timer = setInterval(() => {
      const root = projectRoot(directory) ?? directory
      void scan(ctx, root, join(root, ".ekatlas", "requests"))
    }, REQUEST_POLL_MS)

    const lastFailure = new Map<string, string>()
    const lastRun = new Map<string, number>()
    const controller = new AbortController()
    void (async () => {
      try {
        for await (const event of ctx.event.subscribe({
          types: ["session.idle"],
          signal: controller.signal,
        })) {
          const sessionID = (event as { sessionID?: string }).sessionID
          if (!sessionID) continue
          const project = findProject(directory)
          if (!project) continue
          const now = Date.now()
          if ((lastRun.get(sessionID) ?? 0) + CHECK_COOLDOWN_MS > now) continue
          lastRun.set(sessionID, now)
          let parentID: string | undefined
          try {
            const info = await ctx.session.get({ sessionID })
            parentID = (info as { parentID?: string }).parentID
          } catch {
            continue
          }
          if (parentID) continue
          if (!(await hasChanges(project.root))) continue
          const failure = await projectFailure(project.root, project.package)
          if (!failure) {
            lastFailure.delete(sessionID)
            await ctx.session.instructions.entry
              .remove({ sessionID, key: "ekatlas-check" })
              .catch(() => undefined)
            continue
          }
          if (lastFailure.get(sessionID) === failure) continue
          lastFailure.set(sessionID, failure)
          await ctx.session.instructions.entry.put({
            sessionID,
            key: "ekatlas-check",
            value: failure,
          })
        }
      } catch {
        // The subscription ended because the plugin unloaded.
      }
    })()

    return () => {
      clearInterval(timer)
      controller.abort()
    }
  },
})
