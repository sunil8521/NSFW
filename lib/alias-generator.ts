import crypto from "node:crypto";

const PREFIXES = [
  "Velvet",
  "Crimson",
  "Midnight",
  "Sultry",
  "Scarlet",
  "Sensual",
  "Naughty",
  "Desi",
  "Silky",
  "Wild",
  "Lustrous",
  "Tempered",
  "Amber",
  "Ruby",
  "Shadow",
  "Tease",
  "Mystic",
  "Satin",
  "Hot",
  "Fever",
  "Tempted",
  "Blaze",
  "Spice",
  "Lush",
  "Honey",
  "Night",
  "Neon",
  "Obsidian",
  "Forbidden",
  "Kinked",
];

const SUFFIXES = [
  "Vixen",
  "Siren",
  "Muse",
  "Flame",
  "Angel",
  "Lover",
  "Tease",
  "Diva",
  "Nights",
  "Aura",
  "Crush",
  "Tempt",
  "Fantasy",
  "Spark",
  "Touch",
  "Velour",
  "Kiss",
  "Obsession",
  "Charm",
  "Raven",
  "Phoenix",
  "Whisper",
  "Babe",
  "Dream",
  "Pulse",
  "Fever",
  "Sin",
  "Doll",
  "Storm",
  "VIP",
];

/**
 * Generates an anonymous adult-themed handle using CSPRNG so user names
 * never leak personal Google names or email prefixes.
 */
export function generateAdultAlias(): string {
  const prefix = PREFIXES[crypto.randomInt(PREFIXES.length)];
  const suffix = SUFFIXES[crypto.randomInt(SUFFIXES.length)];
  const num = crypto.randomInt(10, 999);
  return `${prefix}${suffix}${num}`;
}

export function isEmailLikeName(value: string | undefined | null): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return trimmed.length === 0 || trimmed.includes("@");
}

export function getSafeDisplayName(user: {
  name?: string | null;
  u?: number;
}): string {
  const name = user.name?.trim();
  if (name && !isEmailLikeName(name)) {
    return name;
  }
  return user.u === 1 ? "Admin" : generateAdultAlias();
}
