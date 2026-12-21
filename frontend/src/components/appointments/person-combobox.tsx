"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { AppIcon } from "@/components/app-icon";
import { Avatar } from "@/components/ui/avatar";
import { inputClassName } from "@/components/ui/input";
import { cn } from "@/lib/cn";

export type PersonOption = {
  id: string;
  name: string;
  avatarUrl: string | null;
  meta: string;
  searchText?: string;
};

type PersonComboboxProps = {
  id: string;
  value: string;
  onChange: (id: string) => void;
  options: PersonOption[];
  placeholder: string;
  invalid?: boolean;
  describedBy?: string;
  emptyMessage: string;
};

export function PersonCombobox({
  id,
  value,
  onChange,
  options,
  placeholder,
  invalid = false,
  describedBy,
  emptyMessage,
}: PersonComboboxProps) {
  const listboxId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const optionRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const selected = options.find((option) => option.id === value);
  const selectedName = selected?.name ?? "";

  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const query = draft ?? selectedName;

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setDraft(null);
        setActiveIndex(-1);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  // Keep the dropdown inside the visible part of the scroll container. It
  // opens upward when there is more room above the field.
  useLayoutEffect(() => {
    if (!open) return;

    function positionPanel() {
      const wrapper = wrapperRef.current;
      const panel = panelRef.current;
      const list = listRef.current;
      if (!wrapper || !panel || !list) return;

      const container =
        wrapper.closest<HTMLElement>("[data-modal-scroll]") ??
        document.documentElement;
      const containerRect = container.getBoundingClientRect();
      const wrapperRect = wrapper.getBoundingClientRect();
      const gap = 6;
      const edgePadding = 8;
      const spaceBelow =
        containerRect.bottom - wrapperRect.bottom - gap - edgePadding;
      const spaceAbove =
        wrapperRect.top - containerRect.top - gap - edgePadding;
      const openUp = spaceBelow < 150 && spaceAbove > spaceBelow;
      const maxHeight = Math.max(
        96,
        Math.min(228, openUp ? spaceAbove : spaceBelow),
      );

      list.style.maxHeight = `${maxHeight}px`;
      if (openUp) {
        panel.style.top = "auto";
        panel.style.bottom = `${wrapperRect.height + gap}px`;
      } else {
        panel.style.bottom = "auto";
        panel.style.top = `${wrapperRect.height + gap}px`;
      }
    }

    positionPanel();
    window.addEventListener("resize", positionPanel);
    window.addEventListener("scroll", positionPanel, true);
    return () => {
      window.removeEventListener("resize", positionPanel);
      window.removeEventListener("scroll", positionPanel, true);
    };
  }, [open]);

  const trimmed = query.trim().toLowerCase();
  const filtered =
    draft === null || !trimmed
      ? options
      : options.filter((option) =>
          (option.searchText ?? `${option.name} ${option.meta}`)
            .toLowerCase()
            .includes(trimmed),
        );

  const activeOption =
    open && activeIndex >= 0 ? filtered[activeIndex] : undefined;
  const activeOptionId = activeOption
    ? `${listboxId}-option-${activeOption.id}`
    : undefined;

  useEffect(() => {
    if (!activeOptionId) return;
    optionRefs.current[activeOption?.id ?? ""]?.scrollIntoView({
      block: "nearest",
    });
  }, [activeOptionId, activeOption?.id]);

  const showSelectedAvatar = Boolean(selected) && draft === null;

  function openList() {
    if (open) return;
    setOpen(true);
    if (selected) {
      setDraft("");
      setActiveIndex(options.findIndex((option) => option.id === value));
    } else {
      setDraft(null);
      setActiveIndex(-1);
    }
  }

  function closeList() {
    setOpen(false);
    setDraft(null);
    setActiveIndex(-1);
  }

  function handleSelect(option: PersonOption) {
    onChange(option.id);
    setDraft(null);
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      setActiveIndex((prev) => {
        if (filtered.length === 0) return -1;
        return prev < filtered.length - 1 ? prev + 1 : 0;
      });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      setActiveIndex((prev) => {
        if (filtered.length === 0) return -1;
        return prev > 0 ? prev - 1 : filtered.length - 1;
      });
    } else if (event.key === "Enter") {
      if (open && activeOption) {
        event.preventDefault();
        handleSelect(activeOption);
      }
    } else if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        event.stopPropagation();
        closeList();
      }
    } else if (event.key === "Tab") {
      if (open) closeList();
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        {showSelectedAvatar && selected ? (
          <span className="pointer-events-none absolute inset-y-0 left-2.5 z-10 flex items-center">
            <Avatar
              name={selected.name}
              src={selected.avatarUrl}
              size="xs"
            />
          </span>
        ) : null}
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder={placeholder}
          onFocus={openList}
          onClick={openList}
          onChange={(event) => {
            setDraft(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            inputClassName,
            "h-9 pr-3",
            showSelectedAvatar && "pl-10",
          )}
        />
      </div>

      {open ? (
        <div
          ref={panelRef}
          className="absolute inset-x-0 z-30 overflow-hidden rounded-lg border border-line-strong bg-surface shadow-xl shadow-slate-900/10"
        >
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label={placeholder}
            className="scroll-slim max-h-[228px] overflow-y-auto overscroll-contain p-1"
          >
            {filtered.length === 0 ? (
              <li
                role="presentation"
                className="px-3 py-4 text-center text-[11.5px] leading-5 text-muted"
              >
                {emptyMessage}
              </li>
            ) : (
              filtered.map((option, index) => {
                const isSelected = option.id === value;
                const isActive = index === activeIndex;
                return (
                  <li
                    key={option.id}
                    id={`${listboxId}-option-${option.id}`}
                    role="option"
                    aria-selected={isSelected}
                    ref={(element) => {
                      optionRefs.current[option.id] = element;
                    }}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => {
                      if (activeIndex !== index) setActiveIndex(index);
                    }}
                    onClick={() => handleSelect(option)}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 transition-colors",
                      isActive && "bg-brand-50/70",
                      isSelected && "bg-brand-50/50",
                    )}
                  >
                    <Avatar
                      name={option.name}
                      src={option.avatarUrl}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium text-ink">
                        {option.name}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] leading-4 text-muted">
                        {option.meta}
                      </span>
                    </span>
                    {isSelected ? (
                      <AppIcon
                        name="check"
                        className="h-4 w-4 shrink-0 text-brand-700"
                      />
                    ) : null}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : selected ? (
        <p className="mt-1.5 truncate text-[11px] leading-5 text-muted">
          {selected.meta}
        </p>
      ) : null}
    </div>
  );
}
