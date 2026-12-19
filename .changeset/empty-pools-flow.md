---
"alleviate": patch
---

Fixed `Limiter` getting stuck with `pool: 0` or `refill: 0`. Setting `pool`, `refill` or `refillInterval` to `0` now disables rate limiting.
