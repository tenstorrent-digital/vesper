import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";

import { Server } from "@/components/icons/icons";
import {
  Select,
  SELECT_SIZES,
  SELECT_VARIANTS,
  type SelectItem,
  type SelectProps,
} from "@/components/select/select";
import {
  emulateHighContrast,
  runAxeWcag2aaa,
} from "@/test-utils/high-contrast";
import "@/styles/test.css";

const OPTIONS = [
  { value: "lions", label: "Lions" },
  { value: "tigers", label: "Tigers" },
  { value: "bears", label: "Bears" },
  { value: "oh_my", label: "Oh my" },
];

/** Options with custom content, missing content, and empty content */
const OPTIONS_WITH_CONTENT: SelectItem[] = [
  {
    value: "lions",
    label: "Lions",
    content: (
      <div data-testid="lions-content">
        <Server width={20} height={20} />
        Lions
        <div>Big cats that live in prides</div>
      </div>
    ),
  },
  { value: "tigers", label: "Tigers" },
  { value: "bears", label: "Bears", content: null },
  { value: "oh_my", label: "Oh my", content: "" },
];

/** Opens the dropdown by clicking the supplied trigger, and resolves once the popup is rendered */
async function openPopup(trigger: Element) {
  await userEvent.click(trigger);
  await waitFor(() => {
    expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
  });
}

type SelectPermutation = SelectProps & { permutationName: string };

const SELECT_PERMUTATIONS: SelectPermutation[] = SELECT_SIZES.flatMap((size) =>
  SELECT_VARIANTS.flatMap((variant): SelectPermutation[] => [
    {
      permutationName: `${size}, ${variant}`,
      size,
      variant,
      options: OPTIONS,
    },
    {
      permutationName: `${size}, ${variant}, disabled`,
      size,
      variant,
      options: OPTIONS,
      disabled: true,
    },
    {
      permutationName: `${size}, ${variant}, with icon`,
      size,
      variant,
      options: OPTIONS,
      icon: <Server />,
    },
    {
      permutationName: `${size}, ${variant}, with value`,
      size,
      variant,
      options: OPTIONS,
      defaultValue: "tigers",
    },
    {
      permutationName: `${size}, ${variant}, open, with custom option content`,
      size,
      variant,
      options: OPTIONS_WITH_CONTENT,
      defaultValue: "lions",
      defaultOpen: true,
    },
  ]),
);

/** The select, and its popup when open. The popup is portalled outside of the render `container`, so it gets checked separately */
function getSelectAndPopup(container: HTMLElement): Node[] {
  return [container, ...document.querySelectorAll(".vesper-select-positioner")];
}

afterEach(cleanup);

