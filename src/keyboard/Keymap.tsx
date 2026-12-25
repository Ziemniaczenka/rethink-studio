import {
  PhysicalLayout,
  Keymap as KeymapMsg,
} from "@zmkfirmware/zmk-studio-ts-client/keymap";
import type { GetBehaviorDetailsResponse } from "@zmkfirmware/zmk-studio-ts-client/behaviors";

import {
  LayoutZoom,
  PhysicalLayout as PhysicalLayoutComp,
} from "./PhysicalLayout";
import { BindingLabel } from "./BindingLabel";
import { describeBinding } from "./binding-label-parts";
import { behaviorIcon, categoryAbbreviation } from "./key-symbols";
import { bindingTitle, modMorphLines } from "./mod-morph";

type BehaviorMap = Record<number, GetBehaviorDetailsResponse>;

export interface KeymapProps {
  layout: PhysicalLayout;
  keymap: KeymapMsg;
  behaviors: BehaviorMap;
  scale: LayoutZoom;
  selectedLayerIndex: number;
  selectedKeyPosition: number | undefined;
  onKeyPositionClicked: (keyPosition: number) => void;
}

export const Keymap = ({
  layout,
  keymap,
  behaviors,
  scale,
  selectedLayerIndex,
  selectedKeyPosition,
  onKeyPositionClicked,
}: KeymapProps) => {
  if (!keymap.layers[selectedLayerIndex]) {
    return <></>;
  }

  const layers = keymap.layers.map(({ id, name }) => ({ id, name }));

  const positions = layout.keys.map((k, i) => {
    if (i >= keymap.layers[selectedLayerIndex].bindings.length) {
      return {
        id: `${keymap.layers[selectedLayerIndex].id}-${i}`,
        header: "Unknown",
        x: k.x / 100.0,
        y: k.y / 100.0,
        width: k.width / 100,
        height: k.height / 100.0,
        children: <span></span>,
      };
    }

    const keyBinding = keymap.layers[selectedLayerIndex].bindings[i];
    // A mod-morph: the key shows what it does alone, and under it the
    // modifiers that change it; the panel below the keyboard has it all
    const lines = modMorphLines(keyBinding, behaviors);
    const binding = lines?.[0].binding ?? keyBinding;
    const behavior = behaviors[binding.behaviorId];
    const displayName = behavior?.displayName || "Unknown";
    const display = describeBinding(binding, behavior, layers);

    return {
      id: `${keymap.layers[selectedLayerIndex].id}-${i}`,
      // Behaviors drawn as a symbol or icon (e.g. Transparent, Bootloader)
      // don't repeat their name in the corner.
      header: display.showHeader
        ? categoryAbbreviation(displayName, !!display.secondary)
        : "",
      headerIcon: display.showHeader ? behaviorIcon(displayName) : undefined,
      headerTitle: displayName,
      title: lines
        ?.map((l) =>
          [l.mods, bindingTitle(l.binding, behaviors, layers)]
            .filter(Boolean)
            .join(": "),
        )
        .join("\n"),
      x: k.x / 100.0,
      y: k.y / 100.0,
      width: k.width / 100,
      height: k.height / 100.0,
      r: (k.r || 0) / 100.0,
      rx: (k.rx || 0) / 100.0,
      ry: (k.ry || 0) / 100.0,
      children: (
        <BindingLabel
          display={display}
          modifiers={lines
            ?.map((l) => l.mods)
            .filter(Boolean)
            .join(" ")}
        />
      ),
    };
  });

  return (
    <PhysicalLayoutComp
      positions={positions}
      oneU={48}
      hoverZoom={true}
      zoom={scale}
      selectedPosition={selectedKeyPosition}
      onPositionClicked={onKeyPositionClicked}
    />
  );
};
