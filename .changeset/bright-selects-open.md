---
"@tenstorrent/vesper": patch
---

`<Select>` now supports leading icons in its options, and its dropdown can be opened and closed programmatically, like `<Combobox>`:

- `SelectItem` options accept an optional `icon`, rendered to the left of the option's label in the dropdown. The trigger only displays the selected option's `label`.
- The new `open` and `onOpenChange` props control whether the dropdown is open, and `defaultOpen` opens it initially when uncontrolled.
