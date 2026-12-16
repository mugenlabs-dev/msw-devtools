import { useCallback, useMemo } from "react";

import { dispatchMockUpdate } from "#/adapter/event-bus";
import { ChevronDown } from "#/plugin/icons";
import { theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";
import type { MockOperationDescriptor } from "#/registry/types";
import { resolveActiveVariant } from "#/registry/types";
import { useMockStore } from "#/store/store";
import { OperationRow } from "./operation-row";
import type { GroupedOperationListProps } from "./types";
import { buildGroups, getOverrideMarks } from "./utils";

const GroupHeader = ({
  count,
  isCollapsed,
  name,
  onToggle,
}: {
  count: number;
  isCollapsed: boolean;
  name: string;
  onToggle: () => void;
}) => {
  const { hoverProps, isHovered } = useHover();

  return (
    <button
      aria-expanded={!isCollapsed}
      onClick={onToggle}
      style={{
        alignItems: "center",
        background: isHovered ? theme.colors.surfaceBarHover : theme.colors.surfaceBar,
        border: "none",
        borderBottom: `1px solid ${theme.colors.border}`,
        cursor: "pointer",
        display: "flex",
        gap: theme.spacing.md,
        padding: `${theme.spacing.md} ${theme.spacing.xl}`,
        textAlign: "left",
        transition: transition("background"),
        width: "100%",
      }}
      type="button"
      {...hoverProps}
    >
      <span
        data-msw-dt-motion=""
        style={{
          display: "inline-flex",
          transform: isCollapsed ? "rotate(-90deg)" : "rotate(0deg)",
          transition: transition("transform"),
        }}
      >
        <ChevronDown color={theme.colors.textSecondary} size={12} />
      </span>
      <span
        style={{
          color: theme.colors.textPrimary,
          fontSize: theme.fontSize.base,
          fontWeight: 500,
        }}
      >
        {name}
      </span>
      <span
        style={{
          color: theme.colors.textSecondary,
          fontSize: theme.fontSize.md,
          fontVariantNumeric: "tabular-nums",
          marginLeft: "auto",
        }}
      >
        {count}
      </span>
    </button>
  );
};

const scrollerStyle = {
  flex: 1,
  overflow: "auto",
  overscrollBehavior: "contain",
} as const;

export const GroupedOperationList = ({
  descriptors,
  grouped,
  operations,
  seenOperations,
  selectedOperation,
  onSelectOperation,
  setEnabled,
}: GroupedOperationListProps) => {
  const collapsedGroups = useMockStore((s) => s.collapsedGroups);
  const toggleGroupCollapsed = useMockStore((s) => s.toggleGroupCollapsed);

  const groups = useMemo(() => buildGroups(descriptors), [descriptors]);

  const hasNamedGroups = grouped && groups.some((g) => g.name !== null);

  const handleToggle = useCallback(
    (operationName: string, enabled: boolean) => {
      setEnabled(operationName, enabled);
      dispatchMockUpdate(operationName, "toggle");
    },
    [setEnabled]
  );

  const renderRow = useCallback(
    (descriptor: MockOperationDescriptor) => {
      const config = operations[descriptor.operationName];
      const isEnabled = config?.enabled ?? false;
      const variant = resolveActiveVariant(descriptor, config?.activeVariantId);
      const hasErrorOverride = config?.errorOverride != null;
      return (
        <OperationRow
          descriptor={descriptor}
          isEnabled={isEnabled}
          isErrorVariant={hasErrorOverride}
          isSeen={seenOperations.has(descriptor.operationName)}
          isSelected={selectedOperation === descriptor.operationName}
          key={descriptor.operationName}
          marks={config ? getOverrideMarks(config, variant) : []}
          onSelect={onSelectOperation}
          onToggle={handleToggle}
          variantLabel={isEnabled && variant ? variant.label : undefined}
        />
      );
    },
    [operations, seenOperations, selectedOperation, onSelectOperation, handleToggle]
  );
  // If grouping is off or no named groups exist, render flat list
  if (!hasNamedGroups) {
    return <div style={scrollerStyle}>{descriptors.map(renderRow)}</div>;
  }

  return (
    <div style={scrollerStyle}>
      {groups.map((group) => {
        if (group.name === null) {
          return group.items.map(renderRow);
        }

        const isCollapsed = collapsedGroups.has(group.name);
        return (
          <div key={group.name}>
            <GroupHeader
              count={group.items.length}
              isCollapsed={isCollapsed}
              name={group.name}
              onToggle={() => {
                if (group.name != null && group.name !== "") {
                  toggleGroupCollapsed(group.name);
                }
              }}
            />
            {!isCollapsed && group.items.map(renderRow)}
          </div>
        );
      })}
    </div>
  );
};
