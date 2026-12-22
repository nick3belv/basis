# Basis

[![Verify](https://github.com/nick3belv/basis/actions/workflows/ci.yml/badge.svg)](https://github.com/nick3belv/basis/actions/workflows/ci.yml)
[![License MIT](https://img.shields.io/badge/license-MIT-245948)](LICENSE)

**Explore linear algebra in 2D and 3D using the notation you see in class.** Paste a matrix, enter a pair of vectors, or type a system of equations. Basis connects the numbers on the page to the geometry they describe.

[Open the live app](https://nickolasbelvedere.com/basis) · [Architecture and mathematics](docs/architecture.md) · [Testing](docs/verification.md) · [Contributing](CONTRIBUTING.md)

![Three planes intersect at a gold point as Basis applies a row operation to a system of equations.](docs/systems.jpg)

## Try it in a minute

Choose **Systems → 2D** and paste these two lines into either equation field.

```text
x + y = 3
2x − y = 3
```

The lines intersect at (2, 1). Press **Next** to subtract twice the first equation from the second. The new equation is −3y = −3. One line moves, but the gold point stays fixed. Step back, jump to row echelon form (REF), or finish at reduced row echelon form (RREF).

Now replace the second equation with `2x + 2y = 6`. The lines coincide, so every point on the line is a solution. Change the 6 to a 7 and the lines become parallel with no solution.

## Workspaces

| Workspace    | What to explore                                                                                                                                                                                |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Matrices** | Drag basis vectors or orbit a transformed cube. Open **Subspaces** to compare rank and nullity. Choose **Reflect → Eigenvalues** to see which vectors stay fixed and which reverse direction.  |
| **Vectors**  | Enter tuples or paste column vectors. Explore addition, subtraction, scaling, dot and cross products, angles, magnitudes and orthogonal projections.                                           |
| **Systems**  | Enter one to three equations in two or three variables, or edit the augmented matrix. Follow reversible row operations, identify pivots and free variables, and see the complete solution set. |

| [Transforming a plane](docs/preview.jpg)                                       | [Transforming a cube](docs/spatial.jpg)                                              |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| ![Two draggable basis vectors and a transformed unit square](docs/preview.jpg) | ![A reference unit cube and its translucent image](docs/spatial.jpg)                 |
| [Cross product](docs/vectors.jpg)                                              | [Gaussian elimination](docs/systems.jpg)                                             |
| ![Two input vectors and the normal to their parallelogram](docs/vectors.jpg)   | ![A three-dimensional linear system and the current row operation](docs/systems.jpg) |

## Run locally

Use Node.js 24 and npm. No API keys, database or account are required.

```sh
git clone https://github.com/nick3belv/basis.git
cd basis
npm ci
npm run dev
```

Open the local address printed by Vite, usually [127.0.0.1:5173](http://127.0.0.1:5173/).

| Command                | Purpose                                              |
| ---------------------- | ---------------------------------------------------- |
| `npm test`             | Run the Vitest math, geometry and interaction suites |
| `npm run test:watch`   | Rerun tests as files change                          |
| `npm run typecheck`    | Check strict TypeScript types                        |
| `npm run build`        | Type-check and create a production build in `dist/`  |
| `npm run preview`      | Serve the production build locally                   |
| `npm run format:check` | Check formatting with Prettier                       |

[GitHub Actions](.github/workflows/ci.yml) runs a clean install, tests, production build and formatting check on pushes and pull requests.

## How it works

- **Input.** Enter fractions such as `1/3` or `½`, decimals, roots such as `√2`, or `π`. Paste augmented rows such as `1 2 | 3`. The parser accepts a limited mathematical vocabulary and never evaluates JavaScript.
- **Mathematics.** Pure TypeScript modules under [src/math](src/math) implement the computations. Systems uses reduced integer fractions for rational input. Irrational constants are approximated. Target matrices reuse this rational arithmetic for rank, bases and the subspace explorer. Rendering and vector operations use floating-point arithmetic.
- **Rendering.** React synchronizes the controls, KaTeX expressions and SVG diagrams. Three.js supplies the orthographic camera, projection and orbit controls. The diagram is a finite view of the underlying geometry.
- **Sharing.** Choose Share to copy a snapshot of both dimensions across all three workspaces, including the elimination step. Anyone with the link can read those inputs. The browser stores them in the URL fragment and recomputes the math when opened. Camera positions stay local.
- **Interaction.** Tab to the 2D matrix handles and move them with arrow keys. Focus a 3D view to orbit with arrows or press Home to reset the camera. Reduced-motion preferences are respected. Inputs persist while switching workspaces during a session.

Read the [architecture guide](docs/architecture.md) for worked examples, numerical limits and the path from equations to graphics.

## Contributing

Bug reports and pull requests are welcome. For a mathematical issue, include the exact input, dimension, expected result and the step where the result diverged. See [CONTRIBUTING.md](CONTRIBUTING.md).

Created by [Nickolas Belvedere](https://github.com/nick3belv). Released under the [MIT license](LICENSE). DM Sans and Manrope are distributed by Fontsource under the SIL Open Font License.
