import { useSyncExternalStore } from "react";

import { saveStatus } from "#/store/save-status";
import { useMockStore } from "#/store/store";
import { theme } from "./theme";

const neverOnTheServer = () => false;

/** Says so while the panel's settings cannot be written to the browser's storage. */
export const SaveFailedNotice = () => {
  const hasFailed = useSyncExternalStore(
    saveStatus.subscribe,
    saveStatus.hasFailed,
    neverOnTheServer
  );
  const hasPanelMocks = useMockStore((s) => Object.keys(s.panelMocks).length > 0);

  if (!hasFailed) {
    return null;
  }

  return (
    <div
      data-testid="save-failed-notice"
      role="status"
      style={{
        background: theme.colors.tone.yellow.bg,
        borderBottom: `1px solid ${theme.colors.border}`,
        color: theme.colors.tone.yellow.color,
        flexShrink: 0,
        fontSize: theme.fontSize.md,
        padding: `${theme.spacing.md} ${theme.spacing.xl}`,
      }}
    >
      Changes are not being saved. The browser's storage for this site is full, so they last only
      until the page reloads.
      {hasPanelMocks ? " Deleting a mock created in the panel frees space." : null}
    </div>
  );
};
