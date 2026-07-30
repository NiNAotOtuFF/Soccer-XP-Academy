"use client";

import { useMemo, useState } from "react";
import { RequirePlayer } from "@/components/RequirePlayer";
import { GlassCard } from "@/components/ui";
import { SHOP_ITEMS } from "@/data/shop";
import { useGameStore } from "@/store/gameStore";
import type { ShopItem } from "@/lib/types";

const CATS = [
  "all",
  "avatar",
  "boots",
  "gloves",
  "ball",
  "jersey",
  "stadium",
  "celebration",
  "title",
  "booster",
  "trail",
  "emote",
  "frame",
] as const;

export default function ShopPage() {
  return (
    <RequirePlayer>
      <ShopInner />
    </RequirePlayer>
  );
}

function ShopInner() {
  const player = useGameStore((s) => s.player)!;
  const buyItem = useGameStore((s) => s.buyItem);
  const equipItem = useGameStore((s) => s.equipItem);
  const [cat, setCat] = useState<(typeof CATS)[number]>("all");

  const items = useMemo(
    () => (cat === "all" ? SHOP_ITEMS : SHOP_ITEMS.filter((i) => i.category === cat)),
    [cat]
  );

  const rarityColor = (r: ShopItem["rarity"]) =>
    ({
      Common: "text-white/60",
      Rare: "text-sky-300",
      Epic: "text-purple-300",
      Legendary: "text-gold-400",
    })[r];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Academy Shop</h1>
          <p className="text-white/60">Spend coins on cosmetics, boosters, and flair.</p>
        </div>
        <div className="stat-pill text-base">🪙 {player.coins}</div>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`rounded-full px-3 py-1.5 text-xs capitalize ${
              cat === c ? "bg-gold-500 text-pitch-950" : "border border-white/15 bg-white/5"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const owned = player.inventory.includes(item.id);
          return (
            <GlassCard key={item.id} hover={false}>
              <div className="text-3xl">{item.icon}</div>
              <h3 className="mt-2 font-display text-2xl">{item.name}</h3>
              <p className={`text-xs ${rarityColor(item.rarity)}`}>{item.rarity}</p>
              <p className="mt-1 text-sm text-white/60">{item.description}</p>
              <p className="mt-2 text-gold-400">🪙 {item.price}</p>
              <div className="mt-4 flex gap-2">
                {!owned ? (
                  <button
                    className="btn-primary flex-1 !py-2 text-sm"
                    onClick={() => buyItem(item.id)}
                    disabled={player.coins < item.price && item.price > 0}
                  >
                    {item.price === 0 ? "Claim" : "Buy"}
                  </button>
                ) : (
                  <button
                    className="btn-secondary flex-1 !py-2 text-sm"
                    onClick={() => equipItem(item.id)}
                  >
                    Equip
                  </button>
                )}
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
