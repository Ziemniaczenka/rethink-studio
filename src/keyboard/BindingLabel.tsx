import type { BindingDisplay } from "./binding-label-parts";
import type { DisplayLabel } from "./key-symbols";

// Sizes in rem: tailwind.config.js leaves only text-xs of the named ones. Long
// names wrap onto a second line.
const primaryTextSize = (text: string) => {
  const length = [...text].length;
  if (length <= 2) return "text-[1rem] truncate";
  if (length <= 4) return "text-[0.8rem] truncate";
  if (length <= 6) return "text-[0.65rem] truncate";
  if (length <= 9) return "text-[0.5rem] line-clamp-2 text-center";
  return "text-[0.42rem] line-clamp-2 text-center";
};

const Label = ({
  label,
  size,
}: {
  label: DisplayLabel;
  size: "primary" | "secondary";
}) => {
  if (label.icon) {
    const Icon = label.icon;
    return (
      <Icon
        size={size === "primary" ? 20 : 12}
        aria-label={label.title}
        className="shrink-0"
      />
    );
  }

  const text = label.text ?? "";
  const sizeClass =
    size === "primary" ? primaryTextSize(text) : "text-[0.65rem] truncate opacity-80";

  return (
    <span
      title={label.title}
      aria-label={label.title}
      className={`${sizeClass} max-w-full px-0.5 leading-tight`}
    >
      {text}
    </span>
  );
};

export interface BindingLabelProps {
  display: BindingDisplay;
  /** Modifiers that make the key do something else (a mod-morph). */
  modifiers?: string;
}

export const BindingLabel = ({ display, modifiers }: BindingLabelProps) => {
  const { primary, secondary } = display;

  if (!primary) {
    return <span></span>;
  }

  return (
    <span
      className={`flex flex-col items-center justify-center max-w-full overflow-hidden gap-0.5 ${
        secondary ? "pt-2" : ""
      }`}
    >
      {secondary && <Label label={secondary} size="secondary" />}
      <Label label={primary} size="primary" />
      {modifiers && (
        <span className="text-[0.35rem] leading-none opacity-70 text-nowrap">
          {modifiers}
        </span>
      )}
    </span>
  );
};
