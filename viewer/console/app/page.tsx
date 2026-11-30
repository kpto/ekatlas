"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Control,
  Empty,
  Field,
  Hint,
  Label,
  Meta,
  Panel,
  PanelHeader,
  RowButton,
} from "@ekatlas/design";

import { ConceptMark, ConceptPill, CONCEPTS, conceptFor } from "./concepts";
import { EventDetailDialog, type Detail } from "./EventDetail";
import { IterationGraph } from "./IterationGraph";
import styles from "./page.module.css";

type FieldValue = { label: string; value: string; kind?: string; tone?: string };
type Link = { id: string; kind: string; title?: string; role?: string };
type Entity = {
  id: string;
  kind: string;
  title: string;
  summary?: string;
  created?: string;
  state?: string;
  fields?: FieldValue[];
  links?: Link[];
  message?: string;
};
type EventRef = { kind: string; id: string };
type TimelineEvent = {
  id: string;
  type: string;
  timestamp: string;
  title: string;
  refs?: EventRef[];
  prev?: string[];
  revision_id?: string | null;
};
type GraphPayload = { project?: string; objects?: Entity[]; timeline?: TimelineEvent[] };
type ConfigPayload = { project?: string; dataDir?: string };

const TABS = [
  { id: "iteration", label: "Iteration" },
  { id: "revisions", label: "Revisions", kind: "revision" },
  { id: "eval_designs", label: "Eval designs", kind: "evaluation_design" },
  { id: "eval_runs", label: "Eval runs", kind: "evaluation_run" },
  { id: "findings", label: "Findings", kind: "finding" },
  { id: "proposals", label: "Proposals", kind: "proposal" },
] as const;

type TabID = (typeof TABS)[number]["id"];

const KIND_TAB: Record<string, TabID> = {
  revision: "revisions",
  evaluation_design: "eval_designs",
  evaluation_run: "eval_runs",
  finding: "findings",
  proposal: "proposals",
};

function time(value?: string): string {
  const date = new Date(value || "");
  return Number.isNaN(date.getTime()) ? String(value || "") : date.toLocaleString();
}

function short(value?: string): string {
  return String(value || "").replace(/^KG-/, "").slice(0, 12);
}

