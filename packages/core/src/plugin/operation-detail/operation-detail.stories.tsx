import type { Meta, StoryObj } from "@storybook/react";
import { expect, waitFor } from "storybook/test";
import { withMockSeed } from "#/plugin/__stories__/decorators";
import {
  allDescriptors,
  buildOperations,
  customHeadersConfig,
  customJsonConfig,
  delayedConfig,
  enabledConfig,
  errorOverrideConfig,
  restTextVariantDescriptor,
} from "#/plugin/__stories__/fixtures";
import { theme } from "#/plugin/theme";
import { useMockStore } from "#/store/store";
import { OperationDetail } from "./operation-detail";

const meta: Meta<typeof OperationDetail> = {
  args: {
    operationName: null,
  },
  component: OperationDetail,
  decorators: [
    (Story) => (
      <div
        style={{
          background: theme.colors.background,
          display: "flex",
          height: "500px",
          width: "500px",
        }}
      >
        <Story />
      </div>
    ),
  ],
  title: "Operation Detail/OperationDetail",
};

export default meta;
type Story = StoryObj<typeof OperationDetail>;

export const NoSelection: Story = {
  name: "No Selection (Placeholder)",
  play: async ({ canvas, step }) => {
    await step("Verify placeholder", async () => {
      await expect(canvas.getByText("Select an operation to configure")).toBeInTheDocument();
    });
  },
};

export const RestEndpoint: Story = {
  args: { operationName: "GET /api/users" },
  decorators: [
    withMockSeed({
      operations: buildOperations(allDescriptors, enabledConfig),
    }),
  ],
  name: "REST Endpoint Selected",
  play: async ({ canvas, userEvent, step }) => {
    await step("Verify REST endpoint detail", async () => {
      const toggle = await canvas.findByRole("button", { name: "Toggle mock" });
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByTestId("mock-state")).toHaveTextContent("On");
      await expect(canvas.getByText("Variant")).toBeInTheDocument();
      await expect(canvas.getByText("Error")).toBeInTheDocument();
      await expect(canvas.getByText("Delay")).toBeInTheDocument();
      await expect(canvas.getByText("Status")).toBeInTheDocument();
      await expect(canvas.getByText("Headers")).toBeInTheDocument();
      await expect(canvas.getByText("Response JSON")).toBeInTheDocument();
    });
    await step("Toggle operation off", async () => {
      const toggle = canvas.getByRole("button", { name: "Toggle mock" });
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await expect(canvas.getByTestId("mock-state")).toHaveTextContent("On");
      await userEvent.click(toggle);
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await expect(canvas.getByTestId("mock-state")).toHaveTextContent("Off, real answer");
    });
    await step("Select error override", async () => {
      const errorBtn = canvas.getByRole("button", { name: "Set error override to 404" });
      await userEvent.click(errorBtn);
      await waitFor(() => {
        expect(canvas.getByText(/Once on, it answers with error 404\./u)).toBeInTheDocument();
      });
      // The editors stay.
      await expect(canvas.getByLabelText("Status")).toBeVisible();
      await expect(canvas.getByLabelText("Response JSON")).toBeVisible();
    });
    await step("Change variant", async () => {
      const select = await canvas.findByRole("combobox", { name: "Variant" });
      await expect(select).toHaveValue("variant-0");
      await userEvent.selectOptions(select, "variant-1");
      await expect(select).toHaveValue("variant-1");
    });
  },
};

/** While the mock is off the error does not answer either, and the notice must not say it does. */
export const ErrorOverrideWhileOff: Story = {
  args: { operationName: "GET /api/users" },
  decorators: [
    withMockSeed({
      operations: {
        ...buildOperations(allDescriptors, enabledConfig),
        "GET /api/users": { ...errorOverrideConfig, enabled: false },
      },
    }),
  ],
  name: "Error Override While The Mock Is Off",
  play: async ({ canvas, userEvent, step }) => {
    const toggle = await canvas.findByRole("button", { name: "Toggle mock" });
    await step("On, the notice says the error answers", async () => {
      await userEvent.click(toggle);
      await expect(canvas.getByTestId("error-override-notice")).toHaveTextContent(
        "Answering with error 500. The status, headers and body below are not served."
      );
      await expect(canvas.getByRole("button", { name: "Turn off" })).toBeVisible();
    });
    await step("Off, it says the real network answers", async () => {
      await userEvent.click(toggle);
      await expect(canvas.getByTestId("mock-state")).toHaveTextContent("Off, real answer");
      await expect(canvas.getByTestId("error-override-notice")).toHaveTextContent(
        "The mock is off, so the real network answers. Once on, it answers with error 500."
      );
      await expect(canvas.queryByRole("button", { name: "Turn off" })).not.toBeInTheDocument();
      await expect(canvas.getByRole("button", { name: "Remove error" })).toBeVisible();
      await expect(useMockStore.getState().operations["GET /api/users"]?.errorOverride).toBe(500);
    });
  },
};

