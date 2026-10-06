import { Castle, Crown, Gem, ScrollText, Shield, Sword, Swords, Wheat, type LucideIcon } from "lucide-react";
import type { CourtTitleName } from "@/lib/titles";

const CRESTS: Record<CourtTitleName, LucideIcon> = {
  Peasant: Wheat,
  Townsguard: Shield,
  Page: ScrollText,
  Squire: Sword,
  Knight: Swords,
  Baron: Castle,
  Duke: Gem,
  "Grand Monarch": Crown,
};

/** Heraldic icon for a court title. */
export default function TitleCrest({ title, className = "h-4 w-4" }: { title: CourtTitleName; className?: string }) {
  const Icon = CRESTS[title];
  return <Icon className={className} aria-hidden="true" />;
}
