# Plan d'implémentation — Réorganisation de l'Accueil & Navigation par Univers (Option 3)

| Champ | Valeur |
|---|---|
| Projet | ToyVerse (Jouetopia) |
| Document source | `docs/Cahier-des-charges-Reorganisation-Accueil-Licences-Themes.md` |
| Option retenue | Option 3 — Le Mix progressif |
| Fonctionnalités retenues | §6.1 (Licence vs Franchise), §6.3 (Raccourcis épinglés), §6.4 (Recherche enrichie), §6.5 (Stats par univers), §6.6 (Personnalisation visuelle) |
| Fonctionnalités écartées | Option 1 (Tout licence), §6.2 (Mosaïque photo automatique 2×2) |
| Date | Décembre 2026 |

---

## Clarification UX : « Pourquoi des onglets ? » (et choix retenu)

Dans la réflexion initiale (§3.3 et §5), l'idée des sous-onglets (`Tous | Lego | Figurine | Funko Pop`) permettait de filtrer rapidement les types de jouets à l'intérieur d'un univers sans recharger la page.

En pratique, empiler **deux barres d'onglets** (`Tous | Lego | Figurine` + `Collection | Wishlist | New`) surcharge le haut de page sur mobile et tablette. Le plan retient donc une ergonomie plus légère :
- **Une seule barre d'onglets principale** : `Collection | Wishlist | New` (identique aux pages de thèmes).
- **Des pilules de filtre par thème** compactes juste en dessous : ex. `Tous (42)` · `Lego (24)` · `Funko Pop (12)` · `Figurine (6)` (affichant uniquement les thèmes présents dans cet univers).

---

## Architecture cible (sans casser `themes` ni `profile_id`)

La table `themes` reste le conteneur technique qui porte `profile_id` (le profil de formulaire utilisé par `ToyForm`, `ToyCard` et `toyCompleteness`). La vue **Univers** est une couche d'agrégation et de présentation construite par-dessus.

### Règle de regroupement Licence vs Franchise (§6.1)
1. **Mode « Franchises en priorité » (par défaut)** : un jouet est rattaché à sa **Franchise** (ex. *Star Wars*, *Marvel*, *Toy Story*), et à défaut de franchise à sa **Licence** (ex. *Disney*).
2. **Mode « Regroupement par Licence parente » (optionnel)** : affiche la **Licence** en carte principale (ex. *Disney*) avec ses franchises associées en sous-filtres à l'intérieur.
3. **Jouets sans univers** (*Lego City*, *Plus Plus*, *Souvenirs*, *Puzzles génériques*) : accessibles via la vue **Par thèmes** ou regroupés proprement dans une section **« Thèmes sans univers »** qui renvoie vers chaque thème d'origine (pas de gros bac « Sans licence »).

---

## Découpage en 4 lots d'implémentation

### Lot 1 — Accueil (`/home`) : bascule Par thèmes / Par univers + cartes épurées + raccourcis épinglés (§3.3, §6.1, §6.3)

**Objectif** : permettre de basculer entre la vue par thèmes et la vue par univers en 1 clic sur `/home`, et d'épingler des raccourcis favoris.

- **Chargement serveur (`app/(protected)/home/page.tsx`)**
  - Résoudre les entités `franchises` et `licenses` référencées par les jouets de l'utilisateur (via `createSupabaseAdmin()` ou un helper serveur dédié) pour calculer les univers et leurs compteurs (`total`, `exposed`, `wishlist`, `incomplete`, thèmes présents).
  - Lire les préférences utilisateur dans `user.user_metadata` (`home_view_mode`, `universe_grouping_mode`, `pinned_shortcuts`).
- **Utilitaire d'agrégation (`utils/universeCatalog.ts`)**
  - Construire la liste des univers selon le mode (`franchise_first` ou `license_group`), **sans mosaïque photo automatique** (§6.2).
  - Isoler les thèmes dont les jouets n'ont ni franchise ni licence pour la section *« Thèmes sans univers »*.