/** The same for a network error, and Remove error takes it away while the mock stays off. */
export const NetworkErrorWhileOff: Story = {
  args: { operationName: "GET /api/users" },
  decorators: [
    withMockSeed({
      operations: {
        ...buildOperations(allDescriptors, enabledConfig),
        "GET /api/users": { ...errorOverrideConfig, enabled: false, errorOverride: "networkError" },
      },
    }),
  ],
  name: "Network Error While The Mock Is Off",
  play: async ({ canvas, userEvent, step }) => {
    await step("The notice names the network error", async () => {
      await canvas.findByRole("button", { name: "Toggle mock" });
      await expect(canvas.getByTestId("error-override-notice")).toHaveTextContent(
        "The mock is off, so the real network answers. Once on, it answers with a network error."
      );
    });
    await step("Remove error takes the error away and leaves the mock off", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Remove error" }));
      await waitFor(() =>
        expect(canvas.queryByTestId("error-override-notice")).not.toBeInTheDocument()
      );
      const config = useMockStore.getState().operations["GET /api/users"];
      await expect(config?.errorOverride).toBeNull();
      await expect(config?.enabled).toBe(false);
    });
  },
};

export const WithErrorOverride: Story = {
  args: { operationName: "GET /api/users" },
  decorators: [
    withMockSeed({
      operations: {
        ...buildOperations(allDescriptors, enabledConfig),
        "GET /api/users": { ...errorOverrideConfig },
      },
    }),
  ],
  name: "Error Override Active",
  play: async ({ canvas, userEvent, step }) => {
    await step("Verify error override state", async () => {
      await canvas.findByRole("button", { name: "Toggle mock" });
      await expect(canvas.getByTestId("error-override-notice")).toHaveTextContent(
        "Answering with error 500. The status, headers and body below are not served."
      );
    });
    await step("The editors stay in view while the error answers", async () => {
      await expect(canvas.getByLabelText("Status")).toBeVisible();
      await expect(canvas.getByLabelText("Response JSON")).toBeVisible();
    });
    await step("Turn off puts the mock's own answer back", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Turn off" }));
      await waitFor(() =>
        expect(canvas.queryByTestId("error-override-notice")).not.toBeInTheDocument()
      );
      await expect(useMockStore.getState().operations["GET /api/users"]?.errorOverride).toBeNull();
    });
  },
};

/** The product of the opacities around an element: 1 when nothing dims it. */
const opacityAround = (element: HTMLElement): number => {
  let opacity = 1;
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    opacity *= Number(getComputedStyle(node).opacity);
  }
  return opacity;
};

export const ErrorOverrideWithHeadersOpen: Story = {
  args: { operationName: "GET /api/users" },
  decorators: [
    withMockSeed({
      operations: {
        ...buildOperations(allDescriptors, enabledConfig),
        "GET /api/users": { ...errorOverrideConfig },
      },
    }),
  ],
  name: "Error Override Active, Headers Open",
  play: async ({ canvas, userEvent, step }) => {
    await step("What is not served is as readable as what is", async () => {
      await userEvent.click(await canvas.findByRole("button", { name: "Headers" }));
      await expect(canvas.getByTestId("error-override-notice")).toBeVisible();
      // The notice says it. Dimming the editors took their text under 4.5:1.
      for (const label of ["Status", "Headers to add or replace", "Response JSON"]) {
        await expect(opacityAround(canvas.getByLabelText(label))).toBe(1);
      }
    });
  },
};

export const WithCustomJson: Story = {
  args: { operationName: "GET /api/users" },
  decorators: [
    withMockSeed({
      operations: {
        ...buildOperations(allDescriptors, enabledConfig),
        "GET /api/users": { ...customJsonConfig },
      },
    }),
  ],
  name: "Custom JSON Override",
  play: async ({ canvas, step }) => {
    await step("Verify custom JSON", async () => {
      await canvas.findByText("edited");
      const textareas = canvas.getAllByRole("textbox");
      const jsonTextarea = textareas.find((t) =>
        (t as HTMLTextAreaElement).value?.includes('"custom"')
      );
      await expect(jsonTextarea).toBeTruthy();
    });
  },
};

