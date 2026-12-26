import type { Meta, StoryObj } from "@storybook/react";

import { ConfigFileModal } from "./ConfigFileModal";

const meta = {
  title: "Config file/ConfigFileModal",
  component: ConfigFileModal,
  args: { onImport: () => {}, onClose: () => {} },
} satisfies Meta<typeof ConfigFileModal>;

export default meta;
type Story = StoryObj<typeof meta>;

const from = { keyboard: "Demo", exported: "2026-12-25T12:00:00Z" };

export const Changes: Story = {
  args: {
    state: {
      step: "review",
      review: {
        ...from,
        keymap: {
          target: [],
          changes: ["Base: 3 keys", "Spare: layer added"],
          skipped: ["Fn, key 12: this keyboard has no “Macro”"],
        },
        settings: {
          values: [],
          changes: ["Power, Sleep when unused: 30 min → Never"],
          skipped: [],
        },
      },
    },
  },
};

export const AnotherKeyboard: Story = {
  args: {
    state: {
      step: "review",
      review: {
        ...from,
        otherKeyboard: "Numpad",
        keymap: "It is for a keyboard with 90 keys, this one has 17.",
        settings: { values: [], changes: [], skipped: [] },
      },
    },
  },
};

export const Problems: Story = {
  args: {
    state: {
      step: "problems",
      title: "Nothing was imported",
      problems: ["The file is damaged."],
    },
  },
};
