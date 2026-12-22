# Understanding Basis

## Data flow

Each workspace keeps separate 2D and 3D inputs in [App.tsx](../src/App.tsx). The state that drives a frame is small enough to inspect with React DevTools. Values flow from a validated object through pure functions to the diagram, controls and KaTeX output.

```mermaid
flowchart LR
  Input[Textbook notation] --> Object[Validated input]
  Object --> Maps[Matrix frame]
  Object --> Vectors[Vector construction]
  Object --> Systems[Row reduction]
  Maps --> View[Geometry and equations]
  Vectors --> View
  Systems --> View
  Step[Selected operation] --> View
  View --> SVG[SVG diagram]
  Camera[Three.js camera] --> SVG
  View --> Math[KaTeX and MathML]
```

Read [the systems walkthrough](#systems-and-elimination) for a complete example of the boundary between input, algebra and drawing.

## Start with the object a student already knows

A first-year student should be able to copy a matrix from a textbook and immediately see what changes in the plane. The bracketed editor follows the same rows and columns. Type a fraction, paste two rows, or drag a vector. Each interaction edits the same mathematical object.

Try entering this matrix by pasting both lines into a single cell.

```text
1  1/2
0  1
```

The second column moves the top of the square half a unit to the right. Its base and height remain 1, so the area stays 1. Move the purple handle vertically and watch which entry and which area change.

In `features/transformations/model.ts`, `matrixObject` records the kind and entries. `representations` inspects the shape. A 2 × 2 matrix produces four cell descriptors, a target description and a function that generates each frame. The graph uses the frame’s basis images and square. The equation uses its matrix, and the measurements use its determinant. Only the target and time need to be stored. Camera motion stays local to the view.

A 3 × 3 matrix produces a spatial map with the same frame interface. Its eight corners replace the four corners of the square. A vector object contains the inputs, scalar and selected operation. Its view model derives all arrows, auxiliary lines, notation and explanations. Systems derives an intersection diagram, a complete row reduction and parametric solutions from one augmented matrix.

The functions in `math/linear.ts` apply and compose rectangular maps, construct identity maps and interpolate maps of the same shape. This core also supports higher-dimensional projections. For instance, a 3 × 4 map followed by a 2 × 3 map produces a 2 × 4 map. The test suite checks that this gives the same output as applying both in sequence. Explicit 2D formulas stay in `math/linear2d.ts`.

## Start with two vectors

The standard basis of the plane is `e₁ = (1, 0)` and `e₂ = (0, 1)`. Any vector `(x, y)` is a combination of those two directions:

```text
v = x e₁ + y e₂
```

A linear transformation preserves addition and multiplication by a scalar. Consequently:

```text
Av = A(x e₁ + y e₂) = x(Ae₁) + y(Ae₂)
```

Knowing the destinations of just two vectors therefore determines the destination of every point in the plane. This is the central idea behind the interface.

## Why the matrix columns are the draggable vectors

For a matrix `A = [[a, b], [c, d]]`, multiply by each basis vector:

```text
A [1, 0] = [a, c]    first column
A [0, 1] = [b, d]    second column
```

For example, the initial matrix is:

```text
[ 1.5   0.75 ]
[ 0.5   1.5  ]
```

The cyan vector lands at `(1.5, 0.5)`; the purple vector lands at `(0.75, 1.5)`. The point `(2, 1)` lands at:

```text
2(1.5, 0.5) + 1(0.75, 1.5) = (3.75, 2.5)
```

`withColumn` makes this relationship explicit. Dragging the first handle replaces `[a, c]`, leaving `[b, d]` unchanged. It returns a new matrix instead of mutating the original, which makes state changes predictable in React.

## The determinant is signed area

Transform the four unit-square corners:

```text
(0,0) → (0,0)
(1,0) → (a,c)
(1,1) → (a+b,c+d)
(0,1) → (b,d)
```

These form a parallelogram (possibly degenerate). Its signed area is `ad − bc`:

- Positive: the original counterclockwise orientation is preserved.
- Negative: the orientation is reversed.
- Zero: both basis images are on the same line, or both are zero.

Geometric area uses the absolute value. Reflection has determinant −1 but area 1. Scaling by 2 horizontally and 1.5 vertically has determinant 3 and area 3.

The tests independently calculate polygon area with the shoelace formula and compare it with the determinant. This checks a mathematical relationship rather than simply repeating the determinant formula.

## What animation means here

The frame matrix is `I + t(A − I)` for `0 ≤ t ≤ 1`. Explicitly:

```text
[ 1 + t(a−1)       tb     ]
[     tc       1 + t(d−1) ]
```

Every intermediate frame is a linear transformation. Each point travels on a straight segment from its original position to its destination. The animation hook uses smoothstep easing to change how fast `t` advances with wall-clock time; scrubbing selects `t` directly.

This is not interpolation of rotation angles. For reflection across the x-axis, the frame matrix is `diag(1, 1−2t)`. At `t = 0.5`, the y dimension vanishes and the square has area zero; at `t = 1`, the square has unit area again with reversed orientation.

The target determinant and current-frame area are deliberately separate readouts. The state contains only the target and progress; the frame matrix and all mathematical readouts are derived, avoiding stale duplicate state.

## Why these modules exist

| Module                 | Responsibility                                                                       | What it should not do                            |
| ---------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------ |
| `math/linear2d.ts`     | Vector multiplication, composition, determinant, interpolation, area, classification | Import React or use screen pixels                |
| `MatrixEditor`         | Keep temporary input text; commit valid numbers                                      | Reimplement determinants                         |
| `TransformationCanvas` | Convert world coordinates into SVG pixels; render and handle input                   | Own a second independent target matrix           |
| `useTransformation`    | Advance progress using `requestAnimationFrame`; cancel frames on pause/unmount       | Know about coordinates, colors, or presets       |
| `MathText`             | Render trusted application-generated notation with KaTeX and MathML                  | Evaluate arbitrary user-provided LaTeX           |
| `App`                  | Connect state, controls, renderer, and explanations                                  | Hide mathematical formulas inside event handlers |

TypeScript's `readonly` tuples express a two-number vector and a two-row matrix. They prevent accidental mutation at compile time; they are not runtime freezing or validation. The UI validates finite values before they enter state.

## Screen coordinates differ from math coordinates

In mathematics, positive y points upward. In SVG, positive y points downward. The renderer uses:

```text
screenX = originX + worldX × pixelsPerUnit
screenY = originY − worldY × pixelsPerUnit
```

Dragging performs the inverse conversion. `getScreenCTM().inverse()` converts browser pointer coordinates into SVG coordinates first, handling responsive scaling. A `ResizeObserver` keeps SVG units aligned with the actual canvas size. Panning changes the screen origin; zoom changes pixels per unit. Neither changes the matrix.

Pointer capture keeps dragging active if the pointer leaves the vector handle. Keyboard movement offers an alternative to dragging. SVG focus targets remain available to assistive technology, while decorative grid labels are hidden from its reading order.

## Column space and null space

Open **Subspaces** beneath a matrix transformation. This pauses the animation and compares the input and output of the target A. Returning to the transformation restores its paused frame. Share links preserve the two visibility settings and a separate input vector per dimension.

[The subspace module](../src/math/subspaces.ts) reduces [A | 0] with the same solver as Systems. Each pivot selects a column of the original A for the image basis. Row operations preserve the kernel but can change the image. Setting each free variable to one in turn, with the others zero, yields a basis for the kernel. Each column is either a pivot or a free variable, so rank plus nullity equals the number of input coordinates.

For example, the 2D Collapse preset has columns (1, ½) and (2, 1). The second is twice the first, so the output lies on one line. The input (−2, 1) cancels those columns exactly. Its multiples form a different line in the input plane. Rank and nullity are both one.

The model uses reduced fractions for supported rational entries and round-trip decimal values for floating-point coordinates. The determinant follows from the same elimination, reversing row swaps and scalings when the matrix has full rank. A rank-deficient square matrix has determinant zero. The renderer converts coordinates to numbers after reduction and flags separate scaling for extreme magnitudes.

## Eigenvalues and eigenspaces

In Matrices, choose **3D → Reflect → Eigenvalues**. This reflection keeps the whole xy-plane fixed (λ = 1, multiplicity two) and reverses the z-axis (λ = −1, multiplicity one). Select the negative root and scrub halfway. The interpolated image is zero there, even though the target matrix is invertible.

[The solver](../src/math/eigen.ts) scales the rational target by a common denominator. For the resulting integer matrix B, the characteristic polynomial is x² − tx + det(B) in 2D and x³ − tx² + sx − det(B) in 3D. Here t is the trace and s is the sum of the three principal two-by-two minors. An integer discriminant distinguishes real, repeated and conjugate roots before numerical approximation. A cubic with distinct roots is solved by finding an outer real root with fixed-point Newton iteration and recovering the remaining pair using the trace and discriminant. Dividing by the common denominator restores the eigenvalues of A.

For an exact real root, reducing A − λI gives a basis for the kernel, including repeated and defective cases. For other simple roots the solver chooses a large cofactor vector and normalizes one coordinate to one. Complex coefficients use real and imaginary components. The interface labels rounded values with ≈. Entered irrational constants remain numerical approximations.

[The view](../src/features/transformations/EigenExplorer.tsx) draws the selected real eigenspace and interpolates the image as ((1 − t) + tλ)v. With a nonreal root selected, it plots the spectrum in the complex plane. Share links store the root index, basis choice and independent animation progress. Opening a link recomputes the spectrum and validates the selections against the matrix.

## Floating-point precision

JavaScript uses floating-point numbers. A rotation computed with sine and cosine is generally not exactly representable. Calculations retain full precision; only the displayed text is rounded. Small nonzero values use scientific notation instead of silently displaying zero.

A zero computed determinant indicates collapse. If the determinant is nonzero but its magnitude divided by the square of the largest entry magnitude is below 10⁻¹⁰, the interface flags numerical sensitivity and retains the computed sign and rank. This is a heuristic. Rounding and cancellation can affect the result, especially for almost proportional columns. The plane view uses floating-point arithmetic. Entering √2/2 preserves the typed expression in the cell while calculations use a numerical approximation.

The renderer clips infinite grid lines to the camera bounds. For an invertible matrix it maps the viewport corners back to the source plane to find relevant integer grid lines. At high density it draws a subset and displays the stride. At unreliable source indices it suppresses the transformed grid and explains why. Rank one draws one line and rank zero leaves only the origin. Coincident vector handles are offset with leaders so each remains reachable.

## Engineering decisions

- Use local React state because one workspace owns the data. A global state library would add complexity without solving a current problem.
- Use SVG for this small 2D scene. Native elements are inspectable and accessible, and no WebGL context is necessary.
- Keep presets as data, so adding an example does not require changing the renderer.
- Use a single animation loop with cleanup, including under React Strict Mode.
- Respect reduced motion: playback goes directly to the endpoint, while manual scrubbing still works.
- Keep fonts and dependencies local, so the running application makes no third-party font requests.

## Exercises to build your understanding

1. Choose Shear. Predict the destinations of `(1,0)`, `(0,1)`, and `(1,1)` before checking the screen. Explain why the area stays 1.
2. Choose Reflect and scrub to 50%. Explain why a reversible target can have a noninvertible intermediate frame.
3. Make the second column twice the first. Predict the determinant before reading it. Then make both columns zero: what changes about the collapsed image?
4. Compare `multiply(A, B)` and `multiply(B, A)` for a shear and a nonuniform scale. The rightmost transformation acts first.
5. As a future exercise, add a test for a vector of your choice under a known matrix before adding any new interface.

## A worked 3D example

Select 3D, Reflect and set the slider to 50%. Reflection in the xy-plane maps (x, y, z) to (x, y, −z). The animated map has diagonal entries 1, 1 and 1 − 2t. At t = ½ the third column vanishes. The upper face lands on the lower face, leaving two independent directions. The rank is 2 and the volume is 0. At the endpoint the rank returns to 3, and the determinant is −1. The negative sign records reversed orientation.

The three columns a, b and c span the transformed cube. The vector b × c is perpendicular to a base face and its length equals the base area. Taking the dot product with a multiplies that area by the signed height. That gives det A = a · (b × c). In `math/linear3d.ts` we expand this product and check all nine 2 × 2 minors if the determinant vanishes. A nonzero minor proves that at least two directions remain. If all vanish, a nonzero entry distinguishes a line from the origin.

For intermediate animation frames, the spatial module converts each finite number’s round-trip decimal representation to an integer with a common decimal scale. BigInt keeps cancellation consistent for those decimals, including proportional rows. Parsing fractions, roots and π still produces floating-point approximations. This is numerical mathematics and symbolic identities can be lost. A separate sensitivity warning uses the determinant divided by the cube of the largest entry magnitude.

## A worked projection

With u = (3, 1) and v = (1, 3), the dot product is 6 and v · v is 10. Travel 6/10 of the way along v to obtain p = (0.6, 1.8). The residual u − p = (2.4, −0.8) has dot product zero with v, explaining the right-angle marker. Projection onto a zero vector and angles with a zero vector are undefined. The angle calculation uses twice the arctangent of the difference and sum lengths of normalized inputs for stability near parallel directions.

The planar cross product is drawn after adding a zero third component to each input. Its z component is the signed area. All calculations happen in `math/vectors.ts`. The operation model maps the answer to geometry before the camera sees it.

## Camera and rendering

The Three.js orthographic camera projects world coordinates onto SVG. Orthographic projection keeps parallel lines parallel. Oblique views can foreshorten lengths and distort angles. Orbit the scene to distinguish depth from actual collapse. The camera fits a bounding sphere enclosing both the original and transformed corners so the scale stays fixed during playback. Orbit, zoom and reset affect only this view. A future 4D object could supply an explicit 4D-to-3D map before this same camera stage.

## Systems and elimination

Take the two equations `x + y = 3` and `2x − y = 3`. [The input module](../src/features/systems/input.ts) collects variable terms on the left and constants on the right. The two editors share each validated row. Invalid text stays editable and temporarily hides the answer. Any valid edit resets the step index.

```text
Original         R₂ ← R₂ − 2R₁      R₂ ← −R₂/3        R₁ ← R₁ − R₂
[1  1 | 3]       [1  1 |  3]       [1  1 | 3]       [1  0 | 2]
[2 −1 | 3]       [0 −3 | −3]       [0  1 | 1]       [0  1 | 1]
```

The first operation turns the second line into a horizontal line through (2, 1). Adding twice the first equation back recovers the original pair. Every allowed operation has an inverse, so the set of points satisfying all rows stays fixed.

### Computation

[Row reduction](../src/math/systems.ts) scans columns left to right, swapping a nonzero entry into the pivot position when necessary. It scales each pivot to one and eliminates the entries below it. This gives the REF checkpoint. The reverse pass clears above each pivot to reach RREF. The returned snapshots carry an operation, the new rows and known pivot columns. Back and Next select snapshots, avoiding accumulated numerical drift.

| Condition                                 | Interpretation                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| rank(A) < rank([A ∣ b])                   | An augmented pivot gives the impossible equation 0 = 1. The solution set is empty.          |
| Both ranks equal the number of variables  | Each variable has a pivot. The rows meet at one point.                                      |
| Equal ranks below the number of variables | Each nonpivot column provides a free parameter. The solution set has dimension n − rank(A). |

To recover the affine solution set, first set the free variables to zero. Then, for each free column, set its coordinate to one and the other free coordinates to zero. Negating that column’s entries in the pivot rows supplies the remaining coordinates of a null-space vector. For `x + z = 2` and `y − z = 1`, the result is `(2, 1, 0) + s(−1, 1, 1)` for every real s.

### Precision and display

[Reduced fractions](../src/math/rational.ts) store a signed BigInt numerator and a positive BigInt denominator. Decimal digits and rational operations stay exact. There is no tolerance that silently turns a nonzero pivot into zero. Irrational inputs such as π and √2 first become numerical approximations. Classification then applies to those approximations. Symbolic cancellations involving irrational numbers can be lost.

[System geometry](../src/features/systems/geometry.ts) converts rows into normals and offsets and supplies the current lines or plane patches to the shared camera. Exact algebra determines the solution before projection. A zero row imposes no constraint, and a contradictory row has no geometric points. Both get a textual explanation. Infinite lines and planes are shown through a finite viewing window. If a system exceeds the usable plotting range the algebra remains available.

See [verification](verification.md) for the invariants exercised by the tests.
