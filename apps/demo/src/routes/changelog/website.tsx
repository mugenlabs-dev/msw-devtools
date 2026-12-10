import { createFileRoute } from "@tanstack/react-router";

import { WebsiteChangelog } from "../../changelog/website-changelog";

export const Route = createFileRoute("/changelog/website")({
  component: WebsiteChangelog,
  head: () => ({
    meta: [
      { title: "Website changelog — MSW DevTools" },
      {
        content:
          "Changes to the MSW DevTools documentation site and playground, with the date each one shipped.",
        name: "description",
      },
    ],
  }),
});
