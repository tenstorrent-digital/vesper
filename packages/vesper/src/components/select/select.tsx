"use client";

import { Select as BaseSelect } from "@base-ui/react/select";
import { useMergedRefs } from "@base-ui/utils/useMergedRefs";
import { type ReactNode, useMemo, useState } from "react";

import { CaretDown, CaretUp, Checkmark } from "@/components/icons/icons";
import {
  Typography,
  type TypographyVariant,
} from "@/components/typography/typography";
import { cn } from "@/utils/cn";
import {
  getPortalContainer,
  type PortalContainer,
} from "@/utils/get-portal-container";
import { useBaseRemSize } from "@/utils/hooks/use-base-rem-size";
import { isEmptyReactNode } from "@/utils/is-empty-react-node";
import {
  FormInputProps,
  splitFormInputProps,
} from "@/utils/split-form-input-props";

export const SELECT_VARIANTS = [
  "default",
  "warning",
  "error",
  "success",
] as const;

export const SELECT_SIZES = ["sm", "md", "lg"] as const;

export type SelectVariant = (typeof SELECT_VARIANTS)[number];

export type SelectSize = (typeof SELECT_SIZES)[number];

export interface SelectItem {
  /** The underlying value submitted with form data and passed to `onValueChange`. Must be unique across all options. */
  value: string;
  /** The human-readable text displayed when this option is selected in the dropdown list. */
  label: string;
  /** The content to render for this item in the dropdown list. Leaving this empty falls back to rendering the item's plain text `label`. */
  content?: ReactNode;
}

export interface SelectProps extends FormInputProps<
  "button",
  "button",
  "value" | "defaultValue"
> {
  /** An optional icon rendered at the leading edge of the select trigger. */
  icon?: ReactNode;
  /** The size variant of the select trigger. Affects padding, height, and typography. @default md */
  size?: SelectSize;
  /** The visual variant of the select trigger, which determines its color scheme. @default default */
  variant?: SelectVariant;
  /** Placeholder text shown in the trigger when no value is selected. @default Select an option */
  placeholder?: string;
  /** The list of selectable options displayed in the dropdown */
  options: readonly (SelectItem | string)[];
  /** The initial selected value for uncontrolled usage */
  defaultValue?: string | null;
  /** The currently selected value for controlled usage. Pass `null` to represent no selection. */
  value?: string | null;
  /** Callback invoked with the new value whenever the selection changes, or `null` when the selection is cleared. */
  onValueChange?: (value: string | null) => void;
  /** Controls the open state of the dropdown (controlled mode). */
  open?: boolean;
  /** Whether the dropdown is open by default (uncontrolled mode). */
  defaultOpen?: boolean;
  /** Callback fired when the open state changes. Receives the new open state as an argument. */
  onOpenChange?: (value: boolean) => void;
  /** When `true`, marks the underlying select as required for form validation */
  required?: boolean;
  /** Specify the element or shadow root to portal the dropdown into */
  container?: PortalContainer;
}

const SELECT_TRIGGER_TYPOGRAPHY: { [S in SelectSize]: TypographyVariant } = {
  sm: "copy-xs",
  md: "copy-sm",
  lg: "copy-md",
};

