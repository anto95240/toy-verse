export type OrganizeCategoryItem = {
  id: string;
  name: string;
  level: number;
  parentId: string | null;
  parentName: string | null;
  isSubcategory: boolean;
  toyCount: number;
  sampleToys: string[];
  linkedFranchises: Array<{ id: string; name: string }>;
};

export type OrganizeFranchiseItem = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  aliases: string[];
  toyCount: number;
};

export type OrganizeSeriesItem = {
  slug: string;
  name: string;
  toyCount: number;
  sampleToys: string[];
  linkedFranchises: Array<{ id: string; name: string }>;
};

export type MergeHistoryEntry = {
  id: string;
  entityType: "category" | "studio" | "franchise" | "character" | "location";
  sourceId: string;
  sourceName: string;
  targetId: string;
  targetName: string;
  migratedToyIds: string[];
  hadTargetBeforeToyIds: string[];
  createdAt: string;
};

export type SplitToyCandidate = {
  id: string;
  nom: string;
  themeName: string;
};
