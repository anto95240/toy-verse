export interface FilterCounts {
  categories: Record<string, number>;
  subcategories?: Record<string, number>;
  studios: Record<string, number>;
  locations?: Record<string, number>;
  nbPiecesRanges: Record<string, number>;
  exposed: Record<string, number>;
  soon: Record<string, number>;
  releaseYears: Record<string, number>;
  giftOccasions: Record<string, number>;
  giftYears: Record<string, number>;
  totalToys?: number;
}

export interface Filters {
  categories: string[];
  subcategories: string[];
  studios: string[];
  locations: string[];
  nbPiecesRange: string;
  isExposed: boolean | null;
  isSoon: boolean | null;
  releaseYear: string;
  /** noel | anniversaire | avent, ou vide */
  giftOccasion: string;
  /** Année de l'occasion, ou vide */
  giftYear: string;
  /** Uniquement les jouets sans franchise / univers */
  withoutUniverse?: boolean;
}

export interface FilterSidebarProps {
  categories: string[];
  subcategories?: string[];
  studios: string[];
  locations?: string[];
  releaseYears: string[];
  giftYears?: string[];
  filters: Filters;
  filterCounts: FilterCounts;
  onToggleCategory: (category: string) => void;
  onToggleSubcategory?: (subcategory: string) => void;
  onToggleStudio: (studio: string) => void;
  onToggleLocation?: (location: string) => void;
  onNbPiecesChange: (range: string) => void;
  onExposedChange: (value: boolean | null) => void;
  onSoonChange: (value: boolean | null) => void;
  onReleaseYearChange: (year: string) => void;
  onGiftOccasionChange?: (occasion: string) => void;
  onGiftYearChange?: (year: string) => void;
  onWithoutUniverseChange?: (value: boolean) => void;
  onResetFilters: () => void;
  onClearSearch?: () => void;
  isSearchActive?: boolean;
  className?: string;
  isMobile?: boolean;
  onClose?: () => void;
  filteredCount?: number;
  /** Profil de thème pour adapter les filtres visibles */
  themeProfileId?: string | null;
  themeName?: string | null;
}

export interface FilterContentProps
  extends Omit<FilterSidebarProps, "className"> {}

export interface BaseFilterProps {
  title: string;
  icon?: string;
  colorScheme: "blue" | "green" | "purple" | "orange" | "red" | "indigo";
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export interface MultiSelectFilterProps extends BaseFilterProps {
  items: string[];
  selectedItems: string[];
  onToggleItem: (item: string) => void;
  filterCounts: Record<string, number>;
  searchable?: boolean;
  maxDisplayed?: number;
}

export interface SingleSelectFilterProps extends BaseFilterProps {
  options: Array<{ value: string; label: string }>;
  selectedValue: string;
  onValueChange: (value: string) => void;
  filterCounts: Record<string, number>;
}

export interface BooleanFilterProps extends BaseFilterProps {
  options: Array<{ value: boolean | null; label: string }>;
  selectedValue: boolean | null;
  onValueChange: (value: boolean | null) => void;
  filterCounts: Record<string, number>;
}