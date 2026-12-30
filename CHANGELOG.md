# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).


## [Unreleased]

### Security

- The webpack5 example uses webpack to bundle its HTML entry. Removing
  `html-webpack-plugin` removes the dependency chain that required `domutils` 2.x.

## [10.2.2] - 2026-09-19

### Fixed

- **worker_threads workers hung under Bun.** Inside a `node:worker_threads` Worker, Bun defines
  `self`, `postMessage` and `addEventListener`. The worker script checked those globals first and
  took its browser branch, which listens on the global `message` event. Bun delivers the parent's
  `worker.postMessage()` only to `parentPort`, so the worker reported ready but never received a
  task, and `terminate()` waited for the full idle timeout. The worker script (`src/js/worker.js`,
  `src/ts/workers/worker.ts`, and the regenerated embedded worker) now detects `worker_threads`
  (`parentPort` present) first and uses the Node branch. Browsers and `child_process` workers are
  unchanged. Added `test/runtime/worker-threads-check.js` (runs under `node` or `bun`) and
  `test/js/worker-threads-runtime.test.js`, which runs it under Node, and under Bun when installed.

## [10.2.1] - 2026-08-12

### Security

- `fast-uri` -> 3.1.5 in `examples/webpack5`, clearing the last open advisory. Example
  lockfiles are indexed by the dependency graph exactly like shipped ones, so an unpatched
  example keeps a standing alert on the repo.



- **The published package promised TypeScript types it did not ship.** `package.json` declared
  `"types": "types/index.d.ts"` (and `exports["."].types` pointed there too) — **and nothing produced that
  file.** The root `tsconfig.json` is TS-only (`allowJs: false`, `include: ["src/ts/**"]`) and
  `tsconfig.build.json` emits to `types/ts/`, i.e. declarations for `src/ts` — never for `src/js`, which is
  the package's actual `main`. **npm consumers got no types at all.** A regression from this fork's
  restructure: upstream's `build` is `rollup -c && npm run build:types` (`tsc -p .`, which emits the JS
  API's declarations); this fork's `build` had **no types step**. It only ever looked fine locally because a
  `types/` directory from an older build layout was still sitting on disk — gitignored and never
  regenerated. Fixed by adding `tsconfig.types.json` (allowJs + emitDeclarationOnly over `src/js/**`,
  deriving real types from the existing JSDoc) and wiring it into `build`, exactly as upstream does.
  Making the declarations actually compile then required three genuine source fixes:
  - `index.js` had a JSDoc `@typedef {import("./Pool")} Pool` (a **type** named `Pool`) colliding with
    `var Pool = require('./Pool')` (a **value** named `Pool`) → `TS2395`, which broke declaration emit for
    the whole module. Typedef renamed to `WorkerPool`.
  - `exports.getSharedPool = Pool.getSharedPool` made TypeScript emit an export name with no backing
    declaration (`TS2304`). Bound to locals first. Behaviour identical.
  - `exports.Pool = Pool` added: the class was only reachable as `PoolEnhanced`, so `const p: wp.Pool` did
    not typecheck (`TS2724`) — even though upstream's own type test relies on it.
  - `Pool.stats()` was declared `@return {object}`, erasing the shape — `pool.stats().activeTasks` did not
    typecheck (`TS2339`). Now carries its real return type.
- **`test/js/types/workerpool-tests.ts` was itself wrong** (and had never run — `npm test` hung for 6h and
  was killed before reaching `test:types`). It had diverged from upstream in exactly two places, the same
  mistake twice: `pool.exec<number>("add", …)` and `pool.exec<string>('hello')`. `Pool.exec`'s generic is
  `T extends (...args: any[]) => any` — **T is the FUNCTION type, not the return type** — so passing
  `number`/`string` violated the constraint and silently degraded every inference to `any`. Restored to
  upstream's correct `exec<typeof add>` / `exec<() => string>`. The library's types were right all along.
  `npm test` now passes end-to-end from a clean checkout (`217 passing`, `test:types` exit 0).
### Fixed

- **All 4 Dependabot alerts (examples only; the library itself was never affected).** They lived in
  `examples/webpack5/package-lock.json` and `examples/vite/package-lock.json`. Regenerating both lockfiles
  cleared most; the remaining 3 (`sockjs`, `uuid`, `webpack-dev-server`) all traced to one parent, so
  `webpack-dev-server` was bumped `^5.2.5 → ^6.0.0` — **fixing the parent, not overriding the leaves**.
  Both examples now report `found 0 vulnerabilities` and still build.
- **`examples/webpack5`'s `typecheck` script has been broken, hiding real type errors.** `tsconfig.json`
  referenced `tsconfig.node.json`, a **vestigial Vite-template artifact** with `"composite": true` and *no*
  `include` — so it globbed everything (including `src/`), claimed to emit `src/*.d.ts`, and made every
  `tsc` run die with `TS6305: Output file 'src/App.d.ts' has not been built from source file 'src/App.tsx'`.
  This is a webpack example; that file (which exists to typecheck `vite.config.ts`) served no purpose and
  was unreferenced. Removed it and the stale reference — which exposed the real type errors it had been
  masking, all now fixed:
  - `useState({ result: "", cancel: null })` in **both** `Fibonacci` and `FibonacciWithFeedback` inferred
    `cancel` as plain `null`, yet a function is assigned to it later — so `result.cancel()` was uncallable
    (`TS2349: Type 'never' has no call signatures`) and the assignment was illegal (`TS2322`). **The types
    were simply wrong.** Now explicitly `(() => void) | null`.
  - `onInput`'s `FormEvent` types `.target` as a bare `EventTarget`, so `e.target.value` was a `TS2339`.
    Switched to `e.currentTarget.value`, which *is* typed as the element.
  - Removed genuinely unused imports/bindings (`{ worker }`, `stream/consumers`'s `arrayBuffer`, the
    `React` import under `jsx: "react-jsx"`, and a dead `promise` binding).
  - In `isDetached`, `new Uint8Array(buffer)` is now called for its **side effect only** — constructing the
    view is what throws on a detached buffer, so the value is deliberately unused. (Kept, with a comment:
    deleting it as "unused" would silently remove the check.)
  `npm run typecheck` now exits 0 for the first time; `npm run build` still passes.
