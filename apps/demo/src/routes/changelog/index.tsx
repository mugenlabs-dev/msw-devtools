import { createFileRoute } from "@tanstack/react-router";

import { PackageChangelog } from "../../changelog/package-changelog";

export const Route = createFileRoute("/changelog/")({
  component: PackageChangelog,
  head: () => ({
    meta: [
      { title: "Changelog — MSW DevTools" },
      {
        content:
          "Every release of @mugenlabs/msw-devtools: what was added, changed, fixed or broken, and the date it reached npm.",
        name: "description",
      },
    ],
  }),
});
