import groceriesFreshImg from '../assets/images/cat_groceries_fresh_1795552827026.jpg';
import foodBiryaniImg from '../assets/images/cat_food_biryani_1795552827950.jpg';
import pharmacyCareImg from '../assets/images/cat_pharmacy_care_1795552828502.jpg';
import electronicsGearImg from '../assets/images/cat_electronics_gear_1795552828733.jpg';
import heroDeliveryImg from '../assets/images/dropr_hero_delivery_1795552828190.jpg';
import cottonKurtaImg from '../assets/images/product_cotton_kurta_1795886884451.jpg';
import electricalToolkitImg from '../assets/images/product_electrical_toolkit_1795886885210.jpg';
import facialSerumImg from '../assets/images/product_facial_serum_1795886884384.jpg';
import lilyBouquetImg from '../assets/images/product_lily_bouquet_1795886885743.jpg';
import homeRepairImg from '../assets/images/service_home_repair_1795886885973.jpg';

export const DEMO_IMAGES = {
  groceries: groceriesFreshImg,
  food: foodBiryaniImg,
  pharmacy: pharmacyCareImg,
  electronics: electronicsGearImg,
  heroDelivery: heroDeliveryImg,
  kurta: cottonKurtaImg,
  toolkit: electricalToolkitImg,
  serum: facialSerumImg,
  bouquet: lilyBouquetImg,
  homeRepair: homeRepairImg,
} as const;

const LEGACY_PATH_MAP: Record<string, string> = {
  '/src/assets/images/cat_groceries_fresh_1795552827026.jpg': groceriesFreshImg,
  '/src/assets/images/cat_food_biryani_1795552827950.jpg': foodBiryaniImg,
  '/src/assets/images/cat_pharmacy_care_1795552828502.jpg': pharmacyCareImg,
  '/src/assets/images/cat_electronics_gear_1795552828733.jpg': electronicsGearImg,
  '/src/assets/images/dropr_hero_delivery_1795552828190.jpg': heroDeliveryImg,
  '/src/assets/images/product_cotton_kurta_1795886884451.jpg': cottonKurtaImg,
  '/src/assets/images/product_electrical_toolkit_1795886885210.jpg': electricalToolkitImg,
  '/src/assets/images/product_facial_serum_1795886884384.jpg': facialSerumImg,
  '/src/assets/images/product_lily_bouquet_1795886885743.jpg': lilyBouquetImg,
  '/src/assets/images/service_home_repair_1795886885973.jpg': homeRepairImg,
};

const CATEGORY_FALLBACK_IMAGE: Record<string, string> = {
  groceries: groceriesFreshImg,
  food: foodBiryaniImg,
  pharmacy: pharmacyCareImg,
  electronics: electronicsGearImg,
  fashion: cottonKurtaImg,
  beauty: facialSerumImg,
  home_living: homeRepairImg,
  hardware: electricalToolkitImg,
  gifts: lilyBouquetImg,
  stationery: cottonKurtaImg,
  baby: pharmacyCareImg,
  pet: groceriesFreshImg,
  auto: electricalToolkitImg,
};

export function resolveDemoImage(src?: string, category?: string): string | undefined {
  if (src) {
    const trimmed = src.trim();
    if (trimmed in LEGACY_PATH_MAP) {
      return LEGACY_PATH_MAP[trimmed];
    }
    // Strip legacy unbundled /src/assets/ prefix if stored from earlier versions
    if (trimmed.startsWith('/src/assets/images/')) {
      const fileName = trimmed.split('/').pop() || '';
      const matched = Object.entries(LEGACY_PATH_MAP).find(([k]) => k.endsWith(fileName));
      if (matched) return matched[1];
    }
    return trimmed;
  }
  if (category && category in CATEGORY_FALLBACK_IMAGE) {
    return CATEGORY_FALLBACK_IMAGE[category];
  }
  return undefined;
}