function shortTime(value?: string): string {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return String(value || "");
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function newestFirst(entities: Entity[]): Entity[] {
  return entities
    .slice()
    .sort((left, right) => {
      const byTime = String(right.created ?? "").localeCompare(String(left.created ?? ""));
      return byTime || String(right.id).localeCompare(String(left.id));
    });
}

function EntityCard({
  entity,
  onOpen,
  onOpenDetail,
  onOpenDependencies,
  focus,
}: {
  entity: Entity;
  onOpen: (kind: string, id: string) => void;
  onOpenDetail: (code: string) => void;
  onOpenDependencies: (code: string) => void;
  focus: boolean;
}) {
  const concept = conceptFor(entity.kind);
  return (
    <Panel
      className={`${styles.entity} ${focus ? styles.focused : ""}`}
      data-object-id={entity.id}
      style={
        concept
          ? { borderLeftColor: CONCEPTS[concept].color }
          : undefined
      }
    >
      <PanelHeader className={styles.entityHead}>
        {concept ? (
          <ConceptPill concept={concept} />
        ) : (
          <Label>{entity.kind}</Label>
        )}
        <Meta>{time(entity.created)}</Meta>
      </PanelHeader>
      <div className={styles.entityBody}>
        <h2 className={styles.entityTitle}>
          <button
            type="button"
            className={styles.entityTitleButton}
            onClick={() => onOpenDetail(entity.id)}
          >
            {entity.title || entity.id}
          </button>
        </h2>
        {entity.summary && entity.summary !== entity.title ? (
          <Hint className={styles.entitySummary}>{entity.summary}</Hint>
        ) : null}
        {entity.fields?.length ? (
          <div className={styles.fields}>
            {entity.fields.map((field) => (
              <Field
                key={`${field.label}:${field.value}`}
                label={field.label}
                value={field.kind === "code" ? <Meta>{field.value}</Meta> : field.value}
              />
            ))}
          </div>
        ) : null}
        {entity.kind === "revision" ? (
          <div className={styles.links}>
            <Control
              type="button"
              onClick={() => onOpenDependencies(entity.id)}
            >
              Open dependency diff →
            </Control>
          </div>
        ) : null}
        {entity.links?.length ? (
          <div className={styles.links}>
            <Label>Links</Label>
            {entity.links.map((link) => {
              const linkConcept = conceptFor(link.kind);
              return (
                <RowButton
                  key={`${link.kind}:${link.id}:${link.role ?? ""}`}
                  className={styles.linkRow}
                  type="button"
                  onClick={() => onOpen(link.kind, link.id)}
                  disabled={!KIND_TAB[link.kind]}
                >
                  {linkConcept ? (
                    <ConceptPill
                      concept={linkConcept}
                      label={link.role || undefined}
                    />
                  ) : (
                    <Meta>{link.role || link.kind}</Meta>
                  )}
                  <span>{link.id}</span>
                </RowButton>
              );
            })}
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

function CatalogPane({
  kind,
  label,
  objects,
  focusId,
  onOpen,
  onOpenDetail,
  onOpenDependencies,
}: {
  kind: string;
  label: string;
  objects: Entity[];
  focusId: string | null;
  onOpen: (kind: string, id: string) => void;
  onOpenDetail: (code: string) => void;
  onOpenDependencies: (code: string) => void;
}) {
  const rows = newestFirst(objects.filter((entity) => entity.kind === kind));
  if (!rows.length) {
    return (
      <Empty className={styles.emptyState}>
        No {label.toLowerCase()} in this ledger.
      </Empty>
    );
  }
  return (
    <div className={styles.catalog} aria-label={label}>
      {rows.map((entity) => (
        <EntityCard
          key={entity.id}
          entity={entity}
          onOpen={onOpen}
          onOpenDetail={onOpenDetail}
          onOpenDependencies={onOpenDependencies}
          focus={focusId === entity.id}
        />
      ))}
    </div>
  );
}

export default function ConsolePage() {
  const [graph, setGraph] = useState<GraphPayload>({});
  const [config, setConfig] = useState<ConfigPayload>({});
  const [active, setActive] = useState<TabID>("iteration");
  const [focusCode, setFocusCode] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, Detail> | null>(null);
  const [detailCode, setDetailCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [relationsResponse, configResponse] = await Promise.all([
          fetch("api/relations.json", { cache: "no-store" }),
          fetch("api/config.json", { cache: "no-store" }),
        ]);
        if (!relationsResponse.ok) {
          throw new Error(`relations request failed: ${relationsResponse.status}`);
        }
        const [relations, projectConfig] = await Promise.all([
          relationsResponse.json() as Promise<GraphPayload>,
          configResponse.ok
            ? (configResponse.json() as Promise<ConfigPayload>)
            : Promise.resolve({}),
        ]);
        if (!mounted) return;
        setGraph(relations);
        setConfig(projectConfig);
        setLoading(false);
      } catch (reason) {
        if (!mounted) return;
        setError(reason instanceof Error ? reason.message : String(reason));
        setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!focusId) return;
    const target = document.querySelector(`[data-object-id="${CSS.escape(focusId)}"]`);
    target?.scrollIntoView({ block: "center" });
    setFocusId(null);
  }, [active, focusId]);

  const objects = graph.objects ?? [];
  const events = graph.timeline ?? [];
  const revisions = objects
    .filter((object) => object.kind === "revision")
    .sort((left, right) => String(left.created ?? "").localeCompare(String(right.created ?? "")));
  const latest = revisions.at(-1);
  const project = graph.project || config.project || "project";
  const activeTab = TABS.find((tab) => tab.id === active) ?? TABS[0];
  const activeKind = "kind" in activeTab ? activeTab.kind : undefined;

  const openLink = useCallback((kind: string, id: string) => {
    const tab = KIND_TAB[kind];
    if (!tab) return;
    setActive(tab);
    setFocusId(id);
  }, []);

  const openDependencies = useCallback((code: string) => {
    setFocusCode(code);
    setActive("iteration");
  }, []);

  const openDetail = useCallback(
    async (code: string) => {
      let known = details;
      if (!known) {
        try {
          const response = await fetch("api/revisions.json", { cache: "no-store" });
          if (!response.ok) return;
          const body = (await response.json()) as {
            details?: Record<string, Detail>;
          };
          known = Object.fromEntries(
            Object.values(body.details ?? {}).map((item) => [item.code, item]),
          );
          setDetails(known);
        } catch {
          return;
        }
      }
      if (known[code]) setDetailCode(code);
    },
    [details],
  );

  useEffect(() => {
    if (!detailCode) return;
    document.body.classList.add(styles.bodyLocked);
    return () => document.body.classList.remove(styles.bodyLocked);
  }, [detailCode]);

  const clearFocusCode = useCallback(() => setFocusCode(null), []);
  const detail = detailCode && details ? details[detailCode] : null;

  return (
    <div className={styles.app}>
      <aside className={styles.rail}>
        <div className={styles.brand}>
          <Label>ekatlas</Label>
          <strong>console</strong>
        </div>
        <nav className={styles.nav} aria-label="Console views">
          {TABS.map((tab) => {
            const count =
              tab.id === "iteration"
                ? events.length
                : "kind" in tab
                  ? objects.filter((object) => object.kind === tab.kind).length
                  : 0;
            const concept = "kind" in tab ? conceptFor(tab.kind) : null;
            return (
              <RowButton
                key={tab.id}
                type="button"
                className={styles.tab}
                data-active={active === tab.id}
                aria-selected={active === tab.id}
                onClick={() => setActive(tab.id)}
              >
                <span className={styles.tabLabel}>
                  {concept ? (
                    <ConceptMark concept={concept} className={styles.tabMark} />
                  ) : null}
                  <span>{tab.label}</span>
                </span>
                {count ? <Meta>{count}</Meta> : null}
              </RowButton>
            );
          })}
        </nav>
        <div className={styles.facts}>
          <Label>{project} / iteration</Label>
          <span className={styles.revision}>{latest?.title || "Iteration ledger"}</span>
          <div className={styles.factMeta}>
            <span className={styles.factRevision}>
              <ConceptMark
                concept="revision"
                className={styles.factMark}
              />
              <Meta>rev {short(latest?.id) || "none"}</Meta>
            </span>
            <Meta>{events.length} events</Meta>
            <Meta>{revisions.length} revisions</Meta>
          </div>
        </div>
      </aside>

      <main className={styles.main}>
        <section
          className={
            active === "iteration"
              ? `${styles.content} ${styles.contentGraph}`
              : styles.content
          }
          aria-label={activeTab.label}
        >
          {loading ? <Empty className={styles.emptyState}>Loading the ledger…</Empty> : null}
          {error ? (
            <Panel className={styles.viewerPanel}>
              <PanelHeader className={styles.viewerHead}>
                <Label>Console API</Label>
                <Meta>unavailable</Meta>
              </PanelHeader>
              <div className={styles.notice}>
                <Hint>{error}</Hint>
                <Hint>
                  Serve the console with <code>Easpel Knowledge Atlas console --project .</code>
                </Hint>
                <Control type="button" onClick={() => window.location.reload()}>
                  Retry
                </Control>
              </div>
            </Panel>
          ) : null}
          {!loading && !error && active === "iteration" ? (
            <IterationGraph
              focusCode={focusCode}
              onFocusOpened={clearFocusCode}
            />
          ) : null}
          {!loading && !error && activeKind ? (
            <CatalogPane
              kind={activeKind}
              label={activeTab.label}
              objects={objects}
              focusId={focusId}
              onOpen={openLink}
              onOpenDetail={openDetail}
              onOpenDependencies={openDependencies}
            />
          ) : null}
        </section>
      </main>
      {detail ? (
        <EventDetailDialog
          detail={detail}
          canFocus={detail.type.startsWith("revision.")}
          onClose={() => setDetailCode(null)}
          onFocus={() => {
            setDetailCode(null);
            openDependencies(detail.code);
          }}
        />
      ) : null}
    </div>
  );
}
