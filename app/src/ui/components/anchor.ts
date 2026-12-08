import { space } from '../../theme/tokens';

/** Bir dikdörtgenin (px) yanına açılan kartın konumu: önce sağ, sonra sol, olmazsa alt. */
export function anchorBeside(
  at: { x: number; y: number; w: number; h: number },
  card: { w: number; h: number },
  view: { width: number; height: number },
  bottomReserve = 120,
): { left: number; top: number } {
  const gap = space.lg;
  const clampY = (y: number) => Math.max(space.lg, Math.min(view.height - card.h - bottomReserve, y));
  const clampX = (x: number) => Math.max(space.lg, Math.min(view.width - card.w - space.lg, x));
  const midY = at.y + at.h / 2 - card.h / 2;
  if (at.x + at.w + gap + card.w <= view.width - space.lg) return { left: at.x + at.w + gap, top: clampY(midY) };
  if (at.x - gap - card.w >= space.lg) return { left: at.x - gap - card.w, top: clampY(midY) };
  return { left: clampX(at.x + at.w / 2 - card.w / 2), top: Math.min(view.height - card.h - bottomReserve, at.y + at.h + space.sm) };
}
