---
"@tenstorrent/vesper": patch
---

`<Combobox>` options can now render custom content, and a custom icon can replace its search icon:

- `ComboboxItem` options accept an optional `content`, rendered in place of the option's `label` in the dropdown. Options are still filtered against their `label` alone, and selecting an option still fills the input with its `label`.
- The new `icon` prop replaces the search icon at the leading edge of the input. Empty values, like `null` or `false`, render the default search icon.
- The leading icon is now wrapped in a `<span>` with the `vesper-combobox-icon` class. If your styles target the `vesper-combobox-search-icon` class, update them to target `vesper-combobox-icon` instead.
