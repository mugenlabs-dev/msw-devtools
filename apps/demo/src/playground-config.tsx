import { createContext, type ReactNode, useContext } from "react";

export type PlaygroundMajor = "2" | "3";

export interface PlaygroundConfig {
  major: PlaygroundMajor;
  /** Where each major's playground lives, without a trailing slash. */
  msw2Base: string;
  msw3Base: string;
  /** Route prefix without a trailing slash. Demo: "/playground". MSW 2 SPA: "". */
  pathPrefix: "" | "/playground";
}

const PlaygroundConfigContext = createContext<PlaygroundConfig | null>(null);

export const PlaygroundConfigProvider = ({
  children,
  value,
}: {
  children: ReactNode;
  value: PlaygroundConfig;
}) => <PlaygroundConfigContext.Provider value={value}>{children}</PlaygroundConfigContext.Provider>;

export const usePlaygroundConfig = (): PlaygroundConfig => {
  const value = useContext(PlaygroundConfigContext);
  if (!value) {
    throw new Error("usePlaygroundConfig requires PlaygroundConfigProvider");
  }
  return value;
};

export const demoPlaygroundConfig = {
  major: "3",
  msw2Base: "/msw2",
  msw3Base: "/playground",
  pathPrefix: "/playground",
} as const satisfies PlaygroundConfig;

export const msw2PlaygroundConfig = {
  major: "2",
  msw2Base: "/msw2",
  msw3Base: "/playground",
  pathPrefix: "",
} as const satisfies PlaygroundConfig;
