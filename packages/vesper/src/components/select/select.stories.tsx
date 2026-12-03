import type { Meta, StoryObj } from "@storybook/react-vite";

import { Icon, ICON_KINDS, type IconKind } from "@/components/icons/icons";
import { Select, SELECT_SIZES } from "@/components/select/select";

// the `icon` control selects an icon kind (instead of the `ReactNode` the prop expects)
const isIconKind = (value: unknown): value is IconKind =>
  ICON_KINDS.some((kind) => kind === value);

const meta = {
  component: Select,
  argTypes: {
    size: { control: "radio", options: SELECT_SIZES },
    icon: { control: "select", options: ICON_KINDS },
  },
  parameters: {
    controls: {
      include: ["size", "placeholder", "disabled", "icon", "required"],
    },
  },
  render: function Render(props) {
    return (
      <Select
        style={{ width: "min(calc(100vw - 4rem), 15rem)" }}
        {...props}
        icon={isIconKind(props.icon) ? <Icon kind={props.icon} /> : undefined}
      />
    );
  },
} satisfies Meta<typeof Select>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: {
    size: "md",
    placeholder: "Select an option",
    disabled: false,
    options: [
      { value: "lions", label: "Lions" },
      { value: "tigers", label: "Tigers" },
      { value: "bears", label: "Bears" },
      { icon: <Icon kind="warning" />, value: "oh_my", label: "Oh my" },
    ],
    icon: false,
    required: false,
  },
};
Playground.storyName = "select";
