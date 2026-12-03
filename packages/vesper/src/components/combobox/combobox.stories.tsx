import type { Meta, StoryObj } from "@storybook/react-vite";

import {
  Combobox,
  COMBOBOX_SIZES,
  COMBOBOX_VARIANTS,
} from "@/components/combobox/combobox";
import { Icon, ICON_KINDS, type IconKind } from "@/components/icons/icons";

// the `icon` control selects an icon kind (instead of the `ReactNode` the prop expects)
const isIconKind = (value: unknown): value is IconKind =>
  ICON_KINDS.some((kind) => kind === value);

const meta = {
  component: Combobox,
  parameters: {
    controls: {
      include: [
        "size",
        "variant",
        "placeholder",
        "disabled",
        "emptyStateText",
        "icon",
      ],
    },
  },
  argTypes: {
    size: { control: "radio", options: COMBOBOX_SIZES },
    variant: { control: "radio", options: COMBOBOX_VARIANTS },
    icon: { control: "select", options: ICON_KINDS },
  },
  render: function Render(props) {
    return (
      <Combobox
        {...props}
        icon={isIconKind(props.icon) ? <Icon kind={props.icon} /> : undefined}
      />
    );
  },
} satisfies Meta<typeof Combobox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: {
    size: "md",
    variant: "default",
    placeholder: "e.g. Apple",
    disabled: false,
    emptyStateText: "No results",
    icon: false,
    style: { width: "min(calc(100vw - 4rem), 400px)" },
    options: [
      { icon: <Icon kind="warning" />, label: "Apple", value: "apple" },
      { label: "Banana", value: "banana" },
      { label: "Orange", value: "orange" },
      { label: "Pineapple", value: "pineapple" },
      { label: "Grape", value: "grape" },
      { label: "Mango", value: "mango" },
      { label: "Strawberry", value: "strawberry" },
      { label: "Blueberry", value: "blueberry" },
      { label: "Raspberry", value: "raspberry" },
      { label: "Blackberry", value: "blackberry" },
      { label: "Cherry", value: "cherry" },
      { label: "Peach", value: "peach" },
      { label: "Pear", value: "pear" },
      { label: "Plum", value: "plum" },
      { label: "Kiwi", value: "kiwi" },
      { label: "Watermelon", value: "watermelon" },
      { label: "Cantaloupe", value: "cantaloupe" },
      { label: "Honeydew", value: "honeydew" },
      { label: "Papaya", value: "papaya" },
      { label: "Guava", value: "guava" },
      { label: "Lychee", value: "lychee" },
      { label: "Pomegranate", value: "pomegranate" },
      { label: "Apricot", value: "apricot" },
      { label: "Grapefruit", value: "grapefruit" },
      { label: "Passionfruit", value: "passionfruit" },
    ],
  },
};
Playground.storyName = "combobox";
