import type { ShopItem } from "@/lib/types";

export const SHOP_ITEMS: ShopItem[] = [
  { id: "avatar-classic", name: "Classic Kit Avatar", description: "Clean academy look.", category: "avatar", price: 0, rarity: "Common", icon: "🧑‍🦱" },
  { id: "avatar-striker", name: "Striker Focus", description: "Forward-ready silhouette.", category: "avatar", price: 200, rarity: "Rare", icon: "🦸" },
  { id: "avatar-keeper", name: "Gloves Up", description: "Keeper energy.", category: "avatar", price: 200, rarity: "Rare", icon: "🧤" },
  { id: "avatar-legend", name: "Golden Legend", description: "Prestige academy avatar.", category: "avatar", price: 800, rarity: "Legendary", icon: "👑" },

  { id: "boots-basic", name: "Training Boots", description: "Standard grip.", category: "boots", price: 0, rarity: "Common", icon: "👟" },
  { id: "boots-pace", name: "Pace Spikes", description: "+style for speedsters.", category: "boots", price: 350, rarity: "Rare", icon: "⚡" },
  { id: "boots-control", name: "Control Touch", description: "Soft-ground control look.", category: "boots", price: 350, rarity: "Rare", icon: "🎯" },
  { id: "boots-elite", name: "Elite Mercurial", description: "Top-tier academy boots.", category: "boots", price: 900, rarity: "Legendary", icon: "✨" },

  { id: "gloves-basic", name: "Basic Gloves", description: "Everyday keeper gloves.", category: "gloves", price: 150, rarity: "Common", icon: "🧤" },
  { id: "gloves-pro", name: "Pro Grip", description: "Match-day grip.", category: "gloves", price: 400, rarity: "Epic", icon: "🤚" },

  { id: "ball-academy", name: "Academy Ball", description: "Official training ball.", category: "ball", price: 0, rarity: "Common", icon: "⚽" },
  { id: "ball-pro", name: "Match Ball", description: "Premium match panel design.", category: "ball", price: 300, rarity: "Rare", icon: "⚪" },
  { id: "ball-gold", name: "Golden Ball", description: "Show-off match ball.", category: "ball", price: 750, rarity: "Legendary", icon: "🟡" },

  { id: "jersey-home", name: "Home Jersey", description: "Dark green home kit.", category: "jersey", price: 0, rarity: "Common", icon: "👕" },
  { id: "jersey-away", name: "Away White", description: "Crisp white away.", category: "jersey", price: 250, rarity: "Rare", icon: "🤍" },
  { id: "jersey-third", name: "Gold Third", description: "Gold-trimmed third kit.", category: "jersey", price: 500, rarity: "Epic", icon: "🥇" },

  { id: "stadium-night", name: "Night Stadium", description: "Floodlit classic.", category: "stadium", price: 0, rarity: "Common", icon: "🌃" },
  { id: "stadium-rain", name: "Rain Arena", description: "Glossy wet pitch vibe.", category: "stadium", price: 400, rarity: "Rare", icon: "🌧️" },
  { id: "stadium-legend", name: "Legend Coliseum", description: "Grand packed arena.", category: "stadium", price: 1000, rarity: "Legendary", icon: "🏟️" },

  { id: "cele-classic", name: "Classic Kneel", description: "Timeless celebration.", category: "celebration", price: 0, rarity: "Common", icon: "🙌" },
  { id: "cele-slide", name: "Knee Slide", description: "Crowd-pleaser slide.", category: "celebration", price: 300, rarity: "Rare", icon: "🛝" },
  { id: "cele-mask", name: "Mask Off", description: "Dramatic reveal.", category: "celebration", price: 600, rarity: "Epic", icon: "🎭" },

  { id: "title-rookie", name: "Rookie", description: "Starting title.", category: "title", price: 0, rarity: "Common", icon: "🌱" },
  { id: "title-academy", name: "Academy Ace", description: "Proven trainee.", category: "title", price: 200, rarity: "Rare", icon: "🎓" },
  { id: "title-captain", name: "Captain", description: "Leadership aura.", category: "title", price: 450, rarity: "Epic", icon: "©️" },
  { id: "title-legend", name: "Pitch Legend", description: "Ultimate flex.", category: "title", price: 1200, rarity: "Legendary", icon: "🏆" },

  { id: "boost-xp-small", name: "XP Booster (1h)", description: "+25% XP for an hour (cosmetic timer).", category: "booster", price: 150, rarity: "Rare", icon: "📈" },
  { id: "boost-xp-big", name: "XP Booster (1d)", description: "+25% XP for a day (cosmetic timer).", category: "booster", price: 500, rarity: "Epic", icon: "🚀" },

  { id: "trail-spark", name: "Spark Trail", description: "Light particle trail.", category: "trail", price: 350, rarity: "Rare", icon: "✨" },
  { id: "trail-gold", name: "Gold Trail", description: "Golden motion trail.", category: "trail", price: 700, rarity: "Legendary", icon: "🌟" },

  { id: "emote-clap", name: "Fair Play Clap", description: "Sportsmanship emote.", category: "emote", price: 100, rarity: "Common", icon: "👏" },
  { id: "emote-fire", name: "On Fire", description: "Hot streak emote.", category: "emote", price: 250, rarity: "Rare", icon: "🔥" },
  { id: "emote-crown", name: "Crown Drop", description: "Royalty emote.", category: "emote", price: 550, rarity: "Epic", icon: "👑" },

  { id: "frame-basic", name: "Basic Frame", description: "Simple card frame.", category: "frame", price: 0, rarity: "Common", icon: "🖼️" },
  { id: "frame-gold", name: "Gold Frame", description: "Gilded player card.", category: "frame", price: 400, rarity: "Epic", icon: "🟨" },
  { id: "frame-diamond", name: "Diamond Frame", description: "Ultra rare card border.", category: "frame", price: 1000, rarity: "Legendary", icon: "💎" },
];
