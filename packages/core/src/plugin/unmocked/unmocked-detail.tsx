import { useCallback } from "react";

import { createPanelMock, whyNotMockable } from "#/msw/panel-mocks";
import { MousePointerClick } from "#/plugin/icons";
import { sectionBarStyle, theme, transition } from "#/plugin/theme";
import { useHover } from "#/plugin/use-hover";
import { useMockStore } from "#/store/store";
import type { UnmockedRequest } from "#/store/types";

import type { UnmockedDetailProps } from "./types";
import { unmockedRequestAddress, unmockedRequestName } from "./utils";

const labelStyle = {
  color: theme.colors.textSecondary,
  fontSize: theme.fontSize.base,
} as const;

const Fact = ({ label, value }: { label: string; value: string }) => (
  <span style={{ color: theme.colors.textSecondary, fontSize: theme.fontSize.md }}>
    {label} <strong style={{ color: theme.colors.textPrimary, fontWeight: 600 }}>{value}</strong>
  </span>
);

const lastAnswer = (request: UnmockedRequest): string => {
  if (request.status === null) {
    return "none seen";
  }
  return request.responseJson === null ? `${request.status}, no JSON kept` : String(request.status);
};

const UnmockedDetailInner = ({
  onMocked,
  request,
}: {
  onMocked: (operationName: string) => void;
  request: UnmockedRequest;
}) => {
  const mockHover = useHover();
  const blocked = whyNotMockable(request);

  const onMock = useCallback(() => {
    const operationName = createPanelMock(request.key);
    if (operationName !== null) {
      onMocked(operationName);
    }
  }, [onMocked, request.key]);

  let mockBackground: string = mockHover.isHovered
    ? theme.colors.accentSolidHover
    : theme.colors.accentSolid;
  if (blocked !== null) {
    mockBackground = theme.colors.surfaceBarHover;
  }

  return (
    <div style={{ display: "flex", flex: 1, flexDirection: "column", minHeight: 0, minWidth: 0 }}>
      <div style={sectionBarStyle}>Request Details</div>
      <div
        style={{
          alignItems: "center",
          borderBottom: `1px solid ${theme.colors.border}`,
          display: "flex",
          flexShrink: 0,
          gap: theme.spacing.lg,
          justifyContent: "space-between",
          padding: `${theme.spacing.lg} ${theme.spacing.xl}`,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <span
            style={{
              color: theme.colors.textPrimary,
              fontSize: theme.fontSize.lg,
              fontWeight: 600,
            }}
          >
            {unmockedRequestName(request)}
          </span>
          <span
            style={{
              color: theme.colors.textSecondary,
              fontFamily: theme.fontFamily.mono,
              fontSize: theme.fontSize.base,
              marginLeft: theme.spacing.lg,
              overflowWrap: "anywhere",
            }}
          >
            {unmockedRequestAddress(request)}
          </span>
        </div>
        <button
          disabled={blocked !== null}
          onClick={onMock}
          style={{
            background: mockBackground,
            border: "none",
            borderRadius: theme.radius.md,
            color: blocked === null ? theme.colors.white : theme.colors.textSecondary,
            cursor: blocked === null ? "pointer" : "not-allowed",
            flexShrink: 0,
            fontSize: theme.fontSize.base,
            fontWeight: 600,
            padding: `${theme.spacing.sm} ${theme.spacing.xl}`,
            transition: transition("background"),
          }}
          type="button"
          {...mockHover.hoverProps}
        >
          Mock this request
        </button>
      </div>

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
        <div style={{ display: "flex", flexWrap: "wrap", gap: theme.spacing.xl }}>
          <Fact label="Seen" value={`${request.count} ${request.count === 1 ? "time" : "times"}`} />
          <Fact label="Last real answer" value={lastAnswer(request)} />
        </div>

        {blocked === null ? null : (
          <p
            role="note"
            style={{
              background: theme.colors.surface,
              border: `1px solid color-mix(in oklch, ${theme.colors.warning} 35%, transparent)`,
              borderRadius: theme.radius.md,
              color: theme.colors.textPrimary,
              fontSize: theme.fontSize.md,
              lineHeight: 1.5,
              margin: 0,
              padding: `${theme.spacing.md} ${theme.spacing.lg}`,
            }}
          >
            {blocked}
          </p>
        )}

        {request.responseJson === null ? (
          <p
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.fontSize.md,
              lineHeight: 1.5,
              margin: 0,
            }}
          >
            No JSON answer was kept for this request: there was none, or it was longer than 500,000
            characters.
          </p>
        ) : (
          <>
            <span style={labelStyle}>Last real response</span>
            <pre
              data-testid="unmocked-response"
              style={{
                background: theme.colors.surface,
                border: `1px solid ${theme.colors.border}`,
                borderRadius: theme.radius.md,
                color: theme.colors.textPrimary,
                flex: 1,
                fontFamily: theme.fontFamily.mono,
                fontSize: theme.fontSize.base,
                lineHeight: "1.5",
                margin: 0,
                minHeight: "80px",
                overflow: "auto",
                padding: theme.spacing.lg,
              }}
              // Scrollable, so it has to be reachable by keyboard.
              // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region needs focus to be scrolled by keyboard
              tabIndex={0}
            >
              {request.responseJson}
            </pre>
          </>
        )}

        {blocked === null ? (
          <p
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.fontSize.md,
              lineHeight: 1.5,
              margin: 0,
            }}
          >
            {request.responseJson === null
              ? "Mocking it creates a mock with an empty response and status 200."
              : "Mocking it creates a mock that answers with this response."}{" "}
            You can then edit the JSON, status and delay, or force an error. The mock is saved in
            this browser.
          </p>
        ) : null}
      </div>
    </div>
  );
};

/** What is known about one request no mock took, and the button that turns it into a mock. */
export const UnmockedDetail = ({ onMocked, requestKey }: UnmockedDetailProps) => {
  const request = useMockStore((s) =>
    requestKey === null ? undefined : s.unmockedRequests.get(requestKey)
  );

  if (!request) {
    return (
      <div
        style={{
          alignItems: "center",
          color: theme.colors.textSecondary,
          display: "flex",
          flex: 1,
          flexDirection: "column",
          fontSize: theme.fontSize.lg,
          gap: theme.spacing.lg,
          justifyContent: "center",
        }}
      >
        <MousePointerClick size={32} />
        Select a request to mock it
      </div>
    );
  }

  return <UnmockedDetailInner onMocked={onMocked} request={request} />;
};
