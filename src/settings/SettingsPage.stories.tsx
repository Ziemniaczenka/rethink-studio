import type { Meta, StoryObj } from "@storybook/react";

import { SettingsPage } from "./SettingsPage";
import { Setting, Type } from "./proto/settings";

const setting = (s: Partial<Setting>): Setting =>
  Setting.create({ max: 255, value: s.defaultValue ?? 0, ...s });

const meta = {
  title: "Settings/SettingsPage",
  component: SettingsPage,
  args: { onSet: async (_id, value) => value },
} satisfies Meta<typeof SettingsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EveryType: Story = {
  args: {
    groups: [
      {
        key: "demo",
        name: "Demo",
        settings: [
          setting({
            id: 0,
            key: "number",
            name: "Number",
            help: "Changed from its default.",
            unit: "ms",
            defaultValue: 100,
            value: 140,
          }),
          setting({
            id: 4,
            key: "zero",
            name: "Number with a name for 0",
            unit: "min",
            choices: [{ value: 0, label: "Never" }],
          }),
          setting({ id: 1, key: "bool", name: "Switch", type: Type.BOOL }),
          setting({
            id: 2,
            key: "choice",
            name: "Choice",
            type: Type.CHOICE,
            choices: [
              { value: 0, label: "Off" },
              { value: 1, label: "" },
            ],
          }),
          setting({
            id: 3,
            key: "rare",
            name: "Rarely needed",
            warning: "What can go wrong with it.",
            advanced: true,
          }),
        ],
      },
    ],
  },
};

export const Loading: Story = {};
