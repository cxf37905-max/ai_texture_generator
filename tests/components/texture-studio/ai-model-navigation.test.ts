import * as React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { AiModelNavigation } from '@/components/texture-studio/ai-model-navigation';
import type { AiPreviewModel } from '@/lib/textures/ai-preview-settings';

afterEach(() => vi.unstubAllGlobals());

function navigation(value: AiPreviewModel) {
  vi.stubGlobal('React', React);
  const changed = vi.fn();
  const element = AiModelNavigation({ value, onChange: changed });
  const buttons = React.Children.toArray(
    element.props.children
  ) as React.ReactElement<{
    onClick: () => void;
  }>[];
  return { changed, previous: buttons[0], next: buttons[1] };
}

it('从默认盒子向左右切换，上一款可循环到最后一款', () => {
  const { changed, previous, next } = navigation('table');
  next.props.onClick();
  expect(changed).toHaveBeenLastCalledWith('sphere');
  previous.props.onClick();
  expect(changed).toHaveBeenLastCalledWith('creature');
});

it('最后一款之后回到默认盒子，向前则进入纸盒', () => {
  const { changed, previous, next } = navigation('creature');
  next.props.onClick();
  expect(changed).toHaveBeenLastCalledWith('table');
  previous.props.onClick();
  expect(changed).toHaveBeenLastCalledWith('packaging');
});
