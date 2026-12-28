import type { Meta, StoryObj } from "@storybook/react";

import { DiagnosticsView, type DiagnosticsViewProps } from "./DiagnosticsPage";
import { Level } from "./proto/diag";

const meta = {
  title: "Diagnostics/DiagnosticsPage",
  component: DiagnosticsView,
  args: { onRun: (async () => undefined) as DiagnosticsViewProps["onRun"] },
} satisfies Meta<typeof DiagnosticsView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Everything: Story = {
  args: {
    state: {
      busy: false,
      groups: [
        {
          key: "demo",
          name: "Demo",
          rows: [
            { name: "Battery", value: "78 %, 3.92 V", level: Level.INFO },
            { name: "Last start", value: "watchdog", level: Level.WARNING },
          ],
          actions: [
            { id: 0, name: "Start", help: "What it does.", disabled: false },
            { id: 1, name: "Stop", help: "", disabled: true },
          ],
        },
      ],
    },
  },
};

export const Refused: Story = {
  args: { ...Everything.args, onRun: async () => "Not now" },
};

export const Loading: Story = {};
