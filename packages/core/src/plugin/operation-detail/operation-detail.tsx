import { useMemo } from "react";
import { deletePanelMock, isPanelMock } from "#/msw/panel-mocks";
import { MousePointerClick } from "#/plugin/icons";
import { JsonEditor } from "#/plugin/json-editor";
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

const OperationDetailInner = ({
  onDeleted,
  operationName,
}: {
  onDeleted: (() => void) | undefined;
  operationName: string;
}) => {
  const handlers = useDetailHandlers(operationName);
  const { config } = handlers;
  const capturedData = useMockStore((s) => s.capturedResponseData.get(operationName));

  const descriptor = mockRegistry.get(operationName);

  const activeVariant = descriptor && resolveActiveVariant(descriptor, config?.activeVariantId);
  const jsonOverride = config ? jsonOverrideFor(config, activeVariant) : null;
  const hasJsonOverride = jsonOverride != null && jsonOverride !== "";

  const jsonValue = useMemo(() => {
    if (hasJsonOverride) {
      return jsonOverride;
    }
    if (capturedData != null) {
      return capturedData;
    }
    return "// Waiting for first request...";
  }, [hasJsonOverride, jsonOverride, capturedData]);

  if (descriptor == null || config == null) {
    return null;
  }

  const derived = getDerivedState(descriptor, config);

  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        minHeight: 0,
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
          gap: theme.spacing.xl,
          overflow: "auto",
          overscrollBehavior: "contain",
          padding: theme.spacing.xl,
        }}
      >
        <VariantSelector
          activeVariantId={activeVariant?.id ?? config.activeVariantId}
          onVariantChange={handlers.handleVariantChange}
          operationName={operationName}
          variants={descriptor.variants}
        />

        {/* Error Override */}
        <ErrorOverrideSelector
          onChange={handlers.handleErrorOverrideChange}
          operationName={operationName}
          value={config.errorOverride}
        />

        {/* Delay and Status row */}
        <div
          style={{
            alignItems: "center",
            display: "flex",
            flexWrap: "wrap",
            gap: theme.spacing.lg,
          }}
        >
          <label
            htmlFor={`delay-${operationName}`}
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.fontSize.md,
              fontWeight: 600,
              textTransform: "uppercase",
              whiteSpace: "nowrap",
            }}
          >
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
              border: `1px solid ${theme.colors.borderInput}`,
              borderRadius: theme.radius.lg,
              color: theme.colors.textPrimary,
              fontSize: theme.fontSize.base,
              ...focusableInputStyle,
              padding: `${theme.spacing.sm} ${theme.spacing.lg}`,
              width: "70px",
            }}
            type="number"
            value={config.delay}
          />
          <span style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.md }}>ms</span>
          {!derived.isErrorOverrideActive && (
            <StatusCodeInput
              config={config}
              effectiveStatusCode={derived.effectiveStatusCode}
              onStatusCodeChange={handlers.handleStatusCodeChange}
              onStatusCodeReset={handlers.handleStatusCodeReset}
              operationName={operationName}
            />
          )}
        </div>

        {/* Headers editor */}
        {!derived.isErrorOverrideActive && (
          <HeadersEditor
            effectiveHeaders={derived.effectiveHeaders}
            hasHeadersOverride={derived.hasHeadersOverride}
            onHeadersChange={handlers.handleHeadersChange}
            onHeadersReset={handlers.handleHeadersReset}
            operationName={operationName}
          />
        )}

        {/* JSON Editor */}
        {!derived.isErrorOverrideActive && (
          <JsonEditor
            hasOverride={hasJsonOverride}
            onChange={handlers.handleJsonChange}
            onReset={handlers.handleReset}
            schema={activeVariant?.schema}
            value={jsonValue}
          />
        )}

        {derived.isErrorOverrideActive ? (
          <div
            style={{
              alignItems: "center",
              border: `1px dashed ${theme.colors.error}`,
              borderRadius: theme.radius.lg,
              color: theme.colors.error,
              display: "flex",
              flex: 1,
              fontSize: theme.fontSize.lg,
              justifyContent: "center",
            }}
          >
            {config.errorOverride === "networkError"
              ? "Network error -- no response body"
              : `Error override active: ${config.errorOverride}`}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export const OperationDetail = ({ onDeleted, operationName }: OperationDetailProps) => {
  if (operationName == null || operationName === "") {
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