export const GraphQLEndpoint: Story = {
  args: { operationName: "GetUsers" },
  decorators: [
    withMockSeed({
      operations: buildOperations(allDescriptors, enabledConfig),
    }),
  ],
  name: "GraphQL Query Selected",
  play: async ({ canvas, step }) => {
    await step("Verify GraphQL query detail", async () => {
      await canvas.findByRole("button", { name: "Toggle mock" });
      await expect(canvas.getByText("GetUsers")).toBeInTheDocument();
      await expect(canvas.getByText("query")).toBeInTheDocument();
    });
  },
};

export const EditedThenReset: Story = {
  args: { operationName: "GET /api/users" },
  decorators: [
    withMockSeed({
      operations: {
        ...buildOperations(allDescriptors, enabledConfig),
        "GET /api/users": {
          ...customJsonConfig,
          customHeaders: customHeadersConfig.customHeaders,
          delay: delayedConfig.delay,
          statusCode: 503,
        },
      },
    }),
  ],
  name: "Edited, Then Reset All",
  play: async ({ canvas, userEvent, step }) => {
    await step("Edited headers are open from the start", async () => {
      await canvas.findByRole("button", { name: "Reset all" });
      await expect(canvas.getByRole("button", { name: "Headers (edited)" })).toHaveAttribute(
        "aria-expanded",
        "true"
      );
      await expect(canvas.getByLabelText("Headers to add or replace")).toBeVisible();
    });
    await step("Reset all puts everything back and goes away", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Reset all" }));
      await waitFor(() =>
        expect(canvas.queryByRole("button", { name: "Reset all" })).not.toBeInTheDocument()
      );
      await expect(useMockStore.getState().operations["GET /api/users"]).toMatchObject({
        customHeaders: null,
        customJsonOverride: null,
        delay: 0,
        enabled: true,
        errorOverride: null,
        statusCode: null,
      });
      await expect(canvas.getByLabelText("Delay")).toHaveValue(0);
      await expect(canvas.queryByText("edited")).not.toBeInTheDocument();
      await expect(canvas.getByRole("button", { name: "Headers" })).toBeInTheDocument();
    });
  },
};

/**
 * The selected variant was renamed in code, so the first one answers. What was
 * set for the old one is not served, and the pane does not show it as set.
 */
export const OverridesOfAVariantThatIsGone: Story = {
  args: { operationName: "GET /api/users" },
  decorators: [
    withMockSeed({
      operations: {
        ...buildOperations(allDescriptors, enabledConfig),
        "GET /api/users": {
          ...enabledConfig,
          activeVariantId: "renamed-since",
          customHeaders: '{"x-old":"1"}',
          customHeadersVariantId: "renamed-since",
          customJsonOverride: '{"old":true}',
          customJsonOverrideVariantId: "renamed-since",
          statusCode: 503,
          statusCodeVariantId: "renamed-since",
        },
      },
    }),
  ],
  name: "Overrides Of A Variant That Is Gone",
  play: async ({ canvas, userEvent, step }) => {
    await step("Nothing reads as set", async () => {
      await canvas.findByRole("button", { name: "Toggle mock" });
      await expect(canvas.getByRole("combobox", { name: "Variant" })).toHaveValue("variant-0");
      await expect(canvas.getByLabelText("Status")).not.toHaveValue(503);
      await expect(canvas.getByRole("button", { name: "Headers" })).toHaveAttribute(
        "aria-expanded",
        "false"
      );
      await expect(canvas.queryByText("edited")).not.toBeInTheDocument();
      await expect(canvas.getByLabelText("Response JSON")).not.toHaveValue('{"old":true}');
      await expect(canvas.queryByRole("button", { name: "Reset all" })).not.toBeInTheDocument();
    });
    await step("A status typed now is written for the variant that answers", async () => {
      const status = canvas.getByLabelText("Status");
      await userEvent.clear(status);
      await userEvent.type(status, "404");
      await waitFor(() =>
        expect(useMockStore.getState().operations["GET /api/users"]).toMatchObject({
          statusCode: 404,
          statusCodeVariantId: "variant-0",
        })
      );
      await expect(canvas.getByRole("button", { name: "Reset all" })).toBeVisible();
    });
  },
};

