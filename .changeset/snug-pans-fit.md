---
"@tenstorrent/vesper": patch
---

Fixed a bug where content inside `<Admonition>` could overflow past its bounds. Long URLs, long inline code, and wide elements like code blocks and tables now stay within the admonition, and long unbroken strings wrap. The element wrapping the admonition's children now also has a `vesper-admonition-children` class name.