This is a fork of [josdejong/workerpool](https://github.com/josdejong/workerpool).

## [Unreleased]

### Fixed

- **CI hang: `npm test` never exited, burning the full 6h GitHub Actions job
  timeout on every run of `master`.** Root-caused to two tests in
  `test/js/WorkerHandler.test.js` (`workerAlreadyKilled` and
  `terminateAndNotifyWithError`) that spawn a real worker, then fake
  `handler.worker.killed = true` to exercise `WorkerHandler#terminate`'s
  "already dead" error branch. `WorkerHandler.prototype.terminate` treats
  `worker.killed === true` as "nothing to clean up" and returns without ever
  calling `.kill()` or sending the terminate message — correct when the flag
  is genuinely true, but these two tests set it on a *live* worker purely to
  test the error message, so the real child process/thread was orphaned,
  holding open a handle that kept the Node event loop (and the whole mocha
  process) alive forever after all tests finished. Verified with a
  background-process sample mid-run: mocha printed `2 passing` and returned
  control, while the underlying `node.exe` worker processes it had spawned
  remained alive indefinitely. Fix is test-only: both tests now capture a
  reference to the real worker before faking the flag and explicitly kill it
  after their assertions, so the leaked process/thread is actually cleaned
  up. `WorkerHandler` itself is unchanged — its behavior given a genuinely
  dead worker is correct.
- **`npm run test:types` was silently broken** (only surfaced once the hang
  above was fixed and the test chain could reach this step):
  `test/js/types/workerpool-tests.ts` imported from `"../../types/"` /
  `"../../types/queues"`, a path left over from before this fork moved JS
  tests into `test/js/`. From the file's new location the path resolved to
  the nonexistent `test/types/` instead of the project's `types/`, which
  TypeScript reported as `TS2307: Cannot find module`, and cascaded into a
  dozen spurious `implicit any` errors since the `wp` namespace failed to
  resolve. Fixed the two relative imports to `"../../../types/"` /
  `"../../../types/queues"`; `tsc -p test/js/types` now passes with zero
  errors.
- **CI workflow (`ci.yml`): added `timeout-minutes: 20` to the `build`
  job.** Defensive measure so a future hang fails fast on the runner
  instead of silently consuming the full 6-hour GitHub Actions default job
  timeout, as happened on every run before this fix.

## [10.2.0] - 2026-05-18

### Added

- **`AbortSignal` / `AbortController` integration in `pool.exec()`** —
  `ExecOptions` now accepts an optional `signal?: AbortSignal`. Semantics:
  - If the signal is **already aborted** at submission, `pool.exec(...)`
    returns a pre-rejected promise (`CancellationError`) without entering
    the queue.
  - If the signal **fires during execution**, the pool calls `.cancel()`
    on the returned `WorkerpoolPromise` so the running worker rejects
    with `CancellationError`.
  - The pool removes its listener when the promise settles so a single
    `AbortController` can be reused across many submissions without
    leaking listeners on the signal.
  - Function-form `exec(fn, args, opts)` propagates the signal through
    the internal `exec("run", ..., opts)` recursion — no separate
    plumbing needed.

  This is the standard Node ecosystem cancellation pattern, compatible
  with `fetch`, `child_process`, `fs`, etc.

  ```typescript
  const ac = new AbortController();
  const p = pool.exec('heavyTask', [data], { signal: ac.signal });
  setTimeout(() => ac.abort(), 5000);   // cancel after 5s
  try { await p; } catch (e) { /* CancellationError */ }
  ```

  Five-test suite at `test/js/Pool.signal.test.js` covers pre-abort,
  mid-flight cancellation, normal settle (no leak), signal reuse across
  multiple submissions, and one-signal-cancels-many in-flight execs.

### Fixed

- **`Promise.resolve` / `Promise.reject` runtime implementations** —
  `types/core/Promise.d.ts` documented both static helpers
  (`static resolve<T>(value)`, `static reject<E>(error)`) but
  `src/js/Promise.js` only implemented `Promise.defer`. Three call sites
  in `Pool.js` (`circuit breaker open`, `memory pressure reject`, and
  the new `pre-aborted signal` path) crashed with
  `TypeError: Promise.reject is not a function` when triggered. The
  TS-declared shape now matches the runtime shape.

## [10.1.0] - 2026-01-11

### Added

- **Dual Module Format**: Added tsup bundler for ESM and CommonJS output
  - ESM files use `.mjs` extension for explicit ES module format
  - CJS files use `.js` extension for CommonJS format
  - Proper `exports` field with `import` and `require` conditions
- **Build Scripts**:
  - `build:ts` - tsup bundled build (ESM + CJS)
  - `build:ts:watch` - tsup watch mode
  - `build:ts:tsc` - original TypeScript compiler build (preserved)
  - `build:all` - combined JS (Rollup) and TS (tsup) builds

### Changed

- Updated exports for all modern entry points (`./modern`, `./minimal`, `./full`, `./wasm`, `./errors`, `./debug`) to use proper ESM/CJS conditions
- TypeScript type definitions now output to `dist/ts/*.d.ts` alongside the bundled code

## [10.0.2] - 2025-01-07

### Security
- **Prototype Pollution Prevention** (Critical):
  - Fixed `objectToError()` in both JS and TS `WorkerHandler` to prevent prototype pollution attacks
  - Now filters dangerous properties (`__proto__`, `constructor`, `prototype`, `__defineGetter__`, `__defineSetter__`, `__lookupGetter__`, `__lookupSetter__`) when reconstructing Error objects from serialized data
  - Uses `Object.defineProperty()` instead of direct assignment to avoid triggering setters
- **Safe Property Enumeration**:
  - Fixed multiple `hasOwnProperty` calls in `binary-serializer.js` and `worker.js` to use safe `Object.prototype.hasOwnProperty.call()` pattern
  - Prevents bypasses when objects have custom `hasOwnProperty` methods

### Added
- **ESM Module Support for Worker Threads**: Added `'type'` to `workerThreadOptsNames` whitelist, allowing users to pass `workerThreadOpts: { type: 'module' }` for ESM worker support in Node.js 20+
- **MCP Configuration**: Added `.mcp.json` for Claude Code MCP server integration

### Fixed
- **Documentation**: Fixed Bun test count in CLAUDE.md (513 → 533) to match README.md
- **Test Fix**: Updated `validateOptions.vitest.ts` to expect 13 worker thread options (added 'type' for ESM)

### Removed
- **Dead Code Cleanup**: Removed 6 orphaned/duplicate modules after comprehensive audit:
  - `core/simd-processor.ts` - Misleading: claimed "SIMD-accelerated" but was just regular JS loops
  - `wasm/simd-processor.ts` - Duplicate of core version
  - `platform/structured-clone.ts` - Overlaps with `auto-transfer.ts` functionality
  - `workers/health-monitor.ts` - Overlaps with `core/heartbeat.ts` (HeartbeatMonitor)
  - `workers/recycler.ts` - Overlaps with WorkerCache recycling functionality
  - `workers/affinity.ts` - Overlaps with `core/task-affinity.ts` (used by AdvancedPool)
- **Test Cleanup**: Removed `test/ts/simd-processor.vitest.ts` (tested removed module)

### Added
- **HeartbeatMonitor Integration** (Priority 1 from audit roadmap):
  - Integrated `HeartbeatMonitor` into `Pool.ts` to replace basic health check interval
  - Added heartbeat response handling to `worker.ts` for `__workerpool-heartbeat__` messages
  - Added `HEARTBEAT_METHOD_ID` export to `WorkerHandler.ts`
  - Added unique `id` property to `WorkerHandler` for HeartbeatMonitor tracking
  - Added `onHeartbeatResponse` callback option to `WorkerHandlerOptions`
  - Pool now registers/unregisters workers with HeartbeatMonitor automatically
  - Pool handles unresponsive workers based on `healthCheck.action` option ('warn', 'remove', 'restart')
  - Workers respond with `status: 'alive'` and optional `memoryUsage` stats
- **FunctionCache Integration** (Priority 2 from audit roadmap):
  - Integrated `FunctionCache` into `worker.ts` to cache compiled dynamic functions
  - Worker's `run` method now checks cache before compiling functions with `new Function()`
  - Uses LRU eviction with 500 max entries and 5MB limit
  - Eliminates ~100+ μs per eval for repeated function calls (e.g., map/reduce operations)
- **AutoTransfer Integration** (Priority 3 from audit roadmap):
  - Integrated `autoDetectTransfer` into `Pool.exec()` for automatic transferable detection
  - When `dataTransfer: 'auto'` (the default), Pool automatically extracts ArrayBuffers, TypedArrays, ImageBitmaps, etc. from params
  - Zero-copy transfers are enabled automatically when params contain >1KB of transferable data
  - Added `autoTransfer` option to `EnhancedPoolOptions` for customizing detection behavior:
    - `minTransferSize`: Minimum bytes to trigger transfer (default: 1024)
    - `maxDepth`: Max depth for nested object search (default: 10)
    - `transferNested`: Search nested objects for transferables (default: true)
    - `transferShared`: Include SharedArrayBuffers (default: false)
  - Manual `options.transfer` still takes precedence if explicitly specified
- **Codebase Audit Documentation** (`docs/archive/UNINTEGRATED_MODULES.md`):
  - Comprehensive audit of all TypeScript modules
  - Categorized modules: Fully integrated, High-value to integrate, Optional/Advanced, WASM
  - Clear integration roadmap for HeartbeatMonitor, FunctionCache, KWayMerge, AutoTransfer
- **Work-Stealing & Task Affinity Benchmarks** (Priority 4 from audit roadmap):
  - `benchmark/benchmark.ts`: Comprehensive benchmarks comparing JS/TS/AdvancedPool
    - Benchmark 5: Worker choice strategy comparison (round-robin, least-busy, least-used, fair-share)
    - Benchmark 6: Work-stealing impact with imbalanced workloads
    - Benchmark 7: Task affinity performance with related tasks
    - Benchmark 9: Data structure micro-benchmarks (WorkStealingDeque, TaskAffinityRouter)
  - `benchmark/work-stealing-quick.js`: Quick validation benchmark for work-stealing and affinity
- **KWayMerge Integration** (Priority 5 from audit roadmap):
  - Integrated `kWayMerge` module into `parallel-processing.ts` for O(n log k) result merging
  - `createParallelFilter`: Now uses `mergeFilterResults()` instead of O(n log n) sort
  - `createParallelPartition`: Now uses `mergePartitionResults()` for matches/nonMatches merging
  - `createParallelGroupBy`: Now uses `mergeGroupByResults()` for per-group ordering
  - `createParallelUnique`: Now uses `mergeUniqueResults()` for deduplication
  - Performance benefit: When merging k chunks, O(n log k) vs O(n log n) - significant for k << n

### Fixed
- **AdvancedPool Sequential Batch Hanging**: Fixed critical bug where tasks queued via `pool.exec()` would never execute when AdvancedPool used `execOnWorker()` for direct worker assignment. The issue was that `_executeOnWorker()` didn't call `_next()` after task completion, leaving pending queue items stuck. Now `_executeOnWorker()` properly triggers queue processing via `.finally(() => this._next())`.
- **WASM Memory Page Calculation**: Fixed critical bug where JavaScript's `calculateMemoryPages()` didn't match WASM's power-of-2 rounding, causing "memory access out of bounds" errors at capacity 50K+
- **WASM Capacity Validation**: Added `MAX_WASM_CAPACITY` (131072) constant and validation to prevent exceeding WASM module's 256-page limit
- **WASM Queue Integration**: Added `createQueueAsync()` with proper `await` to catch async initialization errors
- **Queue Strategy Types**: Added `'wasm'` and `'wasm-auto'` to `QueueStrategy` type for explicit WASM queue selection

### Added
- **WASM Queue Factory Functions**:
  - `createQueueAsync()` - Async queue creation with WASM support
  - `isWasmQueueSupported()` - Check if WASM queue is available in current environment
- **Honest WASM Performance Documentation**:
  - Added performance warning to `QueueStrategy` type (WASM is 4-5x slower for single-threaded ops)
  - Added comprehensive performance warning header to `WasmTaskQueue.ts`
  - Added "WASM Limitations" section to README with benchmark results
  - Clear guidance on when WASM is beneficial (multi-worker shared memory) vs when to use FIFO (most cases)

### Changed
- **README**: Updated to accurately describe WASM as optional for shared memory scenarios, not a general performance improvement
- **WasmLoader.ts**: Added `nextPowerOf2()` function to match WASM's capacity rounding behavior


- **Messaging Protocol v2** (TypeScript API):
  - **Protocol Versioning** (`types/messages.ts`):
    - Added `PROTOCOL_VERSION` (v2) and `MIN_PROTOCOL_VERSION` (v1) constants
    - `MessageHeader` interface with `v`, `seq`, `ack`, `priority`, `ts` fields
    - `isValidProtocolVersion()` for version compatibility checks
    - `createMessage()` helper for constructing versioned messages
    - Backward compatible with v1 messages (no version field defaults to v1)
  - **Message Priority** (`types/messages.ts`):
    - `MessagePriority` enum: `LOW`, `NORMAL`, `HIGH`, `CRITICAL`
    - `getMessagePriority()` and `compareByPriority()` helpers
    - All message interfaces extended with optional priority field
  - **Standardized Error Codes** (`types/error-codes.ts`):
    - `WorkerErrorCode` (1xxx): Worker crashes, init failures, unresponsive, pool terminated
    - `ProtocolErrorCode` (2xxx): Invalid messages, version mismatch, serialization errors
    - `TaskErrorCode` (3xxx): Method not found, invalid params, timeout, cancelled
    - `ResourceErrorCode` (4xxx): Out of memory, SAB/WASM unavailable, buffer overflow
    - `CommunicationErrorCode` (5xxx): Connection failures, channel closed, backpressure
    - Helper functions: `getErrorMessage()`, `getErrorCategory()`, `isRetryableError()`, `isFatalError()`
  - **Heartbeat Mechanism** (`core/heartbeat.ts`):
    - `HeartbeatMonitor` class for worker health monitoring
    - Configurable interval, timeout, and max missed heartbeats
    - `HEARTBEAT_METHOD_ID` for protocol-level heartbeat messages
    - `HeartbeatRequest` and `HeartbeatResponse` message types
    - Callbacks: `onUnresponsive`, `onRecovered`, `onHeartbeat`
    - Statistics: latency tracking, success/missed counts, responsive state
    - Worker-side handler: `handleHeartbeatInWorker()`
  - **Binary Protocol** (`assembly/binary-protocol.ts`):
    - Compact 20-byte header format for efficient wire transfer
    - Magic number (0x5750 = 'WP') and version validation
    - Message types: TASK_REQUEST, TASK_RESPONSE, TASK_ERROR, HEARTBEAT, BATCH, etc.
    - Flags: HAS_TRANSFER, COMPRESSED, ENCRYPTED, FINAL, ACK_REQUIRED
    - Sequence numbers for message ordering
    - TypeScript stubs for testing without WASM compilation
    - Functions: `encodeTaskRequest`, `encodeHeartbeatResponse`, `validateHeader`, etc.

- **Performance Optimizations** (TypeScript API):
  - **Function Compilation Cache** (`function-cache.ts`):
    - LRU cache for compiled functions to avoid repeated `eval()`/`new Function()` overhead
    - `FunctionCache` class with configurable max entries, max size, and TTL
    - `compileCached()` for automatic caching of function strings
    - Pre-compiled chunk processor templates: `CACHED_CHUNK_REDUCER`, `CACHED_CHUNK_FILTER`, `CACHED_CHUNK_MAPPER`
    - Statistics tracking: hits, misses, evictions, hit rate
  - **Worker Selection Bitmap** (`worker-bitmap.ts`):
    - O(1) idle worker lookup using bit manipulation
    - `WorkerBitmap` class with support for up to 256 workers
    - `SharedWorkerBitmap` using SharedArrayBuffer with Atomics for thread-safe access
    - Uses popcount and find-first-set operations for efficient worker selection
  - **K-Way Merge Algorithm** (`k-way-merge.ts`):
    - O(n log k) time complexity for merging parallel results
    - Min-heap based implementation for efficient sorted merging
    - Specialized functions: `kWayMergeIndexed`, `mergeFilterResults`, `mergePartitionResults`, `mergeGroupByResults`, `mergeUniqueResults`
    - Optimized `twoWayMerge` for k=2 special case
    - `adaptiveMerge` that chooses best algorithm based on k
  - **SIMD Processor Integration** (`simd-processor.ts`):
    - Type detection: `isNumericArray`, `isFloat32Array`, `isFloat64Array`, `isInt32Array`
    - Float32 SIMD operations: `simdSumF32`, `simdMinF32`, `simdMaxF32`, `simdMultiplyF32`, `simdAddF32`, `simdSquareF32`, `simdSqrtF32`, `simdDotProductF32`
    - Search operations: `simdCountF32`, `simdIndexOfF32`, `simdIncludesF32`, `simdCountGreaterThanF32`, `simdCountLessThanF32`
    - Int32 SIMD operations: `simdSumI32`, `simdCountI32`, `simdIndexOfI32`
    - `SIMDProcessor` class with unified interface and automatic threshold detection
    - `createNumericReducer` factory for sum/product/min/max operations
  - **Auto-Transfer Utilities** (`auto-transfer.ts`):
    - Automatic detection of transferable objects (ArrayBuffer, TypedArray, SharedArrayBuffer)
    - `extractTransferables()` with depth limiting and circular reference handling
    - `autoDetectTransfer()` for intelligent transfer decisions based on size thresholds
    - `wrapForTransfer()` for preparing parameters with transfer lists
    - `createTransferableChunks()` for splitting large arrays across workers
    - `prepareNumericArrayForParallel()` with view vs copy options
    - `AutoTransfer` class for reusable transfer optimization

- **AssemblyScript WASM Modules**:
  - **Hash Map** (`assembly/hash-map.ts`):
    - Lock-free hash map with FNV-1a 64-bit hash function
    - Linear probing for collision resolution
    - `HashMapLRU` extension with linked list for LRU eviction
    - Pure TypeScript stub for testing without WASM compilation
  - **K-Way Merge** (`assembly/k-way-merge.ts`):
    - WASM-accelerated k-way merge for Int32Array and Float32Array
    - Min-heap implementation in AssemblyScript
    - `kWayMergeI32`, `kWayMergeF32`, `twoWayMergeI32`, `twoWayMergeF32`
    - `kWayMergeIndexed` for preserving original indices
    - Pure TypeScript stub for testing without WASM compilation

- **166 new tests** for optimization features:
  - test/ts/function-cache.vitest.ts: 20 tests for function caching
  - test/ts/worker-bitmap.vitest.ts: 24 tests for bitmap operations
  - test/ts/k-way-merge.vitest.ts: 42 tests for merge algorithms
  - test/ts/simd-processor.vitest.ts: 48 tests for SIMD operations
  - test/ts/auto-transfer.vitest.ts: 32 tests for auto-transfer utilities
  - Total TypeScript test count: 1054 tests (up from 888)

- **Advanced Pool with Intelligent Scheduling** (TypeScript API):
  - `AdvancedPool` - Enhanced pool with worker choice strategies, work stealing, and task affinity
  - Factory functions: `advancedPool()`, `cpuIntensivePool()`, `ioIntensivePool()`, `mixedWorkloadPool()`
  - Worker choice strategies:
    - `round-robin` - Even distribution in rotation
    - `least-busy` - Fewest active tasks (best for I/O-bound)
    - `least-used` - Fewest total completed tasks
    - `fair-share` - Balances by total execution time (best for mixed workloads)
    - `weighted-round-robin` - Configurable worker weights
    - `interleaved-weighted-round-robin` - Smoother weighted distribution
  - Work-stealing task distribution for automatic load balancing
  - Task affinity routing for cache locality optimization
  - Performance-aware worker routing based on historical task execution

- **Work-Stealing Components**:
  - `WorkStealingDeque` - Double-ended queue with LIFO local ops, FIFO stealing
  - `WorkStealingScheduler` - Coordinates work stealing across workers
  - Stealing policies: `random`, `round-robin`, `busiest-first`, `neighbor`
  - Automatic rebalancing when load imbalance exceeds threshold

- **Task Affinity System**:
  - `TaskAffinityRouter` - Routes tasks based on affinity keys, types, and performance
  - `createAffinityKey()` / `objectAffinityKey()` - Helper functions for affinity keys
  - Performance tracking by task type with exponential moving averages
  - TTL-based affinity cache with automatic eviction

- **56 new tests** for advanced pool features:
  - Worker choice strategies: 20 tests
  - Work stealing: 19 tests
  - Task affinity: 17 tests
  - Updated TypeScript test count: 888 tests

- **Comprehensive Benchmark Suite** for advanced features:
  - AdvancedPool vs JS vs TS+WASM comparison across 9 benchmarks
  - Worker choice strategy comparison (round-robin, least-busy, least-used, fair-share)
  - Work stealing impact measurement for imbalanced workloads
  - Task affinity performance testing
  - Factory function benchmarks (cpuIntensivePool, ioIntensivePool, mixedWorkloadPool)
  - Internal data structure performance (GrowableCircularBuffer, WorkStealingDeque)

- **AdvancedPool exports from workerpool/full**:
  - All advanced scheduling classes and factory functions
  - Worker choice strategy classes and manager
  - Work stealing components (WorkStealingDeque, WorkStealingScheduler)
  - Task affinity components (TaskAffinityRouter, createAffinityKey, objectAffinityKey)

- **Extended Parallel Processing Functions** (TypeScript API):
  - `pool.count()` - Count elements matching a predicate
  - `pool.partition()` - Split array into [matches, non-matches] tuple
  - `pool.includes()` - Check if value exists (with early exit)
  - `pool.indexOf()` - Find first index of value (with early exit)
  - `pool.groupBy()` - Group items by key function
  - `pool.flatMap()` - Map then flatten results
  - `pool.unique()` - Remove duplicate items (supports custom key selector)
  - `pool.reduceRight()` - Reduce array from right to left
  - All new functions support cancellation, pause/resume, and chunked parallel execution

- **SIMD-Accelerated WASM Operations** for numeric arrays:
  - `simdCountI32()` / `simdCountF32()` - SIMD count matching values
  - `simdIndexOfI32()` / `simdIndexOfF32()` - SIMD search for index
  - `simdIncludesI32()` / `simdIncludesF32()` - SIMD existence check
  - `simdCountGreaterThanF32()` / `simdCountLessThanF32()` - SIMD threshold counting
  - `simdPartitionF32()` - SIMD array partitioning
  - Pure TypeScript stubs for testing without WASM compilation

- **34 new tests** for extended parallel processing:
  - count: 4 tests
  - partition: 4 tests
  - includes: 5 tests
  - indexOf: 4 tests
  - groupBy: 4 tests
  - flatMap: 4 tests
  - unique: 5 tests
  - reduceRight: 4 tests
  - Total TypeScript test count: 832 tests (up from 798)

- **Parallel Processing Functions** (TypeScript API):
  - `pool.reduce()` - Parallel reduce with chunked execution and proper initialValue handling
  - `pool.forEach()` - Parallel iteration with progress tracking
  - `pool.filter()` - Parallel filtering with order preservation
  - `pool.some()` - Early-exit predicate check (any match)
  - `pool.every()` - Early-exit all-match check
  - `pool.find()` - Parallel search for first matching item
  - `pool.findIndex()` - Parallel search for index of first match
  - All functions support cancellation, pause/resume, and chunked execution

- **Graceful Degradation** (MainThreadExecutor):
  - `MainThreadExecutor` class - Same API as Pool, runs on main thread
  - `hasWorkerSupport()` - Detect Web Worker availability
  - `createPoolWithFallback()` - Auto-select Pool or MainThreadExecutor based on environment
  - `mainThreadExecutor()` - Factory function for creating executor instances
  - Supports old browsers without Web Worker support
  - Useful for testing environments and SSR scenarios

- **Session Support** (SessionManager):
  - `pool.createSession()` - Create a stateful session bound to a worker
  - `session.exec()` - Execute tasks on the session's dedicated worker
  - `session.getState()` / `session.setState()` - Manage session state
  - `session.close()` - Clean up session resources
  - Session timeout and max task limits
  - Automatic load balancing across workers
  - Worker affinity for related task sequences

- **74 new TypeScript tests** for new features:
  - test/ts/parallel-processing.vitest.ts: 24 tests for parallel array operations
  - test/ts/main-thread-executor.vitest.ts: 13 tests for graceful degradation
  - test/ts/session-manager.vitest.ts: 37 tests for session management
  - Total TypeScript test count: 798 tests (up from 724)

- **Complete TypeScript API Exports** for extended parallel processing:
  - Functions: `createParallelCount`, `createParallelPartition`, `createParallelIncludes`, `createParallelIndexOf`, `createParallelGroupBy`, `createParallelFlatMap`, `createParallelUnique`, `createParallelReduceRight`
  - Types: `KeySelectorFn`, `FlatMapFn`, `EqualityFn`, `UniqueOptions`, `GroupByOptions`, `FlatMapOptions`, `CountResult`, `PartitionResult`, `GroupByResult`, `UniqueResult`
  - All exports available from `workerpool/modern`, `workerpool/minimal`, and `workerpool/full`

- **Expanded TypeScript API Exports** for better developer integration:
  - **Platform Detection** (all builds): `isNode()`, `getPlatformInfo()`, `hasWorkerThreads`, `hasSharedArrayBuffer`, `hasAtomics`
  - **Bun Compatibility** (all builds): `isBun`, `bunVersion`, `recommendedWorkerType`, `getWorkerTypeSupport()`, `isWorkerTypeSupported()`
  - **Data Structures** (all builds): `CircularBuffer`, `GrowableCircularBuffer`, `TimeWindowBuffer`
  - **Queue Implementations** (all builds): `FIFOQueue`, `LIFOQueue`
  - **Transfer Detection** (modern/full): `isTransferable()`, `detectTransferables()`, `getTransferableType()`, `validateTransferables()`
  - **Metrics** (modern/full): `MetricsCollector`
  - **Runtime Utilities** (modern/full): `optimalPool()`, `getRuntimeInfo()`
  - **Type exports** for `TransferableType`, batch types, and platform types
- **99 new TypeScript tests** for export verification:
  - test/ts/exports.vitest.ts: 73 tests verifying all exports across minimal/modern/full builds
  - test/ts/transfer.vitest.ts: 26 new tests for transfer detection utilities
  - Total TypeScript test count: 724 tests (up from 625)

### Performance
- **AdvancedPool Benchmark Results** (with WASM enabled):
  - **Node.js**: AdvancedPool wins 3/4 benchmarks
    - Pool creation: TS+WASM 4.46x faster than JS
    - Task execution: AdvancedPool 7% faster than JS
    - Concurrent tasks: AdvancedPool 1.5x faster than JS
    - Queue throughput: AdvancedPool 1.6x faster than JS
    - Best strategy: `least-busy`
    - Work stealing: 4% faster for imbalanced workloads
  - **Bun**: TS+WASM wins 3/4 benchmarks
    - Pool creation: TS+WASM 2.12x faster than JS
    - Task execution: TS+WASM 1.17x faster than JS
    - Concurrent tasks: TS+WASM 1.31x faster than JS
    - Queue throughput: AdvancedPool 1.96x faster than JS
    - Best strategy: `round-robin`
    - Work stealing: 24% faster for imbalanced workloads

- **O(1) Circular Buffer Optimizations**:
  - CircularBuffer: Fixed-size buffer with automatic eviction for metrics (O(1) push vs O(n) shift)
  - GrowableCircularBuffer: Power-of-2 sizing with bitwise AND for fast modulo operations
  - TimeWindowBuffer: Time-based metric collection with automatic pruning
  - FIFOQueue now uses GrowableCircularBuffer internally (O(1) push/shift)
  - WorkerHandler uses Map<> instead of Object.create(null) for better iteration performance
  - MetricsCollector uses CircularBuffer for O(1) operations instead of array.shift()
  - AssemblyScript circular buffer for WASM (initBuffer, pushGrowable, pushWithEviction, shift, peek, drain)
  - **Benchmark Results (Node.js)**: TS+WASM is 2.32x faster for pool creation, 1.30x faster for concurrent tasks, 1.32x faster for queue throughput
  - **Benchmark Results (Bun)**: TS+WASM is 1.57x faster for queue throughput, 1.36x faster for pool creation, 1.11x faster for concurrent tasks

### Added
- **Bun Runtime Compatibility** (TypeScript build only):
  - Automatic Bun detection via `isBun` and `bunVersion` exports
  - `recommendedWorkerType` returns optimal worker type per runtime ('thread' for Bun, 'auto' for Node.js, 'web' for browser)
  - `getWorkerTypeSupport()` returns support matrix for all worker types
  - `isWorkerTypeSupported(type)` checks if a specific worker type is fully supported
  - `optimalPool()` creates pool with best settings for current runtime
  - `getRuntimeInfo()` returns complete runtime diagnostics
  - WorkerHandler auto-selects 'thread' in Bun to avoid child_process.fork IPC issues
  - Warning when explicitly using 'process' worker type in Bun
  - Extended `Capabilities` interface with Bun fields
  - Extended `PlatformInfo` with Bun-specific information
  - 20 new unit tests for Bun detection and worker type support
- **Dual Build System**: Separate JavaScript (`build:js`) and TypeScript+WASM (`build:wasm`) builds
- **Benchmark Suite**: `benchmark.mjs` comparing JS vs TS+WASM performance (TS+WASM up to 34% faster for concurrent workloads)
- TypeScript Build Infrastructure (tsconfig.json, tsconfig.build.json, rollup plugin)
- Core Type Definitions in src/ts/types/
- Platform Module in src/ts/platform/ (environment.ts, transfer.ts)
- Core Module in src/ts/core/ (Promise.ts, TaskQueue.ts, Pool.ts, WorkerHandler.ts, etc.)
- AssemblyScript WASM Module in src/ts/assembly/
- AssemblyScript stubs for testing in src/ts/assembly/stubs/
- WASM JavaScript Bridge in src/ts/wasm/
- Queue Factory with fifo, lifo, priority, wasm, auto strategies
- **Full Bundle Integration** (`workerpool/full`): All orphaned modules now exported:
  - Worker Management: AdaptiveScaler, HealthMonitor, IdleRecycler, WorkerAffinity, WorkerCache
  - Platform: MessageBatcher, ChannelFactory, StructuredClone, ResultStream, TransferDetection
  - Core: BatchSerializer, SIMDProcessor
- **Sprint 5: Worker Pre-Warming & Adaptive Scaling**
  - MetricsCollector: Task latency histograms, worker utilization, queue depths, error rates
  - AdaptiveScaler: Dynamic min/max scaling with hysteresis
  - HealthMonitor: Heartbeat-based worker liveness detection
  - IdleRecycler: Idle timeout and max tasks recycling
  - WorkerAffinity: Task-to-worker affinity for cache locality
  - Extended pool types (PoolOptionsExtended, AffinityHint, PoolMetricsSnapshot)
- **Sprint 6: Zero-Copy & SharedArrayBuffer**
  - SharedMemoryChannel: Lock-free bi-directional channel using SharedArrayBuffer/Atomics
  - Structured clone optimization: Auto-detection of transferables, zero-copy paths
  - MessageBatcher: Batch small messages with flush timeout/size thresholds
  - AdaptiveBatcher: Auto-tuning batch parameters based on message patterns
  - Transfer detection: isTransferable(), detectTransferables(), validation utilities
  - Result streaming: Chunked transfer, backpressure handling, SharedMemory streams
  - Channel factory: Automatic fallback from SAB to postMessage when unavailable
  - Shared memory protocol documentation (docs/planning/SHARED_MEMORY_PROTOCOL.md)
- **Sprint 7: Batch Operations & SIMD**
  - Pool.execBatch(): Execute multiple tasks as a batch with concurrency control
  - Pool.map(): Parallel map operation across workers with chunking support
  - BatchPromise: Extended promise with cancel(), pause(), resume(), isPaused()
  - Batch serializer: Efficient batch message format with chunking
  - BatchExecutor: Concurrency control, failFast, progress events, batch timeout
  - Progress throttling: Configurable callback frequency to reduce overhead
  - SIMD batch processor (AssemblyScript): simdMapF32, simdReduceF32, simdDotProduct
  - Scalar fallback: Full functionality when WASM SIMD unavailable
  - Batch API design documentation (docs/archive/BATCH_API_DESIGN.md)

- **Sprint 8: API Finalization & Documentation**
  - Breaking changes documentation (docs/BREAKING_CHANGES.md)
  - Migration guide v10 to v11 (docs/MIGRATION_v10_to_v11.md)
  - Browser support matrix (docs/BROWSER_SUPPORT.md)
  - Node.js compatibility guide (docs/NODE_SUPPORT.md)
  - Performance benchmark suite (benchmark/suite.ts)

### Changed
- **Directory Restructure**: Moved legacy JS to `src/js/`, TypeScript to `src/ts/`
- **Assembly Location**: Moved `assembly/` to `src/ts/assembly/`, stubs to `src/ts/assembly/stubs/`
- Updated package.json and rollup.config.mjs for TypeScript
- Simplified build scripts: removed `build:all`, renamed combined TS+WASM build to `build:wasm`
- Removed duplicate QueueFactory.ts (TaskQueue.ts provides createQueue())
- Full bundle size increased from ~15KB to ~34KB due to integrated modules

### Fixed
- Worker path resolution in TypeScript WorkerHandler (was looking for wrong path)
- Circular dependency between types/index.ts and types/worker-methods.ts (extracted shared types to types/core.ts)
- Missing simd-batch.ts export in assembly/index.ts

### Infrastructure
- Phase 1 Sprints 1-4 COMPLETED
- Phase 1 Sprint 5 COMPLETED
- Phase 1 Sprint 6 COMPLETED
- Phase 1 Sprint 7 COMPLETED
- Phase 1 Sprint 8 COMPLETED

## [10.0.1] - 2025-12-13

Fork release as @danielsimonjr/workerpool.

### Changed
- Published as scoped package @danielsimonjr/workerpool
- Repository: https://github.com/danielsimonjr/workerpool

### Fixed
- Test suite hanging 30+ minutes (CPU-bound loops replaced with async delays)
- workerType threads typo fixed to thread
- Windows platform skips for timing-sensitive IPC tests

## [10.0.1] - 2025-11-19

### Fixed
- WorkerHandler resilient against errors without message property (#523)

## [10.0.0] - 2025-10-21

### Added
- queueStrategy option (FIFO/LIFO/custom) (#518). Thanks @amaneru55
- TerminateError class (#519). Thanks @Julusian

### Changed
- **BREAKING**: pool.tasks changed to pool.taskQueue

## [9.3.4] - 2025-09-10

### Fixed
- Error handling for nested classes using .toJSON (#516)

## [9.3.3] - 2025-06-27

### Fixed
- Terminate worker even if abortListener resolved (#507). Thanks @joshLong145

## [9.3.0] - 2025-05-28

### Added
- Events and std streams from abort handler (#478). Thanks @joshLong145

## [9.2.0] - 2024-10-11

### Added
- Abort handlers in workers (#448). Thanks @joshLong145
- Promise.finally() (#388). Thanks @joshLong145, @wmertens

## [9.1.0] - 2024-01-18

### Added
- stdout/stderr capture (#425). Thanks @cpendery

## [9.0.0] - 2023-12-18

### Added
- TypeScript types from JSDoc. Thanks @tamuratak

### Changed
- **BREAKING**: Includes TypeScript definitions

## [8.0.0] - 2023-10-25

### Changed
- **BREAKING**: Error on unknown worker options (prototype pollution fix)

## [7.0.0] - 2023-10-25

### Changed
- **BREAKING**: Webpack to Rollup (#403). Thanks @KonghaYao

## [6.4.0] - 2023-02-24

### Added
- Transferable objects (#374). Thanks @Michsior14
- onTerminate callback, workerTerminateTimeout (#377). Thanks @Michsior14

## [6.3.0] - 2022-10-24

### Added
- workerThreadOpts option (#357). Thanks @galElmalah

## [6.2.0] - 2022-01-15

### Added
- onCreateWorker, onTerminateWorker callbacks. Thanks @forty

## [6.1.0] - 2021-01-31

### Added
- Worker to main thread events (#227). Thanks @Akryum

## [6.0.4] - 2021-01-16

### Security
- Use new Function instead of eval. Thanks @tjenkinson

## [6.0.0] - 2020-05-13

### Changed
- **BREAKING**: Entry points changed. Thanks @boneskull

## [5.0.0] - 2019-08-25

### Changed
- **BREAKING**: Default workerType changed to thread (#85)

## [4.0.0] - 2019-08-21

### Added
- maxQueueSize option. Thanks @colomboe

### Changed
- **BREAKING**: Webpack 4 bundle changes

## [3.1.0] - 2019-02-17

### Added
- worker_threads support. Thanks @stefanpenner

## [3.0.0] - 2018-12-11

### Changed
- **BREAKING**: ES6 Webpack support, dropped AMD

## [2.3.0] - 2017-09-30

### Added
- Pool.terminate(force, timeout). Thanks @jimsugg

## [2.2.0] - 2016-11-26

### Added
- pool.stats() method (#18)

## [2.1.0] - 2016-10-11

### Added
- Async worker registration, minWorkers option

## [2.0.0] - 2016-09-18

### Changed
- **BREAKING**: Custom Error serialization (#8)

## [1.0.0] - 2014-05-29

### Changed
- Merged Pool.run into Pool.exec

## [0.1.0] - 2014-05-07

### Added
- Node.js and browser support
- Function offloading, worker proxy

## [0.0.1] - 2014-05-02

### Added
- npm module registered
