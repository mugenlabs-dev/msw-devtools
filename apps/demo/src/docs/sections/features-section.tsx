import { FileCheck, PenLine, Shuffle, ToggleRight, Unplug } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { useEffect, useRef } from "react";

import { RadioIcon } from "../../components/icons/radio";
import { RefreshCWIcon } from "../../components/icons/refresh-cw";
import { SlidersHorizontalIcon } from "../../components/icons/sliders-horizontal";
import type { AnimatedIconComponent, AnimatedIconHandle } from "../../components/icons/types";
import {
  AutoRefetchDemo,
  FilterSortDemo,
  LiveOverridesDemo,
  LiveTrackingDemo,
  ResponseSchemaDemo,
  SwitchVariantsDemo,
  ToggleMocksDemo,
  UnmockedRequestsDemo,
} from "../components/feature-demos";

const ICON_SIZE = 18;

/**
 * Drives a vendored lucide-animated icon from the parent row's fine-pointer hover,
 * so the animation fires when hovering anywhere on the row (not just the icon).
 * Uses CSS :hover + matchMedia so touch does not stick.
 */
const AnimatedFeatureIcon = ({
  icon: Icon,
  rowRef,
}: {
  icon: AnimatedIconComponent;
  rowRef: React.RefObject<HTMLDivElement | null>;
}) => {
  const ref = useRef<AnimatedIconHandle>(null);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) {
      return;
    }
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const onEnter = () => {
      if (mq.matches) {
        ref.current?.startAnimation();
      }
    };
    const onLeave = () => {
      ref.current?.stopAnimation();
    };
    row.addEventListener("pointerenter", onEnter);
    row.addEventListener("pointerleave", onLeave);
    return () => {
      row.removeEventListener("pointerenter", onEnter);
      row.removeEventListener("pointerleave", onLeave);
    };
  }, [rowRef]);

  return (
    <Icon aria-hidden className="icon-flex-none flex size-[1cap]" ref={ref} size={ICON_SIZE} />
  );
};

const FeatureRow = ({
  demo: Demo,
  description,
  flipped,
  icon,
  title,
}: {
  demo: ComponentType;
  description: string;
  flipped: boolean;
  icon: (rowRef: React.RefObject<HTMLDivElement | null>) => ReactNode;
  title: string;
}) => {
  const rowRef = useRef<HTMLDivElement>(null);

  return (
    <div
      className="group/feature grid grid-cols-1 items-center gap-6 lg:grid-cols-2 lg:gap-12"
      ref={rowRef}
    >
      <div className={flipped ? "lg:order-2" : ""}>
        <div className="mb-2 flex items-center gap-2">
          <span className="text-text-muted group-hover/feature:text-accent-purple transition-colors duration-200">
            {icon(rowRef)}
          </span>
          <h3 className="text-text-primary m-0 text-[17px] font-semibold transition-colors duration-300">
            {title}
          </h3>
        </div>
        <p className="text-text-muted m-0 text-sm leading-relaxed text-pretty transition-colors duration-300">
          {description}
        </p>
      </div>
      <div className={flipped ? "lg:order-1" : ""}>
        <Demo />
      </div>
    </div>
  );
};

