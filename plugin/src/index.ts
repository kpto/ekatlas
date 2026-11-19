import { execFile } from "node:child_process"
import { existsSync, readdirSync } from "node:fs"
import { readdir, readFile, rename } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

import { Plugin, Skill } from "@opencode/plugin"

/**
 * The entry point for a kg-build-system project.
 *
 * It teaches four things the source cannot say by itself: the design skill is
 * attached when design work starts, five invariants ride every request, generated artifacts
 * are protected by the project's permissions, and a failed `kbs check` or test
 * run is fed back to the session that caused it.
 */

type Options = {
  frameworkUrl?: string
  frameworkDirectory?: string
  projectDirectory?: string
}

const DEFAULT_URL = "https://github.com/kpto/kg-build-system"
const DEFAULT_FRAMEWORK_DIRECTORY = "kg-build-system"
const DEFAULT_PROJECT_DIRECTORY = "graph"
const REQUEST_POLL_MS = 1000
const CHECK_COOLDOWN_MS = 30_000
const SKILL_ID = "kg-design"

const INVARIANTS = `This is a kg-build-system project. Change declarations, never generated build artifacts.
Every declaration states a Meaning: a purpose with a user, claims and limitations.
An adapter decodes only; every transformation is a declared relation, stage or step.
A target is a consumer: add it only when the graph's purpose names who consumes it.
Read only this workspace and the sources the user names; use the framework checkout inside it.
Run \`kbs check\` and the project tests before reporting done.`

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

type KbsProject = { root: string; package: string }

function findProject(directory: string): KbsProject | undefined {
  for (const root of [join(directory, "graph"), directory]) {
    if (!existsSync(join(root, "notebook", "config.json"))) continue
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
    "kbs",
    "check",
    "--project",
    packageName,
  ])
  if (check.code !== 0) {
    return `kbs check failed\n${tail(check.output)}`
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
      console.error(`[kbs] request failed: ${String(error)}`)
    }
  }
}

function instructions(
  frameworkUrl: string,
  frameworkDirectory: string,
  projectDirectory: string,
  request: string,
): string {
  const extra = request.trim()
    ? `\nThe user also said: ${request.trim()}\n`
    : ""
  return `Initialise a kg-build-system project in this empty directory.
${extra}
A graph is an argument, so start with the argument. Before you run anything,
ask the user this, and wait for the answer:

  "What should this graph be for? Tell me the question it should answer, who
   will use it, one thing it must not claim, and who will consume the graph."

Do not run a command until the user answers. If the request above already
states these, do not ask again; use it. If the answer cannot fill the purpose
the project's tests demand, ask exactly one follow-up and then proceed with what
you have; do not invent a purpose on the user's behalf.

This is a declaration-first framework. The declaration is the product and the
build is replaceable. Read its philosophy after step 1 with
\`uv run --project ${frameworkDirectory} kbs guide\`.

Preconditions, after the user answers:
1. Run \`ls -A\`. If anything is listed, stop and say that /kbs_init expects an
   empty directory. Do not delete or move what is there.
2. If \`uv\` is not on PATH, stop and say so.

Steps, in order:
1. \`git clone ${frameworkUrl} ${frameworkDirectory}\`
   Use the checkout you cloned for all framework reading; do not read another
   copy of the framework on the host.
2. \`uv run --project ${frameworkDirectory} kbs init ${projectDirectory}\`
3. Write \`opencode.json\` in this directory (the workspace root) with edit-deny
   rules for \`${projectDirectory}/build/*\`, \`${projectDirectory}/notebook/records/views/*\`
   and \`${projectDirectory}/exports/*\`, copying the shape from
   \`${projectDirectory}/.opencode/opencode.json\`. This is how generated
   artifacts become read-only for the rest of the session.
4. \`cd ${projectDirectory} && uv sync\`
5. \`uv run kbs check --project project\`
6. \`uv run kbs workflow --project project\`
7. \`uv run pytest -q\`

Step 7 is expected to fail on a fresh project: the template's tests demand an
answered START-HERE.md and a graph declaration with a purpose. That failure is
the next task, not a defect.

Then encode the user's answer, and only their answer:
- fill section 1 of \`START-HERE.md\` in their words: the question, the user,
  what it must not claim, and who consumes it;
- replace the placeholder purpose in \`${projectDirectory}/project/graph/graph.py\`
  with the same purpose, keeping the declaration's existing shape;
- add a limitation for the thing the user said it must not claim;
- rerun \`uv run pytest -q\`. Stop when it is green, or when only the user can
  decide what to write. Never edit the tests, the template or the notebook to
  make a check pass.

Rules:
- Report every command with its exit status. Stop at the first failure and quote
  the failing output rather than retrying with a different command.
- Never edit a built artifact, generated notebook view or lockfile to make a step
  pass. If a check fails, read the declaration it names and change that.
- Do not invent files the template does not contain. The template is the
  starting point; the user's graph is written later.
- Add a target only when the answer names a consumer; no consumer, no target.
- Finish with: the project path, \`uv run kbs notebook status\`, the two
  failing design tests, and the single next command the user should run.`
}

