import type { Meta, StoryObj } from "@storybook/react";
import { expect, waitFor } from "storybook/test";
import { saveStatus } from "#/store/save-status";
import { useMockStore } from "#/store/store";
import { SaveFailedNotice } from "./save-failed-notice";
import { theme } from "./theme";

const meta: Meta<typeof SaveFailedNotice> = {
  // A story sets what the notice reads. It is put back when the story is left.
  beforeEach: () => () => {
    saveStatus.set(false);
    useMockStore.setState({ panelMocks: {} });
  },
  component: SaveFailedNotice,
  decorators: [
    (Story) => (
      <div style={{ background: theme.colors.background, minHeight: "40px", width: "700px" }}>
        <Story />
      </div>
    ),
  ],
  title: "Plugin/SaveFailedNotice",
};

export default meta;
type Story = StoryObj<typeof SaveFailedNotice>;

export const Saved: Story = {
  name: "Saved (Nothing Shown)",
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("status")).not.toBeInTheDocument();
  },
};

export const StorageFull: Story = {
  beforeEach: () => {
    saveStatus.set(true);
  },
  play: async ({ canvas, step }) => {
    await step("Says that changes are not saved", async () => {
      const notice = await canvas.findByRole("status");
      await expect(notice).toHaveTextContent("Changes are not being saved.");
      await expect(notice).not.toHaveTextContent("Deleting a mock");
    });
    await step("Goes away once a save goes through", async () => {
      saveStatus.set(false);
      await waitFor(() => expect(canvas.queryByRole("status")).not.toBeInTheDocument());
    });
  },
};

export const StorageFullWithPanelMocks: Story = {
  beforeEach: () => {
    useMockStore.setState({
      panelMocks: {
        "GET /api/users": {
          body: "{}",
          graphql: null,
          method: "GET",
          status: 200,
          url: "https://api.example.com/api/users",
        },
      },
    });
    // After the store's own save, which goes through here and says so.
    saveStatus.set(true);
  },
  name: "Storage Full, With Mocks Created In The Panel",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("status")).toHaveTextContent(
      "Deleting a mock created in the panel frees space."
    );
  },
};
