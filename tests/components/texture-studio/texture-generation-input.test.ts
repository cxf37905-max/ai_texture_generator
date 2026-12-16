import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
vi.stubGlobal('React', React);
vi.mock('@/components/auth/login-wrapper', () => ({
  LoginWrapper: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/hooks/use-mounted', () => ({ useMounted: () => true }));
vi.mock('@/components/texture-studio/use-prepared-texture-image', () => ({
  usePreparedTextureImage: () => ({
    file: undefined,
    preparing: false,
    error: undefined,
    originalName: '',
    selectImage: vi.fn(),
  }),
}));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
import { TextureGenerationInput } from '@/components/texture-studio/texture-generation-input';
type Generation = React.ComponentProps<
  typeof TextureGenerationInput
>['generation'];
function render(
  overrides: Partial<Generation> = {},
  options: {
    method?: 'description' | 'image' | 'photo';
    resolution?: 1024 | 2048;
  } = {}
) {
  const generation = {
    session: { user: { id: 'owner' } },
    checkingSession: false,
    balance: 100,
    generate: vi.fn(),
    checking: false,
    submitting: false,
    busy: false,
    error: null,
    creditShortfall: null,
    dismissCreditShortfall: vi.fn(),
    dismissDuplicate: vi.fn(),
    ...overrides,
  } as Generation;
  return renderToStaticMarkup(
    React.createElement(TextureGenerationInput, {
      method: options.method ?? 'description',
      generation,
      initialDraft: options.resolution
        ? {
            method: options.method ?? 'description',
            resolution: options.resolution,
            prompt: '',
            pathname: '/',
            originalName: '',
          }
        : undefined,
    })
  );
}
it.each([
  ['description', 1024, 5],
  ['description', 2048, 15],
  ['image', 1024, 5],
  ['image', 2048, 15],
  ['photo', 1024, 10],
  ['photo', 2048, 20],
] as const)('%s的%i档按钮显示%i积分', (method, resolution, credits) => {
  const html = render({}, { method, resolution });
  expect(html).not.toContain('Manage credits');
  expect(html).not.toContain('Balance:');
  expect(html).toContain(
    `<legend>Resolution<span aria-hidden="true">${resolution} × ${resolution}</span></legend>`
  );
  expect(html).toContain(`class="studio-generate-price">${credits} credits`);
  expect(html).toContain(`checked="" value="${resolution}"`);
});
describe('生成过程只显示统一的等待提示', () => {
  it.each([
    { checking: true },
    { submitting: true, busy: true },
    { busy: true, status: 'queued' as const },
    { busy: true, status: 'saving' as const },
  ])('等待阶段 %# 使用相同文案，只在提交期间锁住按钮', (state) => {
    const html = render(state);
    expect(html).toContain('Generating, this may take a few minutes…');
    expect(html).not.toContain('Checking credits');
    expect(html).not.toContain('Submitting');
    expect(html).not.toContain('generation-progress');
    if ('checking' in state || 'submitting' in state)
      expect(html).toMatch(/<button[^>]*\sdisabled(?:=|\s|>)/);
    else expect(html).not.toMatch(/<button[^>]*\sdisabled(?:=|\s|>)/);
  });
  it.each([
    { status: 'completed' as const },
    { status: 'failed' as const, error: 'Generation failed.' },
    {},
  ])('未开始、结束或失败时不继续显示生成中 %#', (state) => {
    expect(render(state)).not.toContain(
      'Generating, this may take a few minutes…'
    );
  });
  it('显示错误时不同时显示正在生成', () => {
    const html = render({ busy: true, error: 'Unable to start generation.' });
    expect(html).toContain('Generation failed. Please try again.');
    expect(html).not.toContain('Unable to start generation.');
    expect(html).not.toContain('Generating, this may take a few minutes…');
  });
});

it('任务明确失败时即使没有错误详情，也显示重试提示', () => {
  const html = render({ status: 'failed', error: null });
  expect(html).toContain('Generation failed. Please try again.');
  expect(html).not.toContain('Generating, this may take a few minutes…');
});

it('失败后再次点击时立即回到生成中，不沿用上一笔失败提示', () => {
  const html = render({
    status: 'failed',
    error: null,
    submitting: true,
    busy: true,
  });
  expect(html).toContain('Generating, this may take a few minutes…');
  expect(html).not.toContain('Generation failed. Please try again.');
});

it('同内容提醒提供明确付费的再次生成按钮和继续等待按钮', () => {
  const html = render({
    duplicateInput: {
      owner: 'owner',
      method: 'description',
      category: 'wood',
      prompt: '',
      resolution: 1024,
    },
  });
  expect(html).toContain('This input is already generating.');
  expect(html).toContain('Generating another uses 5 credits.');
  expect(html).toContain('Generate another texture');
  expect(html).toContain('Back');
  expect(html.indexOf('Back')).toBeLessThan(
    html.indexOf('Generate another texture')
  );
});

it('提醒返回时输入已改变，不显示针对旧内容的确认按钮', () => {
  const html = render({
    duplicateInput: {
      owner: 'owner',
      method: 'description',
      category: 'wood',
      prompt: '已改变的旧输入',
      resolution: 1024,
    },
  });
  expect(html).not.toContain('Generate another texture');
});

it.each([
  'description',
  'image',
  'photo',
] as const)('%s 展示两个分辨率选项，默认选中1K', (method) => {
  const html = render({}, { method });
  expect(html).toContain('<legend>Resolution');
  expect(html.match(/type="radio"/g)).toHaveLength(2);
  expect(html).toContain('1024 × 1024');
  expect(html).toContain('2048 × 2048');
  expect(html).toMatch(/checked="" value="1024"/);
  expect(html).not.toContain('<select');
  expect(html.indexOf('<legend>Resolution')).toBeLessThan(
    html.indexOf('generation-submit')
  );
});
