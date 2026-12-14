---
"@tenstorrent/vesper": patch
---

`<Select>` options can now render custom content, and its dropdown can be opened and closed programmatically, like `<Combobox>`:

- `SelectItem` options accept an optional `content`, rendered in place of the option's `label` in the dropdown. The trigger still displays the selected option's `label`, and typing to jump to an option still matches against each `label`.
- The new `open` and `onOpenChange` props control whether the dropdown is open, and `defaultOpen` opens it initially when uncontrolled.
