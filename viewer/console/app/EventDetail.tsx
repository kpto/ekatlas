"use client";

import { useEffect, useId, useRef } from "react";

import styles from "./iteration.module.css";

export type JsonTree =
  | { kind: "object"; entries: [string, JsonTree][] }
  | { kind: "array"; items: JsonTree[] }
  | { kind: "scalar"; text: string; tone?: string };

export type Detail = {
  id: string;
  code: string;
  type: string;
  when: string;
  title: string;
  rows: [string, JsonTree][];
};

export function StructuredValue({ value }: { value: JsonTree }) {
  if (value.kind === "scalar") {
    return (
      <span className={styles.value} data-tone={value.tone ?? "string"}>
        {value.text}
      </span>
    );
  }
  if (value.kind === "array") {
    return (
      <ol className={styles.array}>
        {value.items.map((item, index) => (
          <li key={index}>
            <StructuredValue value={item} />
          </li>
        ))}
      </ol>
    );
  }
  return (
    <dl className={styles.object}>
      {value.entries.map(([key, item]) => (
        <div key={key} className={styles.valueRow}>
          <dt>{key}</dt>
          <dd>
            <StructuredValue value={item} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function EventDetailDialog({
  detail,
  canFocus,
  onClose,
  onFocus,
}: {
  detail: Detail;
  canFocus: boolean;
  onClose: () => void;
  onFocus?: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const titleId = `event-detail-${useId().replaceAll(":", "")}`;

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className={styles.overlay}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className={styles.dialogHead}>
          <h2 id={titleId}>
            {detail.code} · {detail.type}
          </h2>
          <p>{detail.when ? `${detail.when} · ${detail.id}` : detail.id}</p>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            ref={closeRef}
          >
            close ×
          </button>
        </header>
        <div className={styles.detailBody}>
          <h3 className={styles.detailTitle}>{detail.title}</h3>
          <dl className={styles.detailRows}>
            {detail.rows.map(([label, value]) => (
              <div key={label} className={styles.detailRow}>
                <dt>{label}</dt>
                <dd>
                  <StructuredValue value={value} />
                </dd>
              </div>
            ))}
          </dl>
          {canFocus && onFocus ? (
            <button
              type="button"
              className={styles.focusLink}
              onClick={onFocus}
            >
              open focused view →
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
