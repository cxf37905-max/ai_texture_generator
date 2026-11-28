export interface FullscreenPageLayout {
  preserveScroll: () => void;
  restore: () => void;
}

export function preserveFullscreenPage(
  preview: HTMLElement
): FullscreenPageLayout {
  const container = preview.parentElement;
  if (!container) throw new Error('全屏预览缺少页面容器。');
  const root = document.documentElement;
  const minHeight = container.style.minHeight;
  const scrollbarGutter = root.style.scrollbarGutter;
  const scroll = { left: window.scrollX, top: window.scrollY };
  let restored = false;

  // 只保留原页面的占位；全屏尺寸直接交给浏览器，避免延迟二次排版。
  container.style.minHeight = `${container.getBoundingClientRect().height}px`;
  root.style.scrollbarGutter = 'stable';

  function preserveScroll() {
    window.scrollTo({ ...scroll, behavior: 'instant' });
  }

  const restore = () => {
    if (restored) return;
    restored = true;
    container.style.minHeight = minHeight;
    root.style.scrollbarGutter = scrollbarGutter;
    preserveScroll();
  };

  return { preserveScroll, restore };
}
