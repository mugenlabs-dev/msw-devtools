import { useCallback, useId, useMemo, useState } from "react";
import { deletePanelMock, isPanelMock } from "#/msw/panel-mocks";
import { MousePointerClick } from "#/plugin/icons";
import { JsonEditor } from "#/plugin/json-editor";
import { useRegistryDescriptors } from "#/plugin/operation-list/hooks";
import { hasOverrides } from "#/plugin/operation-list/utils";
import { focusableInputStyle, theme } from "#/plugin/theme";
import { mockRegistry } from "#/registry/registry";
import { jsonOverrideFor, resolveActiveVariant } from "#/registry/types";
import { MAX_DELAY_MS, useMockStore } from "#/store/store";
import { ErrorOverrideSelector } from "./error-override-selector";
import { HeadersEditor } from "./headers-editor";
import { useDetailHandlers } from "./hooks";
import { OperationDetailHeader } from "./operation-detail-header";
import { StatusCodeInput } from "./status-code-input";
import type { OperationDetailProps } from "./types";
import { getDerivedState } from "./utils";
import { VariantSelector } from "./variant-selector";

const controlGroupStyle = {
  alignItems: "center",
  display: "flex",
  gap: theme.spacing.lg,
} as const;

const controlLabelStyle = {
  color: theme.colors.textSecondary,
  fontSize: theme.fontSize.md,
  fontWeight: 600,
  textTransform: "uppercase",
  whiteSpace: "nowrap",
} as const;

const WAITING_TEXT = "// Waiting for first request...";

const NO_JSON_TEXT =
  "// No JSON to show. The response is not JSON, has no body, or is too long for the editor.";

