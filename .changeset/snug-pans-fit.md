---
"@tenstorrent/vesper": patch
---

Fixed a bug where the content wrapper inside `<Admonition>` could not shrink to the available width. Added wrapping styling for long unbroken text. The element wrapping the admonition's children now also has a `vesper-admonition-children` class name.
