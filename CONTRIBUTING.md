# Contributing to Basis

Keep changes focused on a clear learning goal. Before adding another visualization, define its mathematical convention and test its core invariants independently of the interface.

## Development

1. Install a supported Node.js version and run `npm ci`.
2. Create a branch for your change.
3. Run `npm run dev` and make your change.
4. Run `npm test`, `npm run build`, and `npm run format:check`.
5. Check the changed interactions in a browser, including keyboard use and a narrow viewport.

## Design and implementation

- Keep pure mathematics in `src/math/`. Add tests for behavior and mathematical relationships, including zero, negative, and degenerate cases.
- Use column vectors and document multiplication order.
- Keep target values separate from animation frames. Derive quantities rather than storing redundant state.
- Pair color with labels; maintain keyboard alternatives for pointer interactions.
- Respect reduced-motion preferences and clean up event listeners and animation frames.
- Prefer a small, complete feature over speculative infrastructure.
- Commit `package-lock.json` when changing dependencies. Do not commit `node_modules`, build output, or credentials.

Explain the learning problem, resulting behavior, and verification in a pull request. If a feature changes the mathematics or animation semantics, update the in-app guide and architecture notes too.
