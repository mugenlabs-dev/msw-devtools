import { focusableInputStyle, theme, transition } from "./theme";
import { useHover } from "./use-hover";

interface SwitchProps {
  isOn: boolean;
  /** The switch has no text of its own. */
  label: string;
  onToggle: () => void;
}

/** The on/off switch of a mock: the same in its row and in its detail header. */
export const Switch = ({ isOn, label, onToggle }: SwitchProps) => {
  const { hoverProps, isHovered } = useHover();

  let background: string = theme.colors.toggleOff;
  if (isOn) {
    background = isHovered ? theme.colors.toggleOnHover : theme.colors.toggleOn;
  } else if (isHovered) {
    background = theme.colors.toggleOffHover;
  }

  return (
    <button
      aria-label={label}
      aria-pressed={isOn}
      data-msw-dt-hit=""
      data-msw-dt-input=""
      onClick={onToggle}
      style={{
        background,
        border: "none",
        borderRadius: theme.radius.pill,
        cursor: "pointer",
        flexShrink: 0,
        height: "16px",
        ...focusableInputStyle,
        position: "relative",
        transition: transition("background"),
        padding: 0,
        width: "28px",
      }}
      type="button"
      {...hoverProps}
    >
      <span
        data-msw-dt-motion=""
        style={{
          background: theme.colors.white,
          borderRadius: theme.radius.round,
          height: "12px",
          left: isOn ? "14px" : "2px",
          position: "absolute",
          top: "2px",
          transition: transition("left"),
          width: "12px",
        }}
      />
    </button>
  );
};
