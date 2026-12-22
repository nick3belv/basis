# Testing Basis

Run `npm ci` with Node.js 24, then `npm test`, `npm run build` and `npm run format:check`. The [verification workflow](../.github/workflows/ci.yml) repeats those checks on GitHub.

## Automated coverage

| Suite                                         | Checks                                                                                                                                                   |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [2D math](../src/math/linear2d.test.ts)       | Column-vector conventions, composition, orientation, determinant and interpolation                                                                       |
| [Maps and input](../src/math/maps.test.ts)    | Rectangular maps, scalar parsing, grid clipping, pointer coordinates and a sweep of 625 integer matrices against signed polygon area                     |
| [3D and vectors](../src/math/spatial.test.ts) | All 512 binary 3 × 3 matrices against the scalar triple product, cube corners, dependent rows, small volumes, vector identities and undefined operations |
| [Eigenvalues](../src/math/eigen.test.ts)      | Real and complex eigenpair residuals, trace and determinant identities, repeated roots, tiny roots and fractional inputs                                 |
| [Systems](../src/math/systems.test.ts)        | Fractions, invalid equations, augmented pivot columns, free variables, exact null-space directions and rank checks over 729 small systems                |
| [Controls](../src/App.test.tsx)               | Editors, presets, playback, camera controls, synchronized equations, keyboard interaction, labelled errors and workspace state                           |

The Systems suite checks **every step** of each preset. Reapplying the recorded operation must produce the next matrix, and reducing any intermediate matrix must recover the same RREF. A particular solution must satisfy every row. Each direction vector must solve the corresponding homogeneous system. Sampled endpoints and corners on the diagram are checked against the row equations.

## Browser checks

The DOM tests simulate geometry, animation timing and pointer capture. Check changes in a browser as well.

1. At phone, tablet and desktop widths, check the header, inputs, diagram, controls and long equations. Large fractions may scroll within the math region. The page should fit the viewport.
2. Drag a matrix column at 100% progress. Select Reflect and scrub to 50%. Expect zero area or volume. Resume and verify reversed orientation.
3. Try the 2D cross product and orbit the 3D result. Set a vector to zero and check the angle and projection messages.
4. In Systems, paste `x + y = 3` and `2x − y = 3` on separate lines. Check the solution (2, 1) in both directions through elimination. Edit a matrix cell and confirm the corresponding equation updates.
5. Try the 3D examples and distinguish an intersection point, a line, a plane and the empty set. Check both `0 = 0` and `0 = 1`.
6. Use Tab and Enter to navigate. Check arrow-key camera rotation, zoom, camera reset and visible focus. Confirm an invalid draft is announced and clears the result until corrected.

The initial release was checked in a desktop browser with simulated mobile viewport sizes. Physical touch devices and a full screen-reader audit remain separate checks.