export default Plugin.define({
  id: "kbs",
  async setup(ctx) {
    const options = (ctx.options ?? {}) as Options
    const frameworkUrl = options.frameworkUrl ?? DEFAULT_URL
    const frameworkDirectory =
      options.frameworkDirectory ?? DEFAULT_FRAMEWORK_DIRECTORY
    const projectDirectory =
      options.projectDirectory ?? DEFAULT_PROJECT_DIRECTORY
    const directory = ctx.location.directory

    const skillFile = fileURLToPath(
      new URL("../skills/kg-design/SKILL.md", import.meta.url),
    )
    let skillContent = ""
    try {
      skillContent = await readFile(skillFile, "utf8")
    } catch (error) {
      console.error(`[kbs] skill not found: ${String(error)}`)
    }
    if (skillContent && (ctx as any).skill?.transform) {
      await (ctx as any).skill.transform((editor: any) => {
        editor.add({
          id: Skill.ID.make(SKILL_ID),
          name: Skill.Name.make("KG design"),
          description:
            "How to change a kg-build-system graph: declarations, meanings, workflow steps, adapters and targets",
          path: Skill.Info.fields.path.make(skillFile),
          content: skillContent,
        })
      })
    }

    // The skill is a manual, not a mantra: attach it where design work starts
    // and after a session loses its history, not on every prompt. The five
    // invariants in `context` are what ride every request.
    const skillAttached = new Set<string>()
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
        name: "kbs_init",
        description:
          "Ask what the graph is for, then initialise a kg-build-system project in the current empty directory",
        execute: async ({ sessionID, prompt, delivery }) => {
          let entries: string[]
          try {
            entries = await readdir(directory)
          } catch (error) {
            throw new Error(`cannot read ${directory}: ${String(error)}`)
          }
          if (entries.length > 0) {
            const listed = entries.slice(0, 6).join(", ")
            throw new Error(
              `/kbs_init expects an empty directory; ${directory} contains ${listed}`,
            )
          }
          const input: any = {
            sessionID,
            text: instructions(
              frameworkUrl,
              frameworkDirectory,
              projectDirectory,
              prompt.text,
            ),
            delivery,
          }
          input.skills = [{ id: SKILL_ID }]
          await ctx.session.prompt(input)
        },
      })
    })

    const timer = setInterval(() => {
      const root = projectRoot(directory) ?? directory
      void scan(ctx, root, join(root, ".kbs", "requests"))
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
              .remove({ sessionID, key: "kbs:check" })
              .catch(() => undefined)
            continue
          }
          if (lastFailure.get(sessionID) === failure) continue
          lastFailure.set(sessionID, failure)
          await ctx.session.instructions.entry.put({
            sessionID,
            key: "kbs:check",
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