const OperationDetailInner = ({
  onDeleted,
  operationName,
}: {
  onDeleted: (() => void) | undefined;
  operationName: string;
}) => {
  const handlers = useDetailHandlers(operationName);
  const { config } = handlers;

  const descriptor = mockRegistry.get(operationName);

  const activeVariant = descriptor && resolveActiveVariant(descriptor, config?.activeVariantId);
  const jsonOverride = config ? jsonOverrideFor(config, activeVariant) : null;
  const hasJsonOverride = jsonOverride != null && jsonOverride !== "";
  // What the selected variant answered with. What another one gave says nothing of it.
  const answeringVariantId = activeVariant?.id;
  const captured = useMockStore((s) =>
    answeringVariantId === undefined
      ? undefined
      : s.capturedResponseData.get(operationName)?.get(answeringVariantId)
  );

  const jsonValue = useMemo(() => {
    if (hasJsonOverride) {
      return jsonOverride;
    }
    if (captured?.json === undefined) {
      return WAITING_TEXT;
    }
    return captured.json ?? NO_JSON_TEXT;
  }, [hasJsonOverride, jsonOverride, captured]);

  const headersPanelId = useId();
  // Edited headers are open, so an edit is never out of view, until the button says otherwise.
  const [headersChoice, setHeadersChoice] = useState<boolean | null>(null);
  const isHeadersOpen = headersChoice ?? config?.customHeaders != null;
  const toggleHeaders = useCallback(() => {
    setHeadersChoice(!isHeadersOpen);
  }, [isHeadersOpen]);

  // Counts resets: the editors are made again after one, so a keystroke that
  // was still waiting to be saved cannot bring the old text back. They are made
  // again for another variant too, so that keystroke cannot land on it.
  const [resetCount, setResetCount] = useState(0);
  const editorKey = `${resetCount} ${activeVariant?.id}`;
  const { handleErrorOverrideChange, handleResetAll } = handlers;
  const resetAll = useCallback(() => {
    handleResetAll();
    setResetCount((count) => count + 1);
  }, [handleResetAll]);
  const turnErrorOff = useCallback(() => {
    handleErrorOverrideChange(null);
  }, [handleErrorOverrideChange]);

  if (descriptor == null || config == null) {
    return null;
  }

  const derived = getDerivedState(descriptor, config, captured);

  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        minHeight: 0,
        // Without it a long address makes the pane wider than the panel.
        minWidth: 0,
      }}
    >
      {/* Sticky header — stays fixed at top of detail pane */}
      <div
        style={{
          borderBottom: `1px solid ${theme.colors.border}`,
          flexShrink: 0,
          padding: theme.spacing.xl,
        }}
      >
        <OperationDetailHeader
          config={config}
          onDelete={
            isPanelMock(operationName)
              ? () => {
                  deletePanelMock(operationName);
                  onDeleted?.();
                }
              : undefined
          }
          onResetAll={hasOverrides(config, activeVariant) ? resetAll : undefined}
          onToggle={handlers.handleToggle}
          operationName={operationName}
          typeBadge={derived.typeBadge}
        />
      </div>

      {/* Scrollable content */}
      <div
        style={{
          display: "flex",
          flex: 1,
          flexDirection: "column",
          gap: theme.spacing.lg,
          overflow: "auto",
          overscrollBehavior: "contain",
          padding: theme.spacing.xl,
        }}
      >
        {/* What is answered, on one line that wraps: status or error, delay, variant, headers. */}
        <div
          style={{
            alignItems: "center",
            columnGap: theme.spacing.xl,
            display: "flex",
            flexWrap: "wrap",
            rowGap: theme.spacing.md,
          }}
        >
          <div style={controlGroupStyle}>
            <StatusCodeInput
              config={config}
              effectiveStatusCode={derived.effectiveStatusCode}
              onStatusCodeChange={handlers.handleStatusCodeChange}
              onStatusCodeReset={handlers.handleStatusCodeReset}
              operationName={operationName}
            />
          </div>

          <ErrorOverrideSelector
            onChange={handlers.handleErrorOverrideChange}
            operationName={operationName}
            value={config.errorOverride}
          />

          <div style={controlGroupStyle}>
            <label htmlFor={`delay-${operationName}`} style={controlLabelStyle}>
              Delay
            </label>
            <input
              data-msw-dt-input=""
              id={`delay-${operationName}`}
              max={MAX_DELAY_MS}
              min={0}
              onChange={handlers.handleDelayChange}
              step={100}
              style={{
                background: theme.colors.surface,
                border: `1px solid ${config.delay > 0 ? theme.colors.borderActive : theme.colors.borderField}`,
                borderRadius: theme.radius.lg,
                color: theme.colors.textPrimary,
                fontSize: theme.fontSize.base,
                ...focusableInputStyle,
                padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
                width: "64px",
              }}
              type="number"
              value={config.delay}
            />
            <span style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.md }}>ms</span>
          </div>

          {/* With one variant there is nothing to choose. */}
          {descriptor.variants.length > 1 ? (
            <VariantSelector
              activeVariantId={activeVariant?.id ?? config.activeVariantId}
              onVariantChange={handlers.handleVariantChange}
              operationName={operationName}
              variants={descriptor.variants}
            />
          ) : null}

          <button
            aria-controls={headersPanelId}
            aria-expanded={isHeadersOpen}
            data-msw-dt-input=""
            onClick={toggleHeaders}
            style={{
              background: isHeadersOpen ? theme.colors.accentBg : "transparent",
              border: `1px solid ${derived.hasHeadersOverride ? theme.colors.borderActive : theme.colors.borderInput}`,
              borderRadius: theme.radius.md,
              color: isHeadersOpen ? theme.colors.accentLight : theme.colors.textSecondary,
              cursor: "pointer",
              fontSize: theme.fontSize.md,
              ...focusableInputStyle,
              padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
            }}
            type="button"
          >
            {derived.hasHeadersOverride ? "Headers (edited)" : "Headers"}
          </button>
        </div>

        {/* A forced error answers alone. The editors stay, so nothing typed in them is lost from view. */}
        {derived.isErrorOverrideActive ? (
          <div
            data-testid="error-override-notice"
            role="status"
            style={{
              alignItems: "center",
              border: `1px solid ${theme.colors.error}`,
              borderRadius: theme.radius.lg,
              color: theme.colors.error,
              display: "flex",
              fontSize: theme.fontSize.md,
              gap: theme.spacing.lg,
              padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
            }}
          >
            <span style={{ flex: 1 }}>
              {config.errorOverride === "networkError"
                ? "Answering with a network error."
                : `Answering with error ${config.errorOverride}.`}{" "}
              The status, headers and body below are not served.
            </span>
            <button
              data-msw-dt-input=""
              onClick={turnErrorOff}
              style={{
                background: "transparent",
                border: `1px solid ${theme.colors.error}`,
                borderRadius: theme.radius.md,
                color: theme.colors.error,
                cursor: "pointer",
                flexShrink: 0,
                fontSize: theme.fontSize.md,
                ...focusableInputStyle,
                padding: `${theme.spacing.xs} ${theme.spacing.lg}`,
              }}
              type="button"
            >
              Turn off
            </button>
          </div>
        ) : null}

        {isHeadersOpen ? (
          <div id={headersPanelId}>
            <HeadersEditor
              effectiveHeaders={derived.effectiveHeaders}
              hasHeadersOverride={derived.hasHeadersOverride}
              key={editorKey}
              onHeadersChange={handlers.handleHeadersChange}
              onHeadersReset={handlers.handleHeadersReset}
              operationName={operationName}
              ownHeaders={derived.ownHeaders}
            />
          </div>
        ) : null}

        <div
          style={{
            display: "flex",
            flex: 1,
            flexDirection: "column",
            minHeight: 0,
          }}
        >
          <JsonEditor
            hasOverride={hasJsonOverride}
            key={editorKey}
            onChange={handlers.handleJsonChange}
            onReset={handlers.handleReset}
            schema={activeVariant?.schema}
            value={jsonValue}
          />
        </div>
      </div>
    </div>
  );
};

export const OperationDetail = ({ onDeleted, operationName }: OperationDetailProps) => {
  // The shown mock can go away: another tab can delete a mock created in the panel.
  const isRegistered = useRegistryDescriptors().some((d) => d.operationName === operationName);

  if (operationName == null || !isRegistered) {
    return (
      <div
        style={{
          alignItems: "center",
          color: theme.colors.textDimmed,
          display: "flex",
          flex: 1,
          flexDirection: "column",
          fontSize: theme.fontSize.lg,
          gap: theme.spacing.lg,
          justifyContent: "center",
        }}
      >
        <MousePointerClick size={32} />
        Select an operation to configure
      </div>
    );
  }

  // Remount per operation so editors with local, debounced state never carry
  // a pending or invalid edit from one operation over to the next.
  return (
    <OperationDetailInner key={operationName} onDeleted={onDeleted} operationName={operationName} />
  );
};
