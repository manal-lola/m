import { Utensils, ShoppingBag, Car, House, GraduationCap, Clapperboard, Tag, Wallet, Laptop, Gift, HeartPulse, Zap, Plane, ShieldCheck, PiggyBank, BriefcaseBusiness } from "lucide-react";

const icons = [
  [/food|drink|grocer|restaurant|dining/i, Utensils],
  [/shop|cloth|retail|market/i, ShoppingBag],
  [/transport|car|bus|fuel|commut/i, Car],
  [/housing|home|rent|mortgage/i, House],
  [/education|school|tuition|book/i, GraduationCap],
  [/entertain|movie|music|game|hobby/i, Clapperboard],
  [/salary|payroll|wage|income/i, Wallet],
  [/freelance|contract|work/i, BriefcaseBusiness],
  [/gift|present|donation/i, Gift],
  [/health|medical|pharmacy|fitness/i, HeartPulse],
  [/utilit|electric|water|internet|phone/i, Zap],
  [/travel|flight|hotel|vacation/i, Plane],
  [/insurance|security/i, ShieldCheck],
  [/saving|goal|investment/i, PiggyBank],
  [/other|misc/i, Tag],
];

export function CategoryIcon({ name, size = 18, className = "" }) {
  const Icon = icons.find(([pattern]) => pattern.test(String(name || "")))?.[1] || Tag;
  return <Icon size={size} className={className} aria-hidden="true" />;
}