/**
 * A form-ready dropdown select component, supporting both controlled and uncontrolled usage patterns with options for:
 * - `sm`, `md`, and `lg` sizes
 * - An optional leading icon
 * - Automatic portal handling for use inside dialogs
 *
 * @param {readonly (SelectItem | string)[]} props.options - The list of selectable options displayed in the dropdown. See {@link SelectItem} for the properties of each option
 * @param {SelectSize} [props.size] - (optional) Size variant of the select trigger. Affects padding, height, and typography. @default md
 * @param {SelectVariant} [props.variant] - (optional) The visual variant determining color scheme. @default default
 * @param {string} [props.placeholder] - (optional) Placeholder text shown when no value is selected. @default Select an option
 * @param {ReactNode} [props.icon] - (optional) An icon rendered at the leading edge of the select trigger
 * @param {string} [props.value] - (optional) The currently selected value for controlled usage
 * @param {string} [props.defaultValue] - (optional) The initial selected value for uncontrolled usage
 * @param {(value: string) => void} [props.onValueChange] - (optional) Callback invoked with the new value whenever the selection changes
 * @param {boolean} [props.required] - (optional) Marks the select as required for form validation
 * @param {PortalContainer} [props.container] - (optional) Specify the element or shadow root to portal the dropdown into
 * @param {Ref<HTMLButtonElement>} [props.ref] - (optional) A ref forwarded to the select trigger `<button>` element
 * @param {string} [props.name] - (optional) Form field name submitted with form data
 *
 * You may also pass any additional props to the underlying trigger `<button>` element
 *
 * @example
 * <Select
 *   required
 *   aria-label="Fruit"
 *   name="fruit"
 *   options={[
 *     { value: "apple", label: "Apple" },
 *     { value: "banana", label: "Banana" },
 *     { value: "cherry", label: "Cherry" },
 *   ]}
 *   placeholder="Pick a fruit"
 *   onValueChange={(value) => console.log(value)}
 * />
 *
 * @example
 * <Select
 *   size="sm"
 *   icon={<ChatSolid />}
 *   options={chatOptions}
 *   value={selectedChatOption}
 *   onValueChange={setSelectedChatOption}
 *   aria-label="Select default chat behavior"
 * />
 */
export function Select(props: SelectProps) {
  const {
    className,
    options,
    onValueChange,
    open,
    defaultOpen,
    onOpenChange,
    size = "md",
    variant = "default",
    icon,
    container,
    placeholder = "Select an option",
    ref,
    ...rest
  } = props;

  const { ariaProps, controlProps, formProps, wrapperProps } =
    splitFormInputProps(rest);

  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);

  const mergedTriggerRef = useMergedRefs(setTrigger, ref);

  const portalContainer = getPortalContainer(container, trigger);

  const baseRemSize = useBaseRemSize();

  const items = useMemo(
    () =>
      options.map((option) =>
        typeof option === "string" ? { value: option, label: option } : option,
      ),
    [options],
  );

  return (
    <BaseSelect.Root
      {...formProps}
      items={items}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      onValueChange={(next) => onValueChange?.(next)}
    >
      <Typography
        {...ariaProps}
        {...wrapperProps}
        {...controlProps}
        as={BaseSelect.Trigger}
        variant={SELECT_TRIGGER_TYPOGRAPHY[size]}
        ref={mergedTriggerRef}
        className={cn(
          "vesper-select",
          `vesper-select-${size}`,
          `vesper-select-${variant}`,
          className,
        )}
      >
        {icon && <span className="vesper-select-icon">{icon}</span>}
        <BaseSelect.Value
          render={<span className="vesper-select-value-text" />}
          placeholder={placeholder}
        />
        <span className="vesper-select-state-indicator">
          <CaretDown className="vesper-select-state-indicator-closed" />
          <CaretUp className="vesper-select-state-indicator-open" />
        </span>
      </Typography>
      <BaseSelect.Portal container={portalContainer}>
        <BaseSelect.Positioner
          className="vesper-select-positioner"
          side="bottom"
          align="start"
          alignItemWithTrigger={false}
          sideOffset={12 * (baseRemSize / 16)}
        >
          <BaseSelect.Popup className="vesper-select-popup">
            <BaseSelect.List className="vesper-select-viewport">
              {items.map((o) => (
                <BaseSelect.Item
                  key={o.value}
                  value={o.value}
                  // match typeahead against the plain text label, not custom content
                  label={o.label}
                  className="vesper-select-item"
                >
                  <BaseSelect.ItemText
                    render={
                      <Typography
                        // a `div`, so that any content can be rendered inside of it
                        as="div"
                        variant="label-md"
                        className="vesper-select-item-label"
                      />
                    }
                  >
                    {isEmptyReactNode(o.content) ? o.label : o.content}
                  </BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator className="vesper-select-item-checkmark">
                    <Checkmark />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
