'use client';

import {
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from '@/components/ui/command';
import { Command } from 'cmdk';
import { ChevronDown } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { parseMaterialDescription } from '@/lib/textures/material-description';

const pageSize = 120;

export interface TextureOption<Value extends string> {
  value: Value;
  label: string;
  group: string;
  keywords: string[];
}

export function TextureCombobox<Value extends string>({
  loading = false,
  label,
  placeholder,
  value,
  options,
  onChange,
  category,
  portalContainer,
}: {
  loading?: boolean;
  label: string;
  placeholder: string;
  value: Value | undefined;
  options: readonly TextureOption<Value>[];
  onChange: (value: Value) => void;
  category?: { active: boolean };
  portalContainer?: HTMLElement | null;
}) {
  const inputId = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const categoryTrigger = useRef<HTMLButtonElement>(null);
  const [placement, setPlacement] = useState<{
    side: 'top' | 'bottom';
    align: 'start' | 'end';
  }>({ side: 'bottom', align: 'start' });
  const input = useRef<HTMLInputElement>(null);
  const optionList = useRef<HTMLDivElement>(null);
  const prependedScroll = useRef<{ height: number; top: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState('');
  const [visibleStart, setVisibleStart] = useState(0);
  const [visibleLimit, setVisibleLimit] = useState(pageSize);
  const selected = options.find((option) => option.value === value);
  const searchable = useMemo(
    () =>
      !open
        ? []
        : options.map((option) => ({
            option,
            searchText:
              `${option.value} ${option.label} ${option.group} ${option.keywords.join(' ')}`.toLowerCase(),
          })),
    [open, options]
  );
  const matches = useMemo(() => {
    if (!open) return [];
    const parsedQuery = /[\u3400-\u9fff]/.test(query)
      ? parseMaterialDescription(query, 'realistic')
      : null;
    const translatedWords = parsedQuery
      ? [...parsedQuery.terms, ...parsedQuery.details]
      : [];
    const words = translatedWords.length
      ? translatedWords
      : query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return searchable.filter(({ searchText }) =>
      words.every((word) => searchText.includes(word))
    );
  }, [open, query, searchable]);
  const choices = useMemo(
    () =>
      [
        ...Map.groupBy(
          matches.slice(visibleStart, visibleLimit).map(({ option }) => option),
          (option) => option.group
        ),
      ].map(([group, entries]) => (
        <CommandGroup key={group} heading={group}>
          {entries.map((option) => (
            <CommandItem
              key={option.value}
              value={option.value}
              data-checked={option.value === value}
              onSelect={() => {
                onChange(option.value);
                setOpen(false);
                setQuery('');
                setHighlighted('');
              }}
            >
              <span>{option.label}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      )),
    [matches, value, onChange, visibleStart, visibleLimit]
  );

  useLayoutEffect(() => {
    const previous = prependedScroll.current;
    const list = optionList.current;
    if (!previous || !list) return;
    list.scrollTop = previous.top + list.scrollHeight - previous.height;
    prependedScroll.current = null;
  }, [choices]);

  function searchOptions(next: string) {
    setQuery(next);
    setVisibleStart(0);
    setVisibleLimit(pageSize);
    prependedScroll.current = null;
    if (optionList.current) optionList.current.scrollTop = 0;
  }

  function scrollToSelectedOption() {
    const list = optionList.current;
    const item = list?.querySelector<HTMLElement>('[data-checked="true"]');
    if (!list || !item) return;
    list.scrollTop +=
      item.getBoundingClientRect().top -
      list.getBoundingClientRect().top -
      (list.clientHeight - item.offsetHeight) / 2;
  }

  function openOptions(next: boolean) {
    if (next) {
      const selectedIndex = options.findIndex(
        (option) => option.value === value
      );
      const start = Math.max(0, selectedIndex - pageSize / 2);
      setVisibleStart(start);
      setVisibleLimit(start + pageSize);
      setHighlighted(selectedIndex >= 0 && value ? value : '');
      const rect = (
        categoryTrigger.current ?? anchor.current
      )?.getBoundingClientRect();
      if (rect) {
        const below = window.innerHeight - rect.bottom;
        const menuWidth = Math.min(320, window.innerWidth - 32);
        setPlacement({
          side: below < 220 && rect.top > below ? 'top' : 'bottom',
          align:
            rect.left + menuWidth > window.innerWidth - 8 ? 'end' : 'start',
        });
      }
    } else setHighlighted('');
    setOpen(next);
    setQuery('');
    prependedScroll.current = null;
  }

  return (
    <div className="studio-picker">
      {!category && <label htmlFor={inputId}>{label}</label>}
      <Command
        label={label}
        shouldFilter={false}
        value={highlighted}
        onValueChange={setHighlighted}
      >
        <Popover.Root open={open} onOpenChange={openOptions}>
          {category ? (
            <Popover.Trigger asChild>
              <button
                type="button"
                ref={categoryTrigger}
                className="material-category-trigger"
                data-active={category.active}
              >
                <span className="category-trigger-label">
                  <span>{label}</span>
                  {category.active && selected && (
                    <span
                      className="category-selected-material"
                      title={selected.label}
                    >
                      {selected.label}
                    </span>
                  )}
                </span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
            </Popover.Trigger>
          ) : (
            <Popover.Anchor asChild>
              <div ref={anchor} className="studio-picker-field">
                <Command.Input
                  ref={input}
                  id={inputId}
                  aria-expanded={open}
                  autoComplete="off"
                  placeholder={placeholder}
                  value={open ? query : (selected?.label ?? '')}
                  onFocus={() => {
                    if (!open) openOptions(true);
                  }}
                  onClick={() => {
                    if (!open) openOptions(true);
                  }}
                  onValueChange={(next) => {
                    if (!open) openOptions(true);
                    searchOptions(next);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown' && !open) openOptions(true);
                    if (event.key === 'Escape' && open) openOptions(false);
                    if (
                      !open &&
                      event.key.length === 1 &&
                      !event.ctrlKey &&
                      !event.metaKey &&
                      !event.altKey
                    )
                      event.currentTarget.select();
                  }}
                />
                <button
                  type="button"
                  aria-label={
                    open
                      ? `Close ${label.toLowerCase()} choices`
                      : `Show ${label.toLowerCase()} choices`
                  }
                  aria-expanded={open}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (open) openOptions(false);
                    else {
                      openOptions(true);
                      input.current?.focus();
                    }
                  }}
                >
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
              </div>
            </Popover.Anchor>
          )}
          <Popover.Portal container={portalContainer}>
            <Popover.Content
              className="studio-picker-popover"
              side={placement.side}
              sideOffset={4}
              avoidCollisions={false}
              aria-label={`${label} choices`}
              align={placement.align}
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                if (category) input.current?.focus({ preventScroll: true });
                requestAnimationFrame(scrollToSelectedOption);
              }}
              onCloseAutoFocus={
                category ? undefined : (event) => event.preventDefault()
              }
              onInteractOutside={(event) => {
                if (
                  event.target instanceof Node &&
                  anchor.current?.contains(event.target)
                )
                  event.preventDefault();
              }}
            >
              {category && (
                <div className="material-category-search">
                  <Command.Input
                    ref={input}
                    id={inputId}
                    aria-label={`Search ${label}`}
                    autoComplete="off"
                    placeholder={placeholder}
                    value={query}
                    onValueChange={(next) => {
                      searchOptions(next);
                    }}
                  />
                </div>
              )}
              <Command.List
                ref={optionList}
                className="studio-option-list"
                onScroll={(event) => {
                  const list = event.currentTarget;
                  if (list.scrollTop < 80 && visibleStart > 0) {
                    if (prependedScroll.current) return;
                    // 在上方补一批材质后，保持眼前这一项的位置不跳动。
                    prependedScroll.current = {
                      height: list.scrollHeight,
                      top: list.scrollTop,
                    };
                    setVisibleStart((start) => Math.max(0, start - pageSize));
                    return;
                  }
                  if (
                    visibleLimit < matches.length &&
                    list.scrollHeight - list.scrollTop - list.clientHeight < 80
                  )
                    setVisibleLimit((limit) => limit + pageSize);
                }}
              >
                {matches.length === 0 && (
                  <CommandEmpty>
                    {loading
                      ? 'Loading textures…'
                      : 'No matches. Try a different word.'}
                  </CommandEmpty>
                )}
                {choices}
              </Command.List>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </Command>
    </div>
  );
}
