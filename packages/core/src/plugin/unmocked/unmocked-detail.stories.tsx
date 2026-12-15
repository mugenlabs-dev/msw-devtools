import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, waitFor } from "storybook/test";
import { withMockSeed, withPluginContainer } from "#/plugin/__stories__/decorators";
import {
  allUnmockedRequests,
  unmockedAnonymous,
  unmockedBerry,
  unmockedEvolution,
  unmockedTeam,
} from "#/plugin/__stories__/fixtures";
import { mockRegistry } from "#/registry/registry";
import { useMockStore } from "#/store/store";
import { UnmockedDetail } from "./unmocked-detail";

const meta: Meta<typeof UnmockedDetail> = {
  args: { onMocked: fn(), requestKey: unmockedBerry.key },
  component: UnmockedDetail,
  decorators: [
    (Story) => (
      <div style={{ display: "flex", height: "100%" }}>
        <Story />
      </div>
    ),
    withPluginContainer,
  ],
  title: "Unmocked/UnmockedDetail",
};

export default meta;
type Story = StoryObj<typeof UnmockedDetail>;

export const RestRequest: Story = {
  decorators: [withMockSeed({ unmockedRequests: allUnmockedRequests })],
  name: "REST Request With A JSON Answer",
  play: async ({ canvas, userEvent, step, args }) => {
    await step("Shows what is known about the request", async () => {
      await canvas.findByText("GET /api/berries/1");
      await expect(canvas.getByText("GET https://api.example.com/api/berries/1")).toBeVisible();
      await expect(canvas.getByText("4 times")).toBeInTheDocument();
      await expect(canvas.getByText("200")).toBeInTheDocument();
      await expect(canvas.getByTestId("unmocked-response")).toHaveTextContent('"name": "cheri"');
      await expect(canvas.getByText(/answers with this response/u)).toBeInTheDocument();
    });
    await step("Mocking it registers a mock that is switched on", async () => {
      await userEvent.click(canvas.getByRole("button", { name: "Mock this request" }));
      await expect(args.onMocked).toHaveBeenCalledWith("GET /api/berries/1");
      await expect(mockRegistry.get("GET /api/berries/1")).toBeDefined();
      await expect(useMockStore.getState().operations["GET /api/berries/1"].enabled).toBe(true);
    });
    await step("The request leaves the unmocked list", async () => {
      await waitFor(() => {
        expect(canvas.getByText("Select a request to mock it")).toBeInTheDocument();
      });
      await expect(useMockStore.getState().unmockedRequests.has(unmockedBerry.key)).toBe(false);
    });
  },
};

export const NoAnswerSeen: Story = {
  args: { requestKey: unmockedTeam.key },
  decorators: [withMockSeed({ unmockedRequests: allUnmockedRequests })],
  name: "Request That Never Answered",
  play: async ({ canvas }) => {
    await canvas.findByText("POST /api/team");
    await expect(canvas.getByText("none seen")).toBeInTheDocument();
    await expect(canvas.getByText(/creates a mock with an empty response/u)).toBeInTheDocument();
    await expect(canvas.queryByText(/answers with this response/u)).not.toBeInTheDocument();
    await expect(canvas.queryByTestId("unmocked-response")).not.toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Mock this request" })).toBeEnabled();
  },
};

export const GraphqlWithoutRegisteredMocks: Story = {
  args: { requestKey: unmockedEvolution.key },
  decorators: [withMockSeed({ descriptors: [], unmockedRequests: allUnmockedRequests })],
  name: "GraphQL Request, No GraphQL Mock Registered",
  play: async ({ canvas }) => {
    await canvas.findByText("GetEvolutionChain");
    await expect(canvas.getByRole("button", { name: "Mock this request" })).toBeDisabled();
    await expect(canvas.getByRole("note")).toHaveTextContent(/registerGraphqlMocks/u);
  },
};

export const GraphqlRequest: Story = {
  args: { requestKey: unmockedEvolution.key },
  decorators: [withMockSeed({ unmockedRequests: allUnmockedRequests })],
  name: "GraphQL Request",
  play: async ({ canvas, userEvent, args }) => {
    await canvas.findByText("GetEvolutionChain");
    await expect(canvas.queryByRole("note")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Mock this request" }));
    await expect(args.onMocked).toHaveBeenCalledWith("GetEvolutionChain");
    await expect(mockRegistry.get("GetEvolutionChain")).toMatchObject({ type: "graphql" });
  },
};

export const UnnamedGraphqlOperation: Story = {
  args: { requestKey: unmockedAnonymous.key },
  decorators: [withMockSeed({ unmockedRequests: [unmockedAnonymous] })],
  name: "GraphQL Operation Without A Name",
  play: async ({ canvas }) => {
    await canvas.findByText("Unnamed operation");
    await expect(canvas.getByRole("button", { name: "Mock this request" })).toBeDisabled();
    await expect(canvas.getByRole("note")).toHaveTextContent(/has no name/u);
    await expect(canvas.getByText("200, no JSON kept")).toBeInTheDocument();
  },
};

export const NothingSelected: Story = {
  args: { requestKey: null },
  decorators: [withMockSeed({ unmockedRequests: allUnmockedRequests })],
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Select a request to mock it")).toBeInTheDocument();
  },
};
