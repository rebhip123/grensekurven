import {
  Baby,
  Carrot,
  Milk,
  Beef,
  CupSoda,
  Wheat,
  Coffee,
  Candy,
  ShoppingBasket,
} from "lucide-react";

const ICONS = {
  baby: Baby,
  produce: Carrot,
  dairy: Milk,
  meat: Beef,
  drinks: CupSoda,
  coffee: Coffee,
  sweets: Candy,
  pantry: Wheat,
};

export default function CategoryIcon({ category, size = 20, className = "" }) {
  const Icon = ICONS[category] || ShoppingBasket;
  return <Icon size={size} strokeWidth={1.6} className={className} />;
}