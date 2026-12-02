import React, { Component, Suspense, lazy } from 'react';
import { useAnimationLevel } from '../services/animationSettings';

const LiquidGlassInner = lazy(() => import('./LiquidGlassInner'));

let glisseCompatibleCache = null;

export function supportsLiquidGlass() {
  if (glisseCompatibleCache !== null) return glisseCompatibleCache;
  if (typeof window === 'undefined' || typeof CSS === 'undefined') {
    glisseCompatibleCache = false;
    return false;
  }
  const hasBackdrop =
    CSS.supports('backdrop-filter', 'blur(2px)') ||
    CSS.supports('-webkit-backdrop-filter', 'blur(2px)');
  glisseCompatibleCache = Boolean(hasBackdrop && typeof SVGFEColorMatrixElement !== 'undefined');
  return glisseCompatibleCache;
}

class GlassErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default function LiquidGlassSurface({
  interactive = false,
  tint,
  className = '',
  style,
  fallbackClassName,
  fallbackStyle,
  dir,
  children,
}) {
  const [animLevel] = useAnimationLevel();
  const canUseGlass = animLevel === 2 && supportsLiquidGlass();

  const fallbackNode = (
    <div
      dir={dir}
      className={fallbackClassName || className}
      style={fallbackStyle || style}
    >
      {children}
    </div>
  );

  if (!canUseGlass) {
    return fallbackNode;
  }

  return (
    <GlassErrorBoundary fallback={fallbackNode}>
      <Suspense fallback={fallbackNode}>
        <div dir={dir}>
          <LiquidGlassInner
            interactive={interactive}
            tint={tint}
            className={className}
            style={style}
          >
            {children}
          </LiquidGlassInner>
        </div>
      </Suspense>
    </GlassErrorBoundary>
  );
}
