import { Debouncer } from "@tanstack/pacer";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import type { ResponseSchema, SchemaIssue } from "#/registry/response-schema";
import { findSchemaIssues } from "#/registry/response-schema";

import { AlertCircle, RotateCcw } from "./icons";
import { JsonHighlight } from "./json-highlight";
import { Mark } from "./mark";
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

/** Longer text is shown uncoloured: colouring it on every keystroke would slow typing. */
const HIGHLIGHT_LIMIT = 50_000;

/**
 * What the text field and the coloured layer under it must share, so that
 * every character of one lies exactly over the same character of the other.
 */
const textBoxStyle = {
  fontFamily: theme.fontFamily.mono,
  fontSize: theme.fontSize.base,
  letterSpacing: "normal",
  lineHeight: "1.5",
  margin: 0,
  overflowWrap: "break-word",
  padding: theme.spacing.lg,
  tabSize: 2,
  textAlign: "start",
  textIndent: 0,
  textTransform: "none",
  whiteSpace: "pre-wrap",
  wordSpacing: "normal",
} as const;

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

  let borderColor: string = theme.colors.borderField;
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

  // Reset also drops what was typed and not yet saved: text that is not JSON
  // would otherwise stay in the field, and text still waiting to be saved
  // would be saved after the reset and bring the override back.
  const handleReset = () => {
    debouncer.cancel();
    isEditingRef.current = false;
    setLocalValue(value);
    setIsValid(true);
    onReset();
  };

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
          gap: theme.spacing.md,
        }}
      >
        <label
          htmlFor={textareaId}
          style={{
            color: theme.colors.textSecondary,
            fontSize: theme.fontSize.md,
            fontWeight: 600,
            textTransform: "uppercase",
          }}
        >
          Response JSON
        </label>
        {hasOverride ? <Mark label="edited" /> : null}
        <div style={{ display: "flex", gap: theme.spacing.md, marginLeft: "auto" }}>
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
              onClick={handleReset}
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
                minHeight: "22px",
                padding: `0 ${theme.spacing.lg}`,
                transition: transition("background"),
              }}
              type="button"
              {...resetHover.hoverProps}
            >
              <RotateCcw size={12} /> Reset
            </button>
          ) : null}
        </div>
      </div>
      {/*
        The text field is see-through and lies over a layer that shows its text
        in colour. Neither scrolls: the box around them does, so both are
        always the same width and move together.
      */}
      <div
        data-msw-dt-input-box=""
        style={{
          background: theme.colors.surface,
          border: `1px solid ${borderColor}`,
          borderRadius: theme.radius.lg,
          display: "flex",
          // A basis in px: with no height to fill, the box is its minimum height and scrolls.
          flex: "1 1 0px",
          flexDirection: "column",
          minHeight: "120px",
          ...focusableInputStyle,
          overflow: "auto",
          resize: "vertical",
        }}
      >
        {/* As tall as the text, and never shorter than the box, so a click anywhere lands in the field. */}
        <div style={{ flex: "1 0 auto", position: "relative" }}>
          <pre
            aria-hidden="true"
            data-testid="json-highlight"
            style={{ ...textBoxStyle, color: theme.colors.textPrimary, pointerEvents: "none" }}
          >
            <JsonHighlight isColoured={localValue.length <= HIGHLIGHT_LIMIT} text={localValue} />
            {/* A last line that is empty has no height without something on it. */}
            {localValue.endsWith("\n") ? " " : null}
          </pre>
          <textarea
            aria-invalid={isValid ? undefined : true}
            id={textareaId}
            onChange={handleChange}
            spellCheck={false}
            style={{
              ...textBoxStyle,
              background: "transparent",
              border: 0,
              boxSizing: "border-box",
              caretColor: theme.colors.textPrimary,
              color: "transparent",
              height: "100%",
              inset: 0,
              outline: "none",
              overflow: "hidden",
              position: "absolute",
              resize: "none",
              width: "100%",
            }}
            value={localValue}
          />
        </div>
      </div>
      {hasSchemaIssues ? <SchemaIssueList issues={schemaIssues} /> : null}
    </div>
  );
};
