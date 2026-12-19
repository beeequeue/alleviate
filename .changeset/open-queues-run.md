---
"alleviate": patch
---

Fixed `Queue` and `Limiter` getting stuck with `concurrency: 0`. This now disables the concurrency limit.
