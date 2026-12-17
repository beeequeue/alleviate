---
"alleviate": patch
---

Fixed `memoize` returning resolved values instead of promises on cache hits. Concurrent calls with the same arguments now share the pending promise.
