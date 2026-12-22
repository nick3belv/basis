import type { RefObject } from 'react';
import { Icon } from './Icon';
import { MathText } from './Math';

export function Guide({ dialogRef }: { dialogRef: RefObject<HTMLDialogElement | null> }) {
  return (
    <dialog
      ref={dialogRef}
      className="guide-dialog"
      aria-labelledby="guide-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}
    >
      <div className="guide-content">
        <button
          className="dialog-close"
          aria-label="Close guide"
          onClick={() => dialogRef.current?.close()}
        >
          <Icon name="close" />
        </button>
        <h2 id="guide-title">Two vectors define the plane.</h2>
        <p>
          Every vector is a combination of <span className="cyan">e₁ = (1, 0)</span> and{' '}
          <span className="purple">e₂ = (0, 1)</span>. A matrix tells us where those two basis
          vectors go.
        </p>
        <MathText
          block
          tex="A=\begin{bmatrix}a&b\\c&d\end{bmatrix},\quad Ae_1=\textcolor{#75d8ca}{\begin{bmatrix}a\\c\end{bmatrix}},\quad Ae_2=\textcolor{#b7a0ef}{\begin{bmatrix}b\\d\end{bmatrix}}"
        />
        <p>
          The first column is the image of e₁. The second is the image of e₂. Linearity determines
          everything else:
        </p>
        <MathText block tex="A(xe_1+ye_2)=x(Ae_1)+y(Ae_2)" />
        <h3>See the determinant</h3>
        <p>
          The unit square becomes a parallelogram with area <MathText tex="|ad-bc|" />. A negative
          determinant reverses orientation. A zero determinant collapses the plane to a line or a
          point. A small nonzero determinant is still nonzero.
        </p>
        <h3>From area to volume</h3>
        <p>
          In 3D, the columns are the images of the x, y and z unit vectors. The dashed cube has
          volume 1. Its gold image has volume equal to the absolute determinant. Take the cross
          product of the second and third columns, then dot with the first to get signed volume.
        </p>
        <p>
          Rank counts independent directions. Three independent columns give an invertible map. Rank
          2 flattens space to a plane, rank 1 leaves a line, and rank 0 leaves only the origin.
        </p>
        <p>
          Drag to orbit, pinch or scroll to zoom, and use the center button to restore the camera.
          With the view focused, use arrow keys to orbit and Home to reset.
        </p>
        <h3>Find an eigenvector</h3>
        <p>
          Choose Reflect, then Eigenvalues. An eigenvector is a nonzero vector that A scales by a
          number λ. Choose λ = −1 and scrub halfway. The gold arrow passes through zero before
          pointing the other way. For λ = 1, the vector stays fixed.
        </p>
        <MathText block tex="A\mathbf v=\lambda\mathbf v \iff (A-\lambda I)\mathbf v=\mathbf 0" />
        <p>
          All solutions, including zero, form the eigenspace. Its dimension is the geometric
          multiplicity. The algebraic multiplicity counts how many times λ occurs as a root of{' '}
          <MathText tex="\det(\lambda I-A)=0" />. Try Shear to see how these counts can differ.
        </p>
        <p>
          A nonreal eigenvalue has no real eigenvector. Basis plots these eigenvalues on the complex
          plane and gives a complex basis vector. The ≈ sign marks rounded results.
        </p>
        <h3>Compare vectors</h3>
        <p>
          In Vectors, type coordinates like (3, ½, −1) or paste a column. Choose an operation to see
          the construction. Gold marks the result or the projection used in a dot product. A cross
          product always appears in 3D, with a third coordinate of zero added to planar inputs.
        </p>
        <h3>Solve a system</h3>
        <p>
          Choose Systems and enter up to three equations. Type x/2 + y = 3 or paste rows such as 1 2
          | 3. In 2D each equation normally draws a line. In 3D it draws a plane. Gold marks all the
          points that satisfy every equation.
        </p>
        <p>
          Use Next and Back to follow row operations. The editor keeps the original system. The
          table and graph show the current equivalent rows. The highlighted rows participate in the
          operation, and gold outlines mark pivots.
        </p>
        <p>
          REF means row echelon form. Each pivot starts farther right than the one above it, with
          zeros below. In reduced row echelon form (RREF), every pivot is 1 and is the only nonzero
          value in its column.
        </p>
        <p>
          A pivot in the last column means a contradiction. Otherwise the free variables supply
          parameters. A row reading 0 = 0 adds no restriction. Rational entries use exact fractions.
          Constants like π and non-square roots use numerical approximations.
        </p>
        <h3>Understand the path</h3>
        <p>
          Playback starts at the identity and uses <MathText tex="A(t)=(1-t)I+tA" />. Each vector
          follows a straight path. This is entrywise interpolation, not a rigid rotation:
          intermediate frames can shrink or collapse even when the endpoint preserves area.
        </p>
        <p>
          The matrix editor describes your target matrix. The equation, shaded square, and area
          above the plane describe the current frame.
        </p>
        <h3>Use the controls</h3>
        <ul>
          <li>In 2D, drag either vector at 100% progress. Hold Shift to snap to 0.1.</li>
          <li>Focus a vector with Tab. Arrow keys move by 0.1; Shift + arrow moves by 0.5.</li>
          <li>
            Edit any matrix entry from −10 to 10, using decimals, fractions like 1/2, √2/2, π or
            scientific notation. Nonzero magnitudes must be at least 10⁻¹⁰⁰. You can also paste two
            or three rows of numbers into any cell. Escape restores the value from before editing.
          </li>
          <li>Drag empty space to pan. Use + / − to zoom; the center button restores the view.</li>
          <li>
            Animate, pause, resume, or scrub. Reset restores identity, progress, layers, and view.
          </li>
        </ul>
        <p className="guide-note">
          Calculations use floating-point numbers; displayed values are rounded. Near-singular
          matrices are labelled separately. Dense transformed grids are sampled, with the source
          spacing shown on the plane. Reduced-motion playback goes directly to the endpoint. Hiding
          the tab pauses playback.
        </p>
      </div>
    </dialog>
  );
}
