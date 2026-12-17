/**
 * iOS 26 那种「按住时玻璃被压下去、高光落在手指位置并跟着手指走」的手感。
 *
 * Glisse 的按钮自带这套（弹簧 + 橡皮拉伸 + 跟随指针的高光）。这个小工具
 * 把同样的手感补给自绘控件：预设、重音格、节奏型行、步进器、收藏星标，
 * 以及我们接管了按压的开关、分段控件与工具按钮。用事件委托实现，控件只
 * 需要一个 `data-press` 属性。
 */
export function installLiquidPress(): () => void {
  const pressed = new Map<HTMLElement, () => void>();

  const setPoint = (el: HTMLElement, clientX: number, clientY: number) => {
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = (((clientX - box.left) / box.width) * 100).toFixed(1);
    const y = (((clientY - box.top) / box.height) * 100).toFixed(1);
    // Our own highlight follows the finger; Glisse's does too, through these.
    el.style.setProperty('--press-x', `${x}%`);
    el.style.setProperty('--press-y', `${y}%`);
    el.style.setProperty('--lg-x', `${x}%`);
    el.style.setProperty('--lg-y', `${y}%`);
  };

  const onDown = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    const el = target?.closest<HTMLElement>('[data-press]');
    if (!el || el.matches(':disabled, [aria-disabled="true"]')) return;

    const release = () => {
      pressed.delete(el);
      delete el.dataset.pressed;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
    const onMove = (move: PointerEvent) => {
      if (pressed.has(el)) setPoint(el, move.clientX, move.clientY);
    };

    setPoint(el, event.clientX, event.clientY);
    el.dataset.pressed = '';
    pressed.set(el, release);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  };

  document.addEventListener('pointerdown', onDown, { passive: true });
  return () => document.removeEventListener('pointerdown', onDown);
}