# Contributing

Please keep project data local and include a reproducible example with any change. Use generated illustrations, avoid private files and keep sample text neutral. Describe browser, viewport, expected result and actual result.

Run the checks from the repository root after installing the locked dependencies.

```sh
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm format:check
corepack pnpm test
corepack pnpm build
corepack pnpm test:browser
```

Browser tests use installed Chrome. Set INKLAYER_BROWSER to msedge for Edge. Set INKLAYER_TEST_FONT to an existing TTF path for optional font import coverage. Screenshots stay under test-results. Check both dark and light UI, long labels, keyboard navigation and export transparency when changing rendering.

Keep public changes small and describe migration needs. By contributing code, you agree to the repository's MIT terms.
