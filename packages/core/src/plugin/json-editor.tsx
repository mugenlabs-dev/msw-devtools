import { Debouncer } from "@tanstack/pacer";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import type { ResponseSchema, SchemaIssue } from "#/registry/response-schema";
import { findSchemaIssues } from "#/registry/response-schema";

import { AlertCircle, RotateCcw } from "./icons";
import { focusableInputStyle, theme, transition } from "./theme";
import { useHover } from "./use-hover";

interface JsonEditorProps {
  hasOverride: boolean;
  onChange: (json: string) => void;
  onReset: () => void;
  /** When given, the ways the JSON differs from it are listed under the editor. */
  schema?: ResponseSchema | undefined;
  value: string;
}

const DEBOUNCE_WAIT = 600;

const NO_ISSUES: SchemaIssue[] = [];

/**
 * Where `text` differs from `schema`. Empty without a schema and while the
 * text is not JSON, which has its own message. A check that finishes after
 * the text or the schema changed is dropped.
 */
const useSchemaIssues = (schema: ResponseSchema | undefined, text: string): SchemaIssue[] => {
  const [issues, setIssues] = useState(NO_ISSUES);

  useEffect(() => {
    let parsed: unknown;
    try {
      parsed = schema ? JSON.parse(text) : undefined;
    } catch {
      setIssues(NO_ISSUES);
      return;
    }
    if (!schema) {
      setIssues(NO_ISSUES);
      return;
    }
    let isCurrent = true;
    findSchemaIssues(schema, parsed)
      .then((found) => {
        if (isCurrent) {
          setIssues(found.length > 0 ? found : NO_ISSUES);
        }
      })
      .catch(() => {
        // findSchemaIssues reports a failing schema as an issue and does not reject.
      });
    return () => {
      isCurrent = false;
    };
  }, [schema, text]);

  return issues;
};

const SchemaIssueList = ({ issues }: { issues: SchemaIssue[] }) => (
  <div
    data-testid="schema-issues"
    role="status"
    style={{
      background: `color-mix(in oklch, ${theme.colors.warningBg} 45%, ${theme.colors.background})`,
      border: `1px solid color-mix(in oklch, ${theme.colors.warning} 35%, transparent)`,
      borderRadius: theme.radius.md,
      display: "flex",
      flexDirection: "column",
      flexShrink: 0,
      fontSize: theme.fontSize.md,
      gap: theme.spacing.xs,
      maxHeight: "96px",
      overflowY: "auto",
      padding: `${theme.spacing.md} ${theme.spacing.lg}`,
    }}
  >
    <span style={{ color: theme.colors.warning, fontWeight: 600 }}>
      Doesn't match the schema ({issues.length}). Still served as written.
    </span>
    <ul style={{ display: "contents", listStyle: "none" }}>
      {issues.map((issue) => (
        <li
          key={`${issue.path} ${issue.message}`}
          style={{ color: theme.colors.textPrimary, display: "flex", gap: theme.spacing.lg }}
        >
          {issue.path === "" ? null : (
            <code
              style={{
                color: theme.colors.warning,
                fontFamily: theme.fontFamily.mono,
                whiteSpace: "nowrap",
              }}
            >
              {issue.path}
            </code>
          )}
          <span>{issue.message}</span>
        </li>
      ))}
    </ul>
  </div>
);

export const JsonEditor = ({ value, onChange, onReset, hasOverride, schema }: JsonEditorProps) => {
  const textareaId = useId();
  const [localValue, setLocalValue] = useState(value);
  const [isValid, setIsValid] = useState(true);
  // Tracks unsaved keystrokes not yet committed via the debounced onChange, so
  // that incoming captured-data updates don't clobber what the user is typing.
  const isEditingRef = useRef(false);
  const resetHover = useHover();
  const schemaIssues = useSchemaIssues(schema, localValue);
  const hasSchemaIssues = isValid && schemaIssues.length > 0;

  let borderColor: string = theme.colors.border;
  if (!isValid) {
    borderColor = theme.colors.error;
  } else if (hasSchemaIssues) {
    borderColor = theme.colors.warning;
  }

  const debouncer = useMemo(
    () =>
      new Debouncer(
        (json: string) => {
          onChange(json);
        },
        { wait: DEBOUNCE_WAIT }
      ),
    [onChange]
  );

  useEffect(
    () => () => {
      debouncer.cancel();
    },
    [debouncer]
  );

  useEffect(() => {
    // Once the external value catches up with the local edits (the debounced
    // commit landed), or there is nothing pending, editing is done.
    if (value === localValue) {
      isEditingRef.current = false;
      return;
    }
    // Preserve unsaved keystrokes instead of overwriting them with incoming
    // captured-data changes.
    if (isEditingRef.current) {
      return;
    }
    setLocalValue(value);
    setIsValid(true);
    debouncer.cancel();
  }, [value, localValue, debouncer]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      isEditingRef.current = true;
      setLocalValue(newValue);

      try {
        JSON.parse(newValue);
        setIsValid(true);
        debouncer.maybeExecute(newValue);
      } catch {
        setIsValid(false);
        debouncer.cancel();
      }
    },
    [debouncer]
  );

  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        gap: theme.spacing.md,
        minHeight: 0,
      }}
    >
      <div
        style={{
          alignItems: "center",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <label
          htmlFor={textareaId}
          style={{
            color: theme.colors.textLabel,
            fontSize: theme.fontSize.md,
            fontWeight: 600,
            textTransform: "uppercase",
          }}
        >
          Response JSON {hasOverride ? "(custom)" : null}
        </label>
        <div style={{ display: "flex", gap: theme.spacing.md }}>
          {!isValid && (
            <span
              style={{
                alignItems: "center",
                color: theme.colors.error,
                display: "inline-flex",
                fontSize: theme.fontSize.md,
                fontWeight: 500,
                gap: theme.spacing.xs,
              }}
            >
              <AlertCircle size={13} /> Invalid JSON
            </span>
          )}
          {hasOverride ? (
            <button
              onClick={onReset}
              style={{
                alignItems: "center",
                background: resetHover.isHovered
                  ? theme.colors.surfaceHoverStrong
                  : theme.colors.surfaceHover,
                border: `1px solid ${theme.colors.borderInput}`,
                borderRadius: theme.radius.md,
                color: theme.colors.textDisabled,
                cursor: "pointer",
                display: "inline-flex",
                fontSize: theme.fontSize.md,
                gap: theme.spacing.xs,
                padding: `${theme.spacing.xs} ${theme.spacing.lg}`,
                transition: transition("background"),
              }}
              type="button"
              {...resetHover.hoverProps}
            >
              <RotateCcw size={12} /> Reset to Default
            </button>
          ) : null}
        </div>
      </div>
      <textarea
        aria-invalid={isValid ? undefined : true}
        data-msw-dt-input=""
        id={textareaId}
        onChange={handleChange}
        spellCheck={false}
        style={{
          background: theme.colors.surface,
          border: `1px solid ${borderColor}`,
          borderRadius: theme.radius.lg,
          color: theme.colors.textPrimary,
          flex: 1,
          fontFamily: theme.fontFamily.mono,
          fontSize: theme.fontSize.base,
          lineHeight: "1.5",
          minHeight: "120px",
          ...focusableInputStyle,
          padding: theme.spacing.lg,
          resize: "vertical",
        }}
        value={localValue}
      />
      {hasSchemaIssues ? <SchemaIssueList issues={schemaIssues} /> : null}
    </div>
  );
};