describe("select [unit]", () => {
  test("renders a trigger button", () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");
    expect(trigger).not.toBeNull();
  });

  test("renders placeholder text", () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");
    expect(trigger.textContent).toContain("Select an option");
  });

  test("renders custom placeholder", () => {
    const result = render(
      <Select options={OPTIONS} placeholder="Choose one" />,
    );
    const trigger = result.getByRole("combobox");
    expect(trigger.textContent).toContain("Choose one");
  });

  test("defaults to md size", () => {
    const { container } = render(<Select options={OPTIONS} />);
    const trigger = container.querySelector(".vesper-select");
    expect(trigger).toHaveClass("vesper-select-md");
  });

  SELECT_SIZES.forEach((size) => {
    test(`${size} size class`, () => {
      const { container } = render(<Select options={OPTIONS} size={size} />);
      const trigger = container.querySelector(".vesper-select");
      expect(trigger).toHaveClass(`vesper-select-${size}`);
    });
  });

  SELECT_VARIANTS.forEach((variant) => {
    test(`${variant} variant class`, () => {
      const { container } = render(
        <Select options={OPTIONS} variant={variant} />,
      );
      const trigger = container.querySelector(".vesper-select");
      expect(trigger).toHaveClass(`vesper-select-${variant}`);
    });
  });

  test("custom className is merged", () => {
    const { container } = render(
      <Select options={OPTIONS} className="custom-class" />,
    );
    expect(container.firstChild).toHaveClass("custom-class");
  });

  test("renders icon when provided", () => {
    const { container } = render(
      <Select options={OPTIONS} icon={<Server />} />,
    );
    const icon = container.querySelector(".vesper-select-icon");
    expect(icon).not.toBeNull();
  });

  test("does not render icon when not provided", () => {
    const { container } = render(<Select options={OPTIONS} />);
    const icon = container.querySelector(".vesper-select-icon");
    expect(icon).toBeNull();
  });

  test("renders state indicator", () => {
    const { container } = render(<Select options={OPTIONS} />);
    const indicator = container.querySelector(".vesper-select-state-indicator");
    expect(indicator).not.toBeNull();
  });

  test("disabled trigger has disabled attribute", () => {
    const result = render(<Select options={OPTIONS} disabled />);
    const trigger = result.getByRole("combobox");
    expect(trigger).toBeDisabled();
  });

  test("disabled trigger does not open on click", () => {
    const result = render(<Select options={OPTIONS} disabled />);
    const trigger = result.getByRole("combobox");

    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);
    expect(trigger).not.toHaveAttribute("data-popup-open");
  });

  test("Placeholder defaults to 'Select an option'", () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");
    expect(trigger.textContent).toEqual("Select an option");
  });

  test("custom aria-label", () => {
    const result = render(
      <Select
        options={OPTIONS}
        placeholder="Pick one"
        aria-label="Custom label"
      />,
    );
    const trigger = result.getByRole("combobox");
    expect(trigger).toHaveAttribute("aria-label", "Custom label");
  });

  test("additional props are passed through to wrapper", () => {
    const result = render(<Select options={OPTIONS} data-testid="my-select" />);
    expect(result.container.firstChild).toHaveAttribute(
      "data-testid",
      "my-select",
    );
  });

  test("defaultValue selects the correct option", () => {
    const result = render(<Select options={OPTIONS} defaultValue="tigers" />);
    const trigger = result.getByRole("combobox");
    expect(trigger.textContent).toContain("Tigers");
  });

  test("controlled value selects the correct option", () => {
    const result = render(<Select options={OPTIONS} value="bears" />);
    const trigger = result.getByRole("combobox");
    expect(trigger.textContent).toContain("Bears");
  });

  test("clicking trigger opens dropdown", async () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(trigger).toHaveAttribute("data-popup-open");
    });

    const content = document.querySelector(".vesper-select-popup");
    expect(content).not.toBeNull();
  });

  test("string options render their value as their label", async () => {
    const result = render(<Select options={["Japan", "Canada", "Norway"]} />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const items = document.querySelectorAll(".vesper-select-item");
    expect(items).toHaveLength(3);

    expect(items[0]!.textContent).toContain("Japan");
    expect(items[1]!.textContent).toContain("Canada");
    expect(items[2]!.textContent).toContain("Norway");
  });

  test("options render in dropdown", async () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const items = document.querySelectorAll(".vesper-select-item");
    expect(items).toHaveLength(4);

    expect(items[0]!.textContent).toContain("Lions");
    expect(items[1]!.textContent).toContain("Tigers");
    expect(items[2]!.textContent).toContain("Bears");
    expect(items[3]!.textContent).toContain("Oh my");
  });

  test("selecting an option updates value", async () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const items = document.querySelectorAll(".vesper-select-item");
    await userEvent.click(items[1]!);

    await waitFor(() => {
      expect(trigger.textContent).toContain("Tigers");
    });
  });

  test("selecting an option closes dropdown", async () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const items = document.querySelectorAll(".vesper-select-item");
    await userEvent.click(items[0]!);

    await waitFor(() => {
      expect(trigger).not.toHaveAttribute("data-popup-open");
    });
  });

  test("onValueChange callback fires on selection", async () => {
    const onValueChange = vi.fn();
    const result = render(
      <Select options={OPTIONS} onValueChange={onValueChange} />,
    );
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const items = document.querySelectorAll(".vesper-select-item");
    await userEvent.click(items[2]!);

    await waitFor(() => {
      expect(onValueChange).toHaveBeenCalledWith("bears");
    });
  });

  test("selected option shows checkmark", async () => {
    const result = render(<Select options={OPTIONS} defaultValue="tigers" />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const items = document.querySelectorAll(".vesper-select-item");
    const selectedItem = items[1]!;
    expect(selectedItem).toHaveAttribute("data-selected");
  });

  test("unselected options do not show checkmark", async () => {
    const result = render(<Select options={OPTIONS} defaultValue="tigers" />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const items = document.querySelectorAll(".vesper-select-item");
    expect(items[0]).not.toHaveAttribute("data-selected");
    expect(items[2]).not.toHaveAttribute("data-selected");
    expect(items[3]).not.toHaveAttribute("data-selected");
  });

  test("renders custom content for options, falling back to their label", async () => {
    const result = render(<Select options={OPTIONS_WITH_CONTENT} />);
    await openPopup(result.getByRole("combobox"));

    const labels = document.querySelectorAll(".vesper-select-item-label");

    expect(labels[0]).toContainElement(result.getByTestId("lions-content"));
    expect(
      Array.from(labels)
        .slice(1)
        .map((label) => label.textContent),
    ).toEqual(["Tigers", "Bears", "Oh my"]);
  });

  test("typeahead matches an option's label, not its content", async () => {
    const result = render(
      <Select
        options={[
          { value: "lions", label: "Lions", content: "Tigers" },
          { value: "tigers", label: "Tigers", content: "Lions" },
        ]}
      />,
    );
    await openPopup(result.getByRole("combobox"));

    await userEvent.keyboard("t");

    // the second option's label is "Tigers", even though its content reads "Lions"
    const items = document.querySelectorAll(".vesper-select-item");
    await waitFor(() => {
      expect(items[1]).toHaveAttribute("data-highlighted");
    });
    expect(items[0]).not.toHaveAttribute("data-highlighted");
  });

  test("keyboard open with Enter", async () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");

    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => {
      expect(trigger).toHaveAttribute("data-popup-open");
    });
  });

  test("keyboard open with Space", async () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");

    trigger.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => {
      expect(trigger).toHaveAttribute("data-popup-open");
    });
  });

  test("keyboard close with Escape", async () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(trigger).toHaveAttribute("data-popup-open");
    });

    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(trigger).not.toHaveAttribute("data-popup-open");
    });
  });

  test("keyboard navigation with ArrowDown", async () => {
    const onValueChange = vi.fn();
    const result = render(
      <Select options={OPTIONS} onValueChange={onValueChange} />,
    );
    const trigger = result.getByRole("combobox");

    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Enter}");

    await waitFor(() => {
      expect(onValueChange).toHaveBeenCalledWith("tigers");
    });
  });

  test("empty options renders no items", async () => {
    const result = render(<Select options={[]} />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const items = document.querySelectorAll(".vesper-select-item");
    expect(items).toHaveLength(0);
  });

  test("renders with required prop inside of forms", () => {
    const { container } = render(
      <form>
        <Select options={OPTIONS} required />
      </form>,
    );

    // Base UI Select renders a hidden input to carry the value in form data
    const hiddenInput = container.querySelector("input");
    expect(hiddenInput).toHaveAttribute("required");
  });

  test("renders with name prop inside of forms", () => {
    const { container } = render(
      <form>
        <Select options={OPTIONS} name="animal" />
      </form>,
    );

    // Base UI Select renders a hidden input to carry the value in form data
    const hiddenInput = container.querySelector("input");
    expect(hiddenInput).toHaveAttribute("name", "animal");
  });

  test("trigger is not marked as open when closed", () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");
    expect(trigger).not.toHaveAttribute("data-popup-open");
  });

  test("portals menu content into document.body", async () => {
    const result = render(<Select options={OPTIONS} />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const content = document.querySelector(".vesper-select-popup")!;
    expect(content.closest("dialog")).toBeNull();
    expect(document.body.contains(content)).toBe(true);
  });

  test("portals into the closest dialog ancestor", async () => {
    const result = render(
      <dialog open data-testid="dialog">
        <div>
          <div>
            <Select options={OPTIONS} />
          </div>
        </div>
      </dialog>,
    );
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(document.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const dialog = result.getByTestId("dialog");
    const content = document.querySelector(".vesper-select-popup")!;
    expect(dialog.contains(content)).toBe(true);
  });

  test("portals into the container prop", async () => {
    const container = document.createElement("div");
    document.body.append(container);

    const result = render(<Select options={OPTIONS} container={container} />);
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(container.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    container.remove();
  });

  test("container prop takes precedence over the closest dialog ancestor", async () => {
    const container = document.createElement("div");
    document.body.append(container);

    const result = render(
      <dialog open data-testid="dialog">
        <Select options={OPTIONS} container={container} />
      </dialog>,
    );
    const trigger = result.getByRole("combobox");

    await userEvent.click(trigger);
    await waitFor(() => {
      expect(container.querySelector(".vesper-select-popup")).not.toBeNull();
    });

    const dialog = result.getByTestId("dialog");
    expect(dialog.querySelector(".vesper-select-popup")).toBeNull();

    container.remove();
  });

  test("ref is forwarded to the trigger button", () => {
    const triggerRef = createRef<HTMLButtonElement>();
    const result = render(<Select options={OPTIONS} ref={triggerRef} />);
    const trigger = result.getByRole("combobox");

    expect(triggerRef.current).toBe(trigger);
  });
});

describe("select [snapshot]", () => {
  SELECT_PERMUTATIONS.forEach(({ permutationName, ...props }) => {
    test(permutationName, () => {
      const { container } = render(<Select {...props} />);
      expect(container.firstChild).toMatchSnapshot();
    });
  });
});

describe("select [a11y]", () => {
  describe.each(["light", "dark"] as const)("theme: %s", (theme) => {
    beforeEach(() => {
      document.documentElement.setAttribute("data-vesper-theme", theme);
      document.body.style.setProperty(
        "background",
        "var(--vesper-color-stone-0)",
      );
    });

    afterEach(() => {
      document.documentElement.removeAttribute("data-vesper-theme");
      document.body.style.removeProperty("background");
    });

    SELECT_PERMUTATIONS.forEach(({ permutationName, ...props }) => {
      test(`wcag2aa (${permutationName}, ${theme})`, async () => {
        const { container } = render(
          <Select {...props} aria-label="Select label" />,
        );
        expect(
          await axe.run(getSelectAndPopup(container)),
        ).toHaveNoViolations();
      });
    });
  });
});

describe("select [a11y, high contrast]", () => {
  emulateHighContrast();

  describe.each(["light", "dark"] as const)("theme: %s", (theme) => {
    beforeEach(() => {
      document.documentElement.setAttribute("data-vesper-theme", theme);
      document.body.style.setProperty(
        "background",
        "var(--vesper-color-stone-0)",
      );
    });

    afterEach(() => {
      document.documentElement.removeAttribute("data-vesper-theme");
      document.body.style.removeProperty("background");
    });

    SELECT_PERMUTATIONS.forEach(({ permutationName, ...props }) => {
      test(`wcag2aaa (${permutationName}, ${theme})`, async () => {
        const { container } = render(
          <Select {...props} aria-label="Select label" />,
        );
        expect(
          await runAxeWcag2aaa(getSelectAndPopup(container)),
        ).toHaveNoViolations();
      });
    });
  });
});

// type-level assertions, verified by `yarn check-types`
describe("select [types]", () => {
  test("accepts readonly options", () => {
    const options = [{ value: "lions", label: "Lions" }, "Tigers"] as const;
    <Select options={options} />;
  });
});
