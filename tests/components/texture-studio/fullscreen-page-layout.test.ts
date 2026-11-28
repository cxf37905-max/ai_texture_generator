import { preserveFullscreenPage } from '@/components/texture-studio/fullscreen-page-layout';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

function fullscreenPage() {
  const root = { style: { scrollbarGutter: 'auto' } };
  const container = {
    style: { minHeight: '200px' },
    getBoundingClientRect: () => ({ height: 611.14 }),
  };
  const browser = { scrollX: 12, scrollY: 246, scrollTo: vi.fn() };
  vi.stubGlobal('document', { documentElement: root });
  vi.stubGlobal('window', browser);
  const preview = { parentElement: container } as unknown as HTMLElement;
  return { root, container, browser, preview };
}

it('全屏期间保留原页面占位和滚动条空间，退出后恢复原值', () => {
  const page = fullscreenPage();
  const layout = preserveFullscreenPage(page.preview);
  expect(page.container.style.minHeight).toBe('611.14px');
  expect(page.root.style.scrollbarGutter).toBe('stable');
  layout.restore();
  expect(page.container.style.minHeight).toBe('200px');
  expect(page.root.style.scrollbarGutter).toBe('auto');
  expect(page.browser.scrollTo).toHaveBeenLastCalledWith({
    left: 12,
    top: 246,
    behavior: 'instant',
  });
});

it('浏览器改变页面位置后，恢复进入前的位置', () => {
  const page = fullscreenPage();
  const layout = preserveFullscreenPage(page.preview);
  page.browser.scrollY = 0;
  layout.preserveScroll();
  expect(page.browser.scrollTo).toHaveBeenLastCalledWith({
    left: 12,
    top: 246,
    behavior: 'instant',
  });
});

it('重复清理不会覆盖后续的页面样式', () => {
  const page = fullscreenPage();
  const layout = preserveFullscreenPage(page.preview);
  layout.restore();
  page.container.style.minHeight = '300px';
  layout.restore();
  expect(page.container.style.minHeight).toBe('300px');
  expect(page.browser.scrollTo).toHaveBeenCalledTimes(1);
});
