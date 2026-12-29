import { ProductColorOption } from '../services/deal.service';

export type VariantCategoryKind =
  | 'footwear'
  | 'clothing'
  | 'electronics'
  | 'gaming'
  | 'beauty_grocery'
  | 'home_appliances'
  | 'general';

export interface CategoryVariantProfile {
  key: VariantCategoryKind;
  defaultExpanded: boolean;
  adminSectionTitle: string;
  adminHint: string;
  adminToggleLabel: string;
  customPlaceholder: string;
  addButtonText: string;
  storefrontLabel: string;
  matrixColumnLabel: string;
  presets: string[];
  colorSectionTitle: string;
  colorPlaceholder: string;
  colorPresets: ProductColorOption[];
}

const STANDARD_COLORS: ProductColorOption[] = [
  { name: 'Black', hex: '#111827' },
  { name: 'White', hex: '#ffffff' },
  { name: 'Navy Blue', hex: '#1e3a8a' },
  { name: 'Royal Blue', hex: '#2563eb' },
  { name: 'Red', hex: '#dc2626' },
  { name: 'Green', hex: '#16a34a' },
  { name: 'Grey', hex: '#94a3b8' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Gold', hex: '#d97706' },
];

const TECH_COLORS: ProductColorOption[] = [
  { name: 'Midnight Black', hex: '#111827' },
  { name: 'Silver', hex: '#cbd5e1' },
  { name: 'Space Grey', hex: '#475569' },
  { name: 'Pearl White', hex: '#ffffff' },
  { name: 'Pacific Blue', hex: '#2563eb' },
  { name: 'Rose Gold', hex: '#e11d48' },
  { name: 'Forest Green', hex: '#15803d' },
  { name: 'Gold', hex: '#d97706' },
];

/**
 * Resolves variant field labels, presets, and default visibility based on the selected product Category.
 */
export function getCategoryVariantProfile(categoryName?: string | null): CategoryVariantProfile {
  const c = (categoryName || '').trim().toLowerCase();

  if (/(shoe|footwear|sneaker|sandal|boot|slipper|chappal|loafer)/.test(c)) {
    return {
      key: 'footwear',
      defaultExpanded: true,
      adminSectionTitle: 'Available Shoe Sizes (UK)',
      adminHint: 'Select available footwear sizes for this pair',
      adminToggleLabel: '+ Add Footwear Sizes',
      customPlaceholder: 'Custom size (e.g. UK 11)',
      addButtonText: '+ Add Size',
      storefrontLabel: 'Select Size (UK)',
      matrixColumnLabel: 'Size',
      presets: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
      colorSectionTitle: 'Available Colours',
      colorPlaceholder: 'Colour name (e.g. Olive Green)',
      colorPresets: STANDARD_COLORS,
    };
  }

  if (/(fashion|cloth|apparel|men|women|kid|shirt|t-shirt|tee|jeans|denim|dress|hoodie|jacket|kurta|saree|ethnic|sportswear)/.test(c)) {
    return {
      key: 'clothing',
      defaultExpanded: true,
      adminSectionTitle: 'Available Sizes',
      adminHint: 'Select clothing sizes available for this deal',
      adminToggleLabel: '+ Add Clothing Sizes',
      customPlaceholder: 'Custom size (e.g. 32, XXL)',
      addButtonText: '+ Add Size',
      storefrontLabel: 'Select Size',
      matrixColumnLabel: 'Size',
      presets: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'],
      colorSectionTitle: 'Available Colours',
      colorPlaceholder: 'Colour name (e.g. Olive Green)',
      colorPresets: STANDARD_COLORS,
    };
  }

  if (/(gaming|console|playstation|xbox|nintendo|esport)/.test(c)) {
    return {
      key: 'gaming',
      defaultExpanded: false,
      adminSectionTitle: 'Storage / Edition Variants',
      adminHint: 'Optional — skip for accessories like headsets or controllers',
      adminToggleLabel: '+ Add Storage / Edition Variants (Optional)',
      customPlaceholder: 'e.g. Digital Edition, 2TB',
      addButtonText: '+ Add Variant',
      storefrontLabel: 'Select Variant',
      matrixColumnLabel: 'Variant',
      presets: ['Standard Edition', 'Digital Edition', '512GB', '1TB', '2TB', 'PS5', 'Xbox', 'PC'],
      colorSectionTitle: 'Available Colours / Finishes',
      colorPlaceholder: 'Finish name (e.g. Matte Black)',
      colorPresets: TECH_COLORS,
    };
  }

  if (/(electronic|mobile|phone|smartphone|laptop|computer|tablet|audio|headphone|earbud|speaker|camera|tv|smart|wearable|watch)/.test(c)) {
    return {
      key: 'electronics',
      defaultExpanded: false,
      adminSectionTitle: 'Storage / RAM / Model Variants',
      adminHint: 'Optional — add storage & RAM combinations (e.g. 128 GB + 8 GB) if applicable',
      adminToggleLabel: '+ Add Storage / Model Variants (Optional)',
      customPlaceholder: 'e.g. 256 GB + 12 GB, 55"',
      addButtonText: '+ Add Variant',
      storefrontLabel: 'Variant',
      matrixColumnLabel: 'Variant',
      presets: ['64 GB + 4 GB', '128 GB + 6 GB', '128 GB + 8 GB', '256 GB + 8 GB', '256 GB + 12 GB', '512 GB + 16 GB', '128GB', '256GB'],
      colorSectionTitle: 'Available Colours / Finishes',
      colorPlaceholder: 'Finish name (e.g. Titanium Silver)',
      colorPresets: TECH_COLORS,
    };
  }

  if (/(beauty|skin|makeup|cosmetic|perfume|fragrance|grocery|food|dining|beverage|health|supplement)/.test(c)) {
    return {
      key: 'beauty_grocery',
      defaultExpanded: false,
      adminSectionTitle: 'Pack Size / Weight / Volume',
      adminHint: 'Optional — add bottle volume, weight, or combo pack sizes if applicable',
      adminToggleLabel: '+ Add Pack Size / Weight (Optional)',
      customPlaceholder: 'e.g. 200ml, 1kg, Pack of 3',
      addButtonText: '+ Add Pack',
      storefrontLabel: 'Select Pack / Volume',
      matrixColumnLabel: 'Pack / Volume',
      presets: ['50ml', '100ml', '250ml', '500ml', '250g', '500g', '1kg', 'Pack of 2'],
      colorSectionTitle: 'Available Shades / Variants (Optional)',
      colorPlaceholder: 'Shade or flavour (e.g. Nude Rose)',
      colorPresets: STANDARD_COLORS,
    };
  }

  if (/(home|kitchen|appliance|furniture|decor|living|fridge|ac|washer)/.test(c)) {
    return {
      key: 'home_appliances',
      defaultExpanded: false,
      adminSectionTitle: 'Capacity / Dimension Variants',
      adminHint: 'Optional — skip if this appliance or home item comes in one configuration',
      adminToggleLabel: '+ Add Capacity / Size Variants (Optional)',
      customPlaceholder: 'e.g. 1.5 Ton, 500L, Queen',
      addButtonText: '+ Add Option',
      storefrontLabel: 'Select Option',
      matrixColumnLabel: 'Option',
      presets: ['Standard', 'Small', 'Medium', 'Large', '1 Ton', '1.5 Ton', '2 Ton'],
      colorSectionTitle: 'Available Colours / Finishes',
      colorPlaceholder: 'Finish name (e.g. Brushed Steel)',
      colorPresets: TECH_COLORS,
    };
  }

  return {
    key: 'general',
    defaultExpanded: false,
    adminSectionTitle: 'Product Variants / Options',
    adminHint: 'Optional — skip if this product has only one standard configuration',
    adminToggleLabel: '+ Add Sizes / Variants (Optional)',
    customPlaceholder: 'e.g. Standard, Large, 256GB',
    addButtonText: '+ Add Option',
    storefrontLabel: 'Select Option',
    matrixColumnLabel: 'Option',
    presets: ['Standard', 'Small', 'Medium', 'Large'],
    colorSectionTitle: 'Available Colours',
    colorPlaceholder: 'Colour name (e.g. Black)',
    colorPresets: STANDARD_COLORS,
  };
}
