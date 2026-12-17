---
"alleviate": minor
---

`DataLoader.prime()` no longer overwrites cached values.

Call `.clear(key)` before `.prime(key, value)` to replace a value.
