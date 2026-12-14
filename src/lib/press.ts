/**
 * iOS 26 那种「按住时玻璃被压下去、高光落在手指位置」的手感。
 *
 * Glisse 的按钮自带这套（弹簧 + 橡皮拉伸 + 跟随指针的高光）。这个小工具
 * 把同样的手感补给自绘控件：预设、重音格、节奏型行、步进器、收藏星标。
 * 用事件委托实现，控件只需要一个 data-press 属性。
 */
export function installLiquidPress(): () => void {
  const onDown = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    const el = target?.closest<HTMLElement>('[data-press]');
    if (!el || el.matches(':disabled, [aria-disabled="true"]')) return;

    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) return;

    el.style.setProperty('--press-x', `${(((event.clientX - box.left) / box.width) * 100).toFixed(1)}%`);
    el.style.setProperty('--press-y', `${(((event.clientY - box.top) / box.height) * 100).toFixed(1)}%`);
    el.dataset.pressed = '';

    const clear = () => {
      delete el.dataset.pressed;
      window.removeEventListener('pointerup', clear);
      window.removeEventListener('pointercancel', clear);
    };
    window.addEventListener('pointerup', clear);
    window.addEventListener('pointercancel', clear);
  };

  document.addEventListener('pointerdown', onDown, { passive: true });
  return () => document.removeEventListener('pointerdown', onDown);
}