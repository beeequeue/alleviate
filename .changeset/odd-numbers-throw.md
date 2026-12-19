---
"alleviate": patch
---

`createQueue` and `createLimiter` now throw a `RangeError` when passed `NaN` for a numeric option
