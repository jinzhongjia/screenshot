# MVP verification

## Upstream baseline

Started from `origin/main` at `e631ae2`. The library bundle, declaration generation, Windows demo executable build, local demo health check, and Docker image build succeeded before implementation. Type checking found five errors in the examples and device tests. Windows lint reported 4,803 line-ending errors with the existing Git checkout configuration. The initial browser suite logged 51 passes and 18 failures before the run was interrupted. Browser cleanup timeouts left later cases waiting. The pool now releases queued acquisitions outside its lock, tracks a lease per capture, and bounds Chromium shutdown.

The audit covered package metadata and CI, the base and enhanced screenshot engines, browser pooling, device presets, library exports, worker, demo/server, tests, examples, and Docker. The app reuses Puppeteer and the existing capture hooks. The Worker remains a separate storage-free entry point.

## Acceptance evidence

- `bun test test/mvp.test.ts` covers URL and IP policy, request interception of private redirects and subresources, decoded logo validation and upload size, every aspect ratio, all three encoders, compositing pixels, SQLite restart, and file cleanup.
- `bun run test:mvp:browser` drives Chromium through one transparent logo upload, automatic detection on a real public GitHub repository, the default watermark, crop and overlay edits, byte-for-byte PNG preview/download parity, settings, a narrow mobile viewport, process restart, history, and reuse of the saved logo in GitHub dark mode. The test compares actual screenshot pixel statistics across themes. It also checks the missing-README prompt and the explicit overview action on a second public repository.
- On Windows Docker Desktop 4.29, `$env:CAPTURE_TEST_REQUIRE_SANDBOX='1'; bun run test:mvp:docker` passed on `89423a4`. The suite built the image, captured a real GitHub README in light mode, exported PNG, JPEG, and WebP, then recreated the container and captured the dark theme using the same saved logo. It verified both history entries and removed the temporary project and volume. The Compose service binds host loopback and runs the app as UID 1000.
- The [post-merge CI run](https://github.com/pnnnhan99/lonoup-capture/actions/runs/47751012243) passed all three jobs on `89423a4`. Windows Chromium passed real browser acceptance. The Ubuntu test job reported 92 passed, one pre-existing skip, and zero failures. Lint, type checking, and both builds passed. The Docker CI runner denied Chromium's sandbox namespace, so that job verified the expected error response, exports from a synthetic image, and persistence after container recreation.
- The built app served its health endpoint, stylesheet, and script on Windows when started from its output directory. The Cloudflare Worker dry-run bundled the independent worker entry point.

## Local security and limits

The app validates Host and browser Origin metadata on its API. Chromium uses a clean context for each job and remote JavaScript is disabled. It cannot use the ordinary network path for capture requests. The request handler validates every destination, holds DNS results for the capture, opens connections only to verified public addresses, and preserves the original TLS hostname. It validates redirects and subresources and caps request count, response bytes, image dimensions, concurrency, storage, and capture duration. Brand uploads are decoded and rewritten to bounded PNG images. Assets use generated IDs outside the served files and startup collects unreferenced assets.

Localhost is the supported deployment boundary. Public deployment still needs authentication, independently enforced browser/network isolation, and review. The general webpage mode can omit content that depends on scripts, embedded frames, or blocked resources. Very long READMEs can exceed the capture budget.

The forked upstream revision declares MIT in package metadata. The full upstream copyright/permission notice could not be verified and is required before redistribution.