- **Interface d'accueil (`app/(protected)/home/HomePageClient.tsx`, `components/theme/UniverseCard.tsx`)**
  - Section **« Mes raccourcis épinglés »** (§6.3) : tuiles directes à 1 clic (ex. *Lego Star Wars*, *Wishlist Marvel*, *New Funko Pop*) avec ajout/suppression d'épingle.
  - Sélecteur segmenté **Par thèmes** | **Par univers** au-dessus de la grille, plus un interrupteur discret `Franchises / Licences` (§6.1) lorsque `Par univers` est actif.
  - Carte Univers épurée (`UniverseCard`) : image personnalisée si renseignée (sinon icône/badge + couleur d'accent), nom de l'univers, compteur de jouets et pastilles des thèmes présents (`Lego · Funko Pop`).
  - Bloc **« Thèmes sans univers »** en bas de la grille `Par univers`.
- **Persistance des préférences (`app/actions/preferences.ts` ou `app/actions/actions.ts`)**
  - Server Action pour enregistrer `home_view_mode`, `universe_grouping_mode` et `pinned_shortcuts` dans `user_metadata` Supabase.

---

### Lot 2 — Page Univers (`/univers/[slug]`) + stats + personnalisation visuelle + ajout `+` contextuel (§5, §6.5, §6.6)

**Objectif** : proposer une page dédiée pour chaque univers, avec statistiques, personnalisation visuelle et ajout pré-rempli.

- **Route & vue Univers (`app/(protected)/univers/[slug]/page.tsx`, `components/toyGrid/UniversePageClient.tsx`)**
  - Réutiliser `hooks/toys/useGlobalToys.ts` et `utils/toyCompleteness.ts`.
  - **En-tête & personnalisation visuelle (§6.6)** : couleur d'accent / halo subtil par univers (configurable, avec palette dérivée par défaut).
  - **Barre de statistiques & complétion (§6.5)** :
    - Total de jouets, taux d'exposition (`X % exposés`), barre de répartition par thème (`57 % Lego · 28 % Pop · 15 % Figurine`).
    - Lien direct vers les fiches à compléter de cet univers (`?tab=new&scope=incomplete`).
  - **Navigation interne** :
    - Onglets principaux : `Collection | Wishlist | New` (avec `Tout / Récents / À compléter` et `7j / 14j / 30j`).
    - Pilules de filtre par thème présent dans l'univers (`Tous`, `Lego`, `Funko Pop`, `Figurine`…).
    - Bouton **« Épingler sur l'accueil »** (ajoute l'univers ou la combinaison `Univers + Thème` aux raccourcis épinglés).
- **Ajout contextuel (`+`) et pré-remplissage (`components/toys/ToyModal.tsx`, `hooks/toys/useToyModal.ts`)**
  - Si un filtre thème précis est actif (ex. `Lego`) : ouvre `ToyModal` directement sur ce thème avec la franchise/licence de l'univers pré-remplie.
  - Si le filtre est sur `Tous` : ouvre une mini-modale de choix rapide du thème cible (`Lego`, `Figurine`, `Funko Pop`…), puis ouvre `ToyModal` pré-rempli.
  - Ajouter une prop optionnelle `initialPrefill?: { franchise?: SmartSelectItem; license?: SmartSelectItem }` utilisée uniquement en mode création.

---

### Lot 3 — Recherche globale enrichie dans `SearchBar` (§6.4)

**Objectif** : proposer les univers correspondants directement dans la barre de recherche (desktop et mobile).

- **Recherche d'univers (`hooks/useSearchWithHistory.ts`, endpoint optionnel `app/api/referential/explore-search/route.ts`)**
  - Lors d'une recherche (`>= 2` caractères), interroger les franchises et licences correspondantes en parallèle de la recherche de jouets.
- **Affichage dans les résultats (`components/search/SearchBarDropdown.tsx`, `components/search/SearchOverlay.tsx`)**
  - Afficher tout en haut une section **« Univers correspondants »** (ex. `Franchise · Star Wars →`) redirigeant vers `/univers/[slug]`, juste au-dessus des résultats jouets individuels.

---

### Lot 4 — Personnalisation légère des Licences & Franchises (§6.6)

**Objectif** : permettre à l'utilisateur d'associer une couleur d'accent (et une image optionnelle, sans mosaïque auto) à ses franchises/licences.

- **Évolution schéma (optionnelle)**
  - Colonnes `accent_color` et `image_url` sur `franchises` et `licenses` (avec palette automatique dérivée du slug/nom tant que les colonnes ne sont pas ajoutées en base).
- **Interface de réglage**
  - Bouton discret « Personnaliser » dans l'en-tête de `/univers/[slug]` et/ou dans `app/(protected)/admin/referential/[entity]/ReferentialPageClient.tsx` pour choisir la couleur d'accent ou une image de bannière.

---

## Checklist de vérification

1. **Typage & build**
   - `node .\node_modules\typescript\bin\tsc --noEmit`
   - `npm run build` (ESLint + TypeScript + routes Next.js).
2. **Tests manuels clés**
   - `/home` : bascule `Par thèmes` ↔ `Par univers`, persistance après rechargement, affichage des thèmes sans univers (*Plus Plus*, *Souvenirs*), ajout/suppression de raccourcis épinglés.
   - `/univers/[slug]` : filtrage par pilules de thème + onglets `Collection | Wishlist | New`, calcul des stats, ajout `+` avec pré-remplissage dans `ToyModal`.
   - `SearchBar` (desktop + overlay mobile) : apparition de la section « Univers correspondants » pour une franchise ou licence.
