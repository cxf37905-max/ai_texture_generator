import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => ({
  pathname: '/about',
  refIndex: 0,
  refs: [] as { current: unknown }[],
  cleanup: undefined as (() => void) | undefined,
}));

vi.mock('next/navigation', () => ({ usePathname: () => fixtures.pathname }));
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useRef: (initial: unknown) => {
    const index = fixtures.refIndex++;
    fixtures.refs[index] ??= { current: initial };
    return fixtures.refs[index];
  },
  useLayoutEffect: (effect: () => void) => effect(),
  useEffect: (effect: () => () => void) => {
    fixtures.cleanup ??= effect();
  },
}));

import {
  RouteTransitions,
  historyTransitionDirection,
  isRouteTransitionUrl,
  scrollTransitionDirection,
} from '@/components/layout/route-transitions';

describe('只为站内不同页面记录链接的滑动方向', () => {
  it.each([
    ['/pricing', true],
    ['/zh/about', true],
    ['/contact#form', true],
    ['https://example.com/pricing', true],
    ['/about', false],
    ['#pricing', false],
    ['/about#pricing', false],
    ['/about?tab=second', false],
    ['https://external.example.com/pricing', false],
    ['http://example.com/pricing', false],
    ['mailto:support@example.com', false],
    ['tel:123456', false],
  ])('%s 是否参与过渡：%s', (href, expected) => {
    expect(isRouteTransitionUrl(href, 'https://example.com/about')).toBe(
      expected
    );
  });

  it('后退反向、前进正向', () => {
    expect(historyTransitionDirection(5, 3)).toBe('back');
    expect(historyTransitionDirection(3, 5)).toBe('forward');
  });
});

describe('按离开页面时的滚动位置选择新页面进入方向', () => {
  it.each([
    ['顶部：从下方进入', 0, 3000, 1000, 'forward'],
    ['更靠近顶部：从下方进入', 999, 3000, 1000, 'forward'],
    ['恰好中点：从下方进入', 1000, 3000, 1000, 'forward'],
    ['更靠近底部：从上方进入', 1001, 3000, 1000, 'back'],
    ['底部：从上方进入', 2000, 3000, 1000, 'back'],
    ['不足一屏：从下方进入', 0, 600, 1000, 'forward'],
    ['恰好一屏：从下方进入', 0, 1000, 1000, 'forward'],
    ['顶部弹性越界：从下方进入', -50, 3000, 1000, 'forward'],
    ['底部弹性越界：从上方进入', 2050, 3000, 1000, 'back'],
    ['调整视口后无需滚动：从下方进入', 2000, 3000, 3000, 'forward'],
  ])('%s', (_, scrollTop, documentHeight, viewportHeight, expected) => {
    expect(
      scrollTransitionDirection(scrollTop, documentHeight, viewportHeight)
    ).toBe(expected);
  });
});

describe('页面到达后再滑入', () => {
  const animate = vi.fn<
    (
      frames: Keyframe[],
      options: KeyframeAnimationOptions
    ) => Pick<Animation, 'cancel'>
  >(() => ({ cancel: vi.fn() }));
  const scrollTo = vi.fn();
  const events = new EventTarget();

  function render(pathname: string) {
    fixtures.refIndex = 0;
    fixtures.pathname = pathname;
    RouteTransitions();
  }

  function click(pathname: string, isHome = false) {
    const event = new Event('click');
    const link = {
      href: `https://example.com${pathname}`,
      target: '',
      hasAttribute: (name: string) => name === 'data-route-home' && isHome,
    };
    Object.defineProperties(event, {
      button: { value: 0 },
      target: { value: { closest: () => link } },
    });
    events.dispatchEvent(event);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    fixtures.refs = [];
    vi.stubGlobal('Element', Object);
    vi.stubGlobal('window', {
      location: { href: 'https://example.com/about' },
      scrollY: 1800,
      innerHeight: 1000,
      scrollTo,
      matchMedia: () => ({ matches: false }),
    });
    vi.stubGlobal('document', {
      documentElement: { scrollHeight: 3000 },
      querySelector: () => ({ animate }),
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
    });
    render('/about');
  });

  afterEach(() => {
    fixtures.cleanup?.();
    fixtures.cleanup = undefined;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('初次打开和同一页面内操作不触发滑入', async () => {
    click('/about#details');
    render('/about');
    await Promise.resolve();
    expect(animate).not.toHaveBeenCalled();
  });

  it('等待数秒的页面到达后也会按原方向滑入', async () => {
    vi.useFakeTimers();
    click('/pricing');
    await vi.advanceTimersByTimeAsync(5000);
    expect(animate).not.toHaveBeenCalled();
    render('/pricing');
    await Promise.resolve();
    expect(animate).toHaveBeenCalledWith(
      [{ transform: 'translateY(-100dvh)' }, { transform: 'translateY(0)' }],
      expect.objectContaining({ duration: 450 })
    );
  });

  it('品牌图标回到首页时回到页首并从上方滑入', async () => {
    click('/', true);
    render('/');
    await Promise.resolve();
    expect(scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    });
    expect(animate.mock.calls[0]?.[0]).toEqual([
      { transform: 'translateY(-100dvh)' },
      { transform: 'translateY(0)' },
    ]);
  });

  it('通过按钮切换页面也会滑入', async () => {
    render('/auth/login');
    await Promise.resolve();
    expect(animate).toHaveBeenCalledOnce();
  });
});
