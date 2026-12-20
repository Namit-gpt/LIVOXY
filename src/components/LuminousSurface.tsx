import React, {useRef} from 'react';

interface LuminousSurfaceProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'section' | 'div' | 'article';
  padded?: boolean;
  tilt?: boolean;
  children: React.ReactNode;
}

/**
 * Tactile glass container with GPU-driven pointer spotlight sheen and optional
 * restrained 3D micro-tilt depth. Mutates CSS custom properties directly on the DOM node
 * so pointer tracking runs at 60/120fps with zero React re-renders.
 */
export const LuminousSurface: React.FC<LuminousSurfaceProps> = ({
  as = 'section',
  padded = true,
  tilt = false,
  className = '',
  children,
  onPointerMove,
  onPointerLeave,
  ...rest
}) => {
  const ref = useRef<HTMLElement | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      el.style.setProperty('--spot-x', `${relX.toFixed(1)}px`);
      el.style.setProperty('--spot-y', `${relY.toFixed(1)}px`);

      if (
        tilt &&
        e.pointerType === 'mouse' &&
        document.documentElement.getAttribute('data-minimal') !== 'true'
      ) {
        const nx = (relX / Math.max(1, rect.width) - 0.5) * 2;
        const ny = (relY / Math.max(1, rect.height) - 0.5) * 2;
        el.style.transform = `perspective(1100px) rotateX(${(-ny * 1.4).toFixed(2)}deg) rotateY(${(
          nx * 1.4
        ).toFixed(2)}deg) translateZ(0)`;
      }
    }
    onPointerMove?.(e);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLElement>) => {
    if (tilt && ref.current) {
      ref.current.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0)';
    }
    onPointerLeave?.(e);
  };

  const classes = `livoxy-surface livoxy-luminous rounded-[var(--radius-card)] ${
    tilt ? 'transition-transform duration-200 ease-out will-change-transform' : ''
  } ${padded ? 'livoxy-card-pad' : ''} ${className}`;

  if (as === 'div') {
    return (
      <div
        ref={ref as React.RefObject<HTMLDivElement>}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={classes}
        {...(rest as React.HTMLAttributes<HTMLDivElement>)}
      >
        {children}
      </div>
    );
  }

  if (as === 'article') {
    return (
      <article
        ref={ref as React.RefObject<HTMLElement>}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={classes}
        {...rest}
      >
        {children}
      </article>
    );
  }

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={classes}
      {...rest}
    >
      {children}
    </section>
  );
};