const FEATURES: {
  demo: ComponentType;
  description: string;
  icon: (rowRef: React.RefObject<HTMLDivElement | null>) => ReactNode;
  title: string;
}[] = [
  {
    demo: ToggleMocksDemo,
    description:
      "Enable or disable individual mock handlers with a single click. Disabled handlers pass requests straight through to the real network, so you can test real vs. mocked responses side by side — no code changes, no restarts. All on and All off switch the mocks the panel lists, and leave what is saved for a mock of a route that is not loaded.",
    icon: () => <ToggleRight className="size-[1cap]" size={ICON_SIZE} />,
    title: "Toggle Mocks",
  },
  {
    demo: SwitchVariantsDemo,
    description:
      "Define multiple response variants for the same endpoint — success, empty list, validation error, 404 — and swap between them from a dropdown. Perfect for exploring every UI state without writing throwaway code.",
    icon: () => <Shuffle className="size-[1cap]" size={ICON_SIZE} />,
    title: "Switch Variants",
  },
  {
    demo: LiveOverridesDemo,
    description:
      "Edit response JSON, status codes, headers and delays directly in the panel. Need to test how your UI handles a 500? A missing field? Just change it and the response updates instantly — no handler code to touch. Until you override it, the status field shows the status the selected variant answered with. A status outside 200 to 599 is not served, and the status field and the list say so. An override changes only what it names: header overrides are merged into the handler's own headers, which the panel lists above them, a content-type set there is kept next to a JSON override, and a content-length is ignored. The list marks each mock you have changed, and Reset all puts a mock back. A delay is at most 60 seconds. A change made while a delayed answer waits applies to that answer.",
    icon: () => <PenLine className="size-[1cap]" size={ICON_SIZE} />,
    title: "Live Overrides",
  },
  {
    demo: LiveTrackingDemo,
    description:
      "Every intercepted request is tracked in real time. Operations that are actively being called on the current page get a LIVE badge, whether their mock is on or off, so you can see at a glance which handlers are actually in use. The page is the pathname, or the route a hash router keeps in the hash (#/users).",
    icon: (rowRef) => <AnimatedFeatureIcon icon={RadioIcon} rowRef={rowRef} />,
    title: "LIVE Tracking",
  },
  {
    demo: FilterSortDemo,
    description:
      'As your mock list grows, type part of a name to find a mock, or filter the list by type or state. Filter by "live" to see only the operations active on the current page, or by "edited" to see only the mocks you have changed in the panel.',
    icon: (rowRef) => <AnimatedFeatureIcon icon={SlidersHorizontalIcon} rowRef={rowRef} />,
    title: "Filter & Sort",
  },
  {
    demo: AutoRefetchDemo,
    description:
      "Register an adapter for your data-fetching library (TanStack Query, RTK Query, SWR, Apollo, URQL) and every mock change automatically invalidates the cache — your UI re-renders with fresh data without a page reload.",
    icon: (rowRef) => <AnimatedFeatureIcon icon={RefreshCWIcon} rowRef={rowRef} />,
    title: "Auto Refetch",
  },
  {
    demo: UnmockedRequestsDemo,
    description:
      "Requests that no mock handles are listed in their own tab, with the real answer they got. Press Mock this request and one becomes a normal mock, filled with that answer and saved in the browser. Made for QA and for backends that are not ready: no code, no rebuild.",
    icon: () => <Unplug className="size-[1cap]" size={ICON_SIZE} />,
    title: "Unmocked Requests",
  },
  {
    demo: ResponseSchemaDemo,
    description:
      "Pass a schema when you register a mock (zod, valibot, arktype or any other Standard Schema library) and the JSON editor lists every place an edited body stops matching it. It warns and does not block: the body is still served as written, so you can test invalid data on purpose.",
    icon: () => <FileCheck className="size-[1cap]" size={ICON_SIZE} />,
    title: "Response Schemas",
  },
];

export const FeaturesSection = () => (
  <section className="py-20">
    <div className="shell shell-breakout">
      <h2 className="text-text-primary mb-4 text-center text-[clamp(1.375rem,2vw+1rem,1.75rem)] font-extrabold tracking-tight transition-colors duration-300">
        Why MSW DevTools?
      </h2>
      <p className="text-text-muted mx-auto mb-14 max-w-[540px] text-center text-base leading-relaxed text-pretty transition-colors duration-300">
        Tired of commenting out handlers, hard-coding error responses, and refreshing the page every
        time you need a different mock? MSW DevTools lets you toggle, swap, and override any MSW
        mock on the fly — right from the browser, without touching your code.
      </p>

      <div className="flex flex-col gap-14">
        {FEATURES.map((feature, index) => (
          <FeatureRow
            demo={feature.demo}
            description={feature.description}
            flipped={index % 2 === 1}
            icon={feature.icon}
            key={feature.title}
            title={feature.title}
          />
        ))}
      </div>
    </div>
  </section>
);
