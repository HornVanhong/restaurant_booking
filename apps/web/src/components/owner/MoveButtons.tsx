"use client";

import { useEffect, useRef } from "react";

import { useI18n } from "@/lib/i18n/I18nProvider";

import { Named, smallButtonClass } from "./ui";

interface Props {
  name: string;
  index: number;
  count: number;
  onMove: (direction: -1 | 1) => void;
}

/** Swaps an item with its neighbour and returns the new order of ids. */
export function moved<T extends { id: string }>(items: T[], index: number, direction: -1 | 1): string[] {
  const ids = items.map((i) => i.id);
  [ids[index], ids[index + direction]] = [ids[index + direction], ids[index]];
  return ids;
}

/** Keyboard reordering (SPEC-005 §2). Focus follows the item to its new place. */
export function MoveButtons({ name, index, count, onMove }: Props) {
  const { t } = useI18n();
  const up = useRef<HTMLButtonElement>(null);
  const down = useRef<HTMLButtonElement>(null);
  const clicked = useRef<-1 | 1 | null>(null);
  const first = index === 0;
  const last = index === count - 1;

  useEffect(() => {
    if (!clicked.current) return;
    const target = clicked.current === -1 ? (first ? down : up) : last ? up : down;
    target.current?.focus();
    clicked.current = null;
  }, [index, first, last]);

  function move(direction: -1 | 1) {
    clicked.current = direction;
    onMove(direction);
  }

  return (
    <>
      <button ref={up} type="button" disabled={first} onClick={() => move(-1)} className={smallButtonClass}>
        <Named label={t("owner.actions.moveUp")} name={name} />
      </button>
      <button ref={down} type="button" disabled={last} onClick={() => move(1)} className={smallButtonClass}>
        <Named label={t("owner.actions.moveDown")} name={name} />
      </button>
    </>
  );
}
