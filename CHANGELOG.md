# alleviate

## 0.3.1

### Patch Changes

- [#25](https://github.com/beeequeue/alleviate/pull/25) [`6fb7803`](https://github.com/beeequeue/alleviate/commit/6fb78037de9a5a09ba05e063ace475f7022d8a59) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed `Queue` and `Limiter` throwing in environments without `Promise.withResolvers`

## 0.3.0

### Minor Changes

- [#14](https://github.com/beeequeue/alleviate/pull/14) [`8cf1739`](https://github.com/beeequeue/alleviate/commit/8cf173976bdb862692cc84ae855409ed63fa128b) Thanks [@beeequeue](https://github.com/beeequeue)! - Added `BatchError` and `TimeoutError` to exports

- [#14](https://github.com/beeequeue/alleviate/pull/14) [`8cf1739`](https://github.com/beeequeue/alleviate/commit/8cf173976bdb862692cc84ae855409ed63fa128b) Thanks [@beeequeue](https://github.com/beeequeue)! - `DataLoader.prime()` no longer overwrites cached values.

  Call `.clear(key)` before `.prime(key, value)` to replace a value.

- [#14](https://github.com/beeequeue/alleviate/pull/14) [`8cf1739`](https://github.com/beeequeue/alleviate/commit/8cf173976bdb862692cc84ae855409ed63fa128b) Thanks [@beeequeue](https://github.com/beeequeue)! - Invalid `DataLoader` `maxBatchSize` values now throw a `RangeError`.

### Patch Changes

- [#24](https://github.com/beeequeue/alleviate/pull/24) [`38a702c`](https://github.com/beeequeue/alleviate/commit/38a702c244d3ade4cd21da3be12b38231f6ced43) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed `memoize` returning cached results for different arguments

- [#24](https://github.com/beeequeue/alleviate/pull/24) [`38a702c`](https://github.com/beeequeue/alleviate/commit/38a702c244d3ade4cd21da3be12b38231f6ced43) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed `DataLoader` returning cached results for different keys by sharing the `memoize` serializer

- [#22](https://github.com/beeequeue/alleviate/pull/22) [`2a6eba2`](https://github.com/beeequeue/alleviate/commit/2a6eba23128ee00e9fa144b99759ee326a4eac85) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed `Limiter` getting stuck with `pool: 0` or `refill: 0`. Setting `pool`, `refill` or `refillInterval` to `0` now disables rate limiting.

- [#14](https://github.com/beeequeue/alleviate/pull/14) [`8cf1739`](https://github.com/beeequeue/alleviate/commit/8cf173976bdb862692cc84ae855409ed63fa128b) Thanks [@beeequeue](https://github.com/beeequeue)! - `DataLoader` now skips cache key serialization when `cache: false`

- [#14](https://github.com/beeequeue/alleviate/pull/14) [`8cf1739`](https://github.com/beeequeue/alleviate/commit/8cf173976bdb862692cc84ae855409ed63fa128b) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed failed `DataLoader` batches clearing newer cache entries.

- [#23](https://github.com/beeequeue/alleviate/pull/23) [`d99bb77`](https://github.com/beeequeue/alleviate/commit/d99bb777cdf604272aa3b1244ef77f1c757f79ee) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed `LRU` returning stale values when a key was updated to `null` or `undefined`

- [#20](https://github.com/beeequeue/alleviate/pull/20) [`d72ac0f`](https://github.com/beeequeue/alleviate/commit/d72ac0f92fb06a8042f7b23bb6e18fafd2b6e863) Thanks [@beeequeue](https://github.com/beeequeue)! - Optimized `TTLMap` and fixed its cleanup timer keeping Node.js alive

- [#22](https://github.com/beeequeue/alleviate/pull/22) [`2a6eba2`](https://github.com/beeequeue/alleviate/commit/2a6eba23128ee00e9fa144b99759ee326a4eac85) Thanks [@beeequeue](https://github.com/beeequeue)! - `createQueue` and `createLimiter` now throw a `RangeError` when passed `NaN` for a numeric option

- [#22](https://github.com/beeequeue/alleviate/pull/22) [`2a6eba2`](https://github.com/beeequeue/alleviate/commit/2a6eba23128ee00e9fa144b99759ee326a4eac85) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed `Queue` and `Limiter` getting stuck with `concurrency: 0`. This now disables the concurrency limit.

- [#20](https://github.com/beeequeue/alleviate/pull/20) [`d72ac0f`](https://github.com/beeequeue/alleviate/commit/d72ac0f92fb06a8042f7b23bb6e18fafd2b6e863) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed `TTLMap` entries not expiring after calling `.get()`

- [#24](https://github.com/beeequeue/alleviate/pull/24) [`38a702c`](https://github.com/beeequeue/alleviate/commit/38a702c244d3ade4cd21da3be12b38231f6ced43) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed `memoize` returning resolved values instead of promises on cache hits. Concurrent calls with the same arguments now share the pending promise.

- [#24](https://github.com/beeequeue/alleviate/pull/24) [`38a702c`](https://github.com/beeequeue/alleviate/commit/38a702c244d3ade4cd21da3be12b38231f6ced43) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed `memoize` and `DataLoader` missing cache hits when symbol properties were added in a different order

- [#20](https://github.com/beeequeue/alleviate/pull/20) [`d72ac0f`](https://github.com/beeequeue/alleviate/commit/d72ac0f92fb06a8042f7b23bb6e18fafd2b6e863) Thanks [@beeequeue](https://github.com/beeequeue)! - Stopped `Limiter` from scheduling unnecessary refill timers at the concurrency limit

- [#22](https://github.com/beeequeue/alleviate/pull/22) [`2a6eba2`](https://github.com/beeequeue/alleviate/commit/2a6eba23128ee00e9fa144b99759ee326a4eac85) Thanks [@beeequeue](https://github.com/beeequeue)! - Setting `timeout` to `0` now disables the timeout in `Limiter`

- [#14](https://github.com/beeequeue/alleviate/pull/14) [`8cf1739`](https://github.com/beeequeue/alleviate/commit/8cf173976bdb862692cc84ae855409ed63fa128b) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed `DataLoader` not rejecting loads when the loader throws synchronously or returns invalid results.

## 0.2.3

### Patch Changes

- [#9](https://github.com/beeequeue/alleviate/pull/9) [`a673034`](https://github.com/beeequeue/alleviate/commit/a673034ae414a2c9f9bb40f5a20ec5b2055b75b0) Thanks [@beeequeue](https://github.com/beeequeue)! - Removed `fnva1-64` again as it killed performance

- [#9](https://github.com/beeequeue/alleviate/pull/9) [`a673034`](https://github.com/beeequeue/alleviate/commit/a673034ae414a2c9f9bb40f5a20ec5b2055b75b0) Thanks [@beeequeue](https://github.com/beeequeue)! - Optimized `memoize` and `DataLoader` performance.

## 0.2.2

### Patch Changes

- [`3ada5fa`](https://github.com/beeequeue/alleviate/commit/3ada5fafe020340348a47e1adaa112d9d48a247d) Thanks [@beeequeue](https://github.com/beeequeue)! - `memoize` and `DataLoader` now uses `fnv1a-64` for hashing in their serializer functions

## 0.2.1

### Patch Changes

- [`85f24d3`](https://github.com/beeequeue/alleviate/commit/85f24d3b5f8555e9d477aea4342cac036191482e) Thanks [@beeequeue](https://github.com/beeequeue)! - Fixed Limiter infinite loop with `refillInterval: 0`

## 0.2.0

### Minor Changes

- 4a937cb: Added `DataLoader` implementation

### Patch Changes

- 0c74ee7: Fixed `Limiter` timeout promise rejection not working properly
- e695003: Fixed browser usage by removing `node:crypto` requirement in `memoize`

## 0.1.1

### Patch Changes

- b68aa2c: Added `.delete()` to `LRU`

## 0.1.0

### Minor Changes

- Initial release
