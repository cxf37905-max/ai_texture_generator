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

it('从默认石柱向右切到箱子，向左循环到最后一款', () => {
  const { changed, previous, next } = navigation('wall');
  next.props.onClick();
  expect(changed).toHaveBeenLastCalledWith('table');
  previous.props.onClick();
  expect(changed).toHaveBeenLastCalledWith('creature');
});

it('箱子的前后分别是石柱和球体', () => {
  const { changed, previous, next } = navigation('table');
  next.props.onClick();
  expect(changed).toHaveBeenLastCalledWith('sphere');
  previous.props.onClick();
  expect(changed).toHaveBeenLastCalledWith('wall');
});

it('最后一款之后回到默认石柱，向前则进入纸盒', () => {
  const { changed, previous, next } = navigation('creature');
  next.props.onClick();
  expect(changed).toHaveBeenLastCalledWith('wall');
  previous.props.onClick();
  expect(changed).toHaveBeenLastCalledWith('packaging');
});
