import type { Toy } from "@/types/theme"
import type { QuickToggleField } from "@/hooks/toys/useQuickToyUpdate"
import type { NewTabScope } from "@/utils/toyCompleteness"

export type EmptyContext = {
  mode: "collection" | "wishlist" | "new"
  recentDays?: number
  newScope?: NewTabScope
  onExpandTo30Days?: () => void
}

export interface ToyGridProps {
  toys: Toy[]
  toyImageUrls: Record<string, string | null>
  onEditToy: (toy: Toy) => void
  onDeleteToy: (toyId: string) => void
  onToggleToyField?: (toy: Toy, field: QuickToggleField) => void
  updatingToyIds?: Record<string, boolean>
  missingFieldsByToyId?: Record<string, string[]>
  searchResults?: (Toy & { theme_name: string })[]
  isSearchActive?: boolean
  isLoading?: boolean
  isFiltered?: boolean
  onResetFilters?: () => void
  onClearSearch?: () => void
  currentThemeName?: string
  currentUserId?: string
  emptyContext?: EmptyContext
}

export interface ToyImageProps {
  toy: Toy
  toyImageUrls: Record<string, string | null>
  currentUserId?: string
}

export interface ToyCardProps {
  toy: Toy & { theme_name?: string }
  toyImageUrls: Record<string, string | null>
  currentUserId?: string
  onEditToy: (toy: Toy) => void
  onDeleteToy: (toyId: string) => void
  onToggleToyField?: (toy: Toy, field: QuickToggleField) => void
  isUpdating?: boolean
  missingFields?: string[]
  onViewDetails?: () => void
  isFromDifferentTheme?: boolean
  /** Fallback si toy.theme_name est absent */
  themeName?: string
}

export interface ThemeBannerProps {
  isFromDifferentTheme: boolean
  themeName?: string
  onClearSearch?: () => void
}

export interface EmptyStateProps {
  isSearchActive: boolean
  onClearSearch?: () => void
}