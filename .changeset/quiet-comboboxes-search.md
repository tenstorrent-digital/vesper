---
"@tenstorrent/vesper": patch
---

`<Combobox>` now supports leading icons in its options, and a custom icon in place of its search icon:

- `ComboboxItem` options accept an optional `icon`, rendered to the left of the option's label in the dropdown. Options are still filtered against their `label` alone.
- The new `icon` prop replaces the search icon at the leading edge of the input. Empty values, like `null` or `false`, render the default search icon.
- The leading icon is now wrapped in a `<span>` with the `vesper-combobox-icon` class. If your styles target the `vesper-combobox-search-icon` class, update them to target `vesper-combobox-icon` instead.