export const HeadersBehindAButton: Story = {
  args: { operationName: "GET /api/products" },
  decorators: [withMockSeed({ operations: buildOperations(allDescriptors, enabledConfig) })],
  name: "Headers Behind A Button, One Variant",
  play: async ({ canvas, userEvent, step }) => {
    await step("The body is in view and the headers are closed", async () => {
      await canvas.findByRole("button", { name: "Toggle mock" });
      await expect(canvas.getByLabelText("Response JSON")).toBeVisible();
      await expect(canvas.queryByLabelText("Headers to add or replace")).not.toBeInTheDocument();
    });
    await step("A mock with one variant has no variant choice", async () => {
      await expect(canvas.queryByRole("combobox", { name: "Variant" })).not.toBeInTheDocument();
    });
    await step("The button opens and closes the headers", async () => {
      const button = canvas.getByRole("button", { name: "Headers" });
      await expect(button).toHaveAttribute("aria-expanded", "false");
      await userEvent.click(button);
      await expect(button).toHaveAttribute("aria-expanded", "true");
      await expect(canvas.getByLabelText("Headers to add or replace")).toBeVisible();
      await userEvent.click(button);
      await expect(canvas.queryByLabelText("Headers to add or replace")).not.toBeInTheDocument();
    });
    await step("Opened, they list what the mock itself sends once it has answered", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Headers" }));
      await expect(canvas.queryByTestId("own-headers")).not.toBeInTheDocument();
      useMockStore.getState().setCapturedResponse("GET /api/products", "variant-0", {
        headers: [
          ["content-type", "application/json"],
          ["x-total-count", "1"],
        ],
        json: "[]",
        status: 200,
      });
      const own = await canvas.findByRole("list", { name: "Headers from the mock" });
      await expect(own).toHaveTextContent("content-type: application/json");
      await expect(own).toHaveTextContent("x-total-count: 1");
      // Nothing is added or replaced: the mock's own headers are what is served.
      await expect(canvas.getByLabelText("Headers to add or replace")).toHaveValue("{}");
    });
  },
};

export const VariantWithoutJson: Story = {
  args: { operationName: "GET /api/users/:id" },
  decorators: [
    withMockSeed({
      descriptors: [restTextVariantDescriptor],
      operations: buildOperations([restTextVariantDescriptor], enabledConfig),
    }),
  ],
  name: "Variant That Does Not Answer With JSON",
  play: async ({ canvas, userEvent, step }) => {
    const editorText = () => (canvas.getByLabelText("Response JSON") as HTMLTextAreaElement).value;
    const { setCapturedResponse } = useMockStore.getState();
    await step("The editor shows the JSON the default variant answered with", async () => {
      await canvas.findByRole("combobox", { name: "Variant" });
      // Nothing is known of a variant that has not answered: not its body, not its status.
      await expect(canvas.getByLabelText("Status")).toHaveValue(null);
      setCapturedResponse("GET /api/users/:id", "variant-0", {
        json: '{\n  "id": 1,\n  "name": "Alice"\n}',
        status: 200,
      });
      await waitFor(() => expect(editorText()).toContain("Alice"));
      await expect(canvas.getByLabelText("Status")).toHaveValue(200);
    });
    await step("Another variant does not show that JSON as its own", async () => {
      await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Variant" }), "not-found");
      await waitFor(() => expect(editorText()).toBe("// Waiting for first request..."));
      await expect(canvas.getByLabelText("Status")).toHaveValue(null);
    });
    await step("Once it answers without JSON, the editor says so", async () => {
      setCapturedResponse("GET /api/users/:id", "not-found", { json: null, status: 404 });
      await waitFor(() => expect(editorText()).toContain("No JSON to show"));
      await expect(editorText()).not.toContain("Alice");
      // The status it answered with, where the field used to say 200.
      await expect(canvas.getByLabelText("Status")).toHaveValue(404);
    });
    await step("A late answer of the variant selected before changes nothing", async () => {
      setCapturedResponse("GET /api/users/:id", "variant-0", {
        json: '{\n  "id": 2,\n  "name": "Bob"\n}',
        status: 200,
      });
      await expect(editorText()).toContain("No JSON to show");
      await expect(canvas.getByLabelText("Status")).toHaveValue(404);
    });
    await step("Each variant shows its own last answer when it is selected again", async () => {
      await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Variant" }), "variant-0");
      await waitFor(() => expect(editorText()).toContain("Bob"));
      await expect(canvas.getByLabelText("Status")).toHaveValue(200);
    });
  },
};
