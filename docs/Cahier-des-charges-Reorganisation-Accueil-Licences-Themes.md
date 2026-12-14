# Cahier des charges — Réorganisation de l'Accueil & Navigation par Licences / Thèmes

| Champ | Valeur |
|---|---|
| Projet | ToyVerse (Jouetopia) |
| Type de document | Étude produit & pistes d'évolution (hors code) |
| Date | Décembre 2026 |
| Statut | Brouillon de réflexion — à reprendre ultérieurement |

---

## Sommaire

1. Contexte et constat actuel
2. Enjeu architectural clé : dissocier « formulaire » et « navigation »
3. Étude détaillée des 3 options
   - 3.1 Option 1 — Nouvelle vue uniquement par Licence / Franchise
   - 3.2 Option 2 — Bascule explicite Ancienne vue / Nouvelle vue (préférence utilisateur)
   - 3.3 Option 3 — Le Mix progressif (vue double + sous-onglets + ajout contextuel)
4. Tableau comparatif des 3 options
5. Parcours détaillé d'une page « Licence / Univers » (cible recommandée)
6. Idées complémentaires pour enrichir l'expérience
7. Base déjà existante réutilisable dans le projet
8. Pistes de découpage pour la suite (V1 → V3)

---

## 1. Contexte et constat actuel

Aujourd'hui dans ToyVerse :

- **La page d'accueil (`/home`)** affiche les **Thèmes** créés par l'utilisateur (`Lego`, `Figurine`, `Funko Pop`, `Puzzle`, `Plus Plus`, `Souvenir`, etc.) ainsi que trois accès transverses (`New & à compléter`, `Wishlist globale`, `Explorer par univers`).
- **Chaque Thème (`/[themeSlug]`)** regroupe les jouets d'un même type et pilote :
  - le **profil de formulaire** (`profile_id` → champs affichés, masqués, labels, catégories suggérées),
  - les **filtres latéraux** adaptés (nombre de pièces, studio, lieu, année, occasion…),
  - les onglets **Collection | Wishlist | New**.
- **Les entités transversales V2 (`franchises`, `licenses`, `studios`, `characters`, `locations`)** existent déjà sur les fiches jouets et sont consultables via `/toys/explore`, mais ne structurent pas encore l'entrée principale de la collection.

### Ce qui manque à l'usage

Lorsqu'une collection grandit à travers plusieurs types de jouets, le collectionneur raisonne souvent **par univers / licence** avant de raisonner par fabricant ou format :

- *« Je veux voir tout ce que j'ai en **Star Wars** (Lego + Funko Pop + Figurines) »*
- *« Je veux voir tout ce que j'ai en **Marvel** ou **Disney**, puis filtrer uniquement les **Lego** ou **Tout voir** »*

---

## 2. Enjeu architectural clé : dissocier « formulaire » et « navigation »

Dans la base actuelle, la table `themes` joue un rôle critique : c'est elle qui porte `profile_id` (le profil de type de jouet qui indique à `ToyForm`, `ToyCard` et `toyCompleteness` quels champs sont pertinents ou masqués).

> **Principe fondamental :**
> Quelle que soit l'option choisie sur l'interface, **`themes` doit rester le conteneur technique des jouets** (pour ne pas casser les formulaires dynamiques ni les profils existants).
> La vue par **Licence / Franchise** doit être une **couche de présentation et d'agrégation** calculée à partir des données V2 (`license_ids`, `franchise_ids`) et des thèmes existants.

---

## 3. Étude détaillée des 3 options

### 3.1 Option 1 — Nouvelle vue uniquement par Licence / Franchise  - NON

#### Principe
La page `/home` ne liste plus `Lego`, `Figurine`, `Funko Pop` en premier plan, mais affiche directement les **Licences / Univers** (*Star Wars*, *Marvel*, *Disney*, *Harry Potter*…).
En cliquant sur une carte (ex : `Star Wars`), on arrive sur une page dédiée proposant des onglets par thème présent dans cette licence : `Tous` | `Lego` | `Funko Pop` | `Figurine`…

#### Ce que ça implique concrètement
- Regrouper automatiquement les jouets selon `licenses` et/ou `franchises` (avec une règle claire de priorité pour éviter les doublons entre licence *Disney* et franchise *Star Wars*).
- Gérer une carte spéciale **« Sans licence / Hors univers »** pour tous les jouets qui n'en ont pas (*Lego City*, *Technic*, *Plus Plus*, *Puzzles paysage*, *Souvenirs de voyage*).
- Conserver un accès secondaire vers l'ajout dans un thème précis (sinon impossible de savoir quel formulaire ouvrir lors d'un `+`).

#### Avantages
- Expérience ultra immersive pour les collections orientées pop-culture.
- Page d'accueil très visuelle (affiches/logos d'univers).

#### Limites & risques
- **Trop de jouets orphelins** : tous les thèmes non licenciés (*Plus Plus*, *Souvenirs*, *Lego City/Creator/Architecture*, *Puzzles génériques*) tombent dans un bac « Sans licence » peu lisible.
- **Perturbation des habitudes** pour les utilisateurs qui gèrent leur rangement ou leurs achats par gamme (*« je complète mes Lego »*).
- **Complexité à l'ajout** : cliquer sur `+` depuis l'accueil oblige systématiquement à choisir d'abord le type de jouet (`Lego` vs `Figurine`).

---

### 3.2 Option 2 — Bascule explicite Ancienne vue / Nouvelle vue (préférence utilisateur)

#### Principe
L'utilisateur dispose d'un sélecteur clair (sur `/home` et/ou mémorisé dans ses préférences de profil `user_metadata`) entre :
- **Ancienne vue (Classique)** : regroupement par Thèmes actuels (*Lego*, *Figurine*, *Funko Pop*, *Plus Plus*…).
- **Nouvelle vue (Univers / Licences)** : regroupement par Licences / Franchises, avec sous-onglets par thème à l'intérieur.

#### Ce que ça implique concrètement
- En haut de `/home` (ou dans `/profile` → *Collection & Préférences*), un interrupteur `Vue classique (Thèmes)` / `Vue Univers (Licences)`.
- Sauvegarde du choix (en `localStorage` + `user.user_metadata` pour synchroniser entre PC, tablette et mobile).
- Les deux vues pointent vers les mêmes jouets et les mêmes formulaires.

#### Avantages
- **Zéro casse, zéro régression** : l'ancien fonctionnement reste disponible à 100 %.
- **Transition douce** : permet de tester la nouvelle vue en conditions réelles et d'ajuster sans bloquer l'utilisation quotidienne.
- Personnalisable par appareil ou par compte.

#### Limites
- Maintenir deux présentations différentes de `/home` (même si les cartes partagent les mêmes composants).
- Le basculement manuel reste nécessaire si l'on veut jongler souvent entre « mes Lego » et « mon Star Wars ».

---

### 3.3 Option 3 — Le Mix progressif (recommandé) - OUI

#### Principe
Associer le meilleur des deux mondes sans dupliquer les données :
1. **Un sélecteur rapide directement sur `/home`** (style onglets segmentés, mémorisé) :
   - **Par thèmes** *(actuel)* : `Lego`, `Figurine`, `Funko Pop`, `Plus Plus`…
   - **Par univers** *(nouveau)* : `Star Wars`, `Marvel`, `Harry Potter`, `Disney`… + une section **« Thèmes sans univers »** (qui renvoie vers *Plus Plus*, *Souvenirs*, etc. au lieu d'un tas unique « Sans licence »).
2. **Une vue hybride optionnelle « Épinglés / Favoris »** : possibilité d'épingler ses univers ou thèmes préférés tout en haut de `/home`.
3. **À l'intérieur de chaque Univers**, des **sous-onglets dynamiques par thème** : `Tous` | `Lego` | `Figurine` | `Funko Pop`… + `Collection` / `Wishlist` / `New`. - pourquoi des onglets ?
4. **Ajout contextuel intelligent (`+`)** :
   - Depuis un thème (`Lego`) : fonctionne exactement comme aujourd'hui.
   - Depuis un univers (`Star Wars`) : une mini-modale demande juste le thème cible (*Lego*, *Figurine*, *Funko Pop*…), puis ouvre `ToyForm` avec la franchise/licence `Star Wars` déjà pré-remplie.
   - Depuis un sous-onglet précis (`Star Wars > Lego`) : ouvre directement `ToyForm` sur le thème `Lego` avec `Star Wars` pré-rempli.

#### Avantages
- **Aucun angle mort** : les jouets sans licence restent rangés proprement dans leurs thèmes d'origine.
- **Usage ultra rapide** : 1 clic sur `/home` pour passer de « vue fabricant/type » à « vue univers ».
- **S'appuie directement sur les briques déjà en place** (`/toys/explore`, `ToyModal`, `ThemeProfile`).

#### Limites
- Demande de bien clarifier la différence entre **Licence** (ex : *Disney* / *Lucasfilm*) et **Franchise** (ex : *Star Wars* / *Toy Story*) pour regrouper au bon niveau.

---

## 4. Tableau comparatif des 3 options

| Critère | Option 1 (Tout Licence) | Option 2 (Bascule Ancien/Nouveau) | Option 3 (Mix progressif) |
|---|---|---|---|
| Risque de régression | Élevé | Nul | Nul |
| Gestion des jouets sans licence (*Plus Plus*, *City*, *Souvenirs*) | Faible (gros bac « Autres ») | Moyenne (retour à l'ancienne vue) | Excellente (section dédiée par thème) |
| Fluidité d'ajout (`+`) | Moyenne (étape en plus partout) | Bonne | Optimale (pré-remplissage contextuel) |
| Effort de développement | Moyen à élevé | Moyen | Progressif (par lots) |
| Évolutivité (épinglage, covers, stats) | Moyenne | Bonne | Très élevée |

---

## 5. Parcours détaillé d'une page « Licence / Univers »

Si l'on retient l'Option 2 ou l'Option 3, voici à quoi ressemblerait une page dédiée `/univers/[slug]` (évolution de `/toys/explore`) :

1. **En-tête immersif de l'univers** :
   - Image / bannière personnalisable de l'univers (ou mosaïque automatique des photos de jouets de cet univers si aucune image n'est définie).
   - Compteur global : `42 jouets` · `36 en collection` · `6 en wishlist` · `18 exposés`.
2. **Rangée 1 — Onglets par Thème (dynamiques)** :
   - `Tous (42)` | `Lego (24)` | `Funko Pop (12)` | `Figurine (6)` *(n'affiche que les thèmes ayant au moins 1 jouet dans cet univers)*.
3. **Rangée 2 — Onglets d'état (comme aujourd'hui)** :
   - `Collection` | `Wishlist` | `New` (avec `Tout / Récents / À compléter` et `7j / 14j / 30j`).
4. **Filtres transverses** :
   - Par personnage (ex : *Dark Vador*, *Mandalorian*), par studio, par année de sortie, par exposition.
5. **Bouton `+` intelligent** :
   - Si on est sur `Tous` → sélecteur rapide du thème cible + pré-remplissage de l'univers.
   - Si on est sur l'onglet `Lego` → ouverture directe du formulaire Lego avec l'univers déjà sélectionné.

---

## 6. Idées complémentaires pour enrichir l'expérience

### 6.1 Clarification Licence vs Franchise dans l'affichage « Univers » - oui dans option 3
Pour éviter d'avoir à la fois une carte *Disney* et une carte *Star Wars* qui se marchent dessus, ou au contraire de perdre des sous-univers :
- **Choix configurable** dans l'affichage Univers : regrouper par **Franchise** en priorité (plus parlant pour un collectionneur : *Star Wars*, *Marvel*, *Toy Story*, *Harry Potter*), avec fallback sur **Licence** si aucune franchise n'est renseignée, **ou** afficher un regroupement hiérarchique (**Licence parent** → *Disney* contenant *Pixar / Toy Story*, *Star Wars*, *Marvel*). 

### 6.2 Cartes visuelles automatiques (sans avoir à uploader d'image de couverture) - non
- Si une licence/franchise n'a pas d'image dédiée en base, la carte sur `/home` peut afficher automatiquement une **mini-grille 2×2 des 4 dernières photos de jouets** de cet univers, accompagnée des **pastilles de thèmes** (`Lego`, `Pop`, `Figurine`) et du ratio `exposés / total`. 

### 6.3 Raccourcis et épinglage (« Mes raccourcis d'accueil ») - oui dans option 3
- Permettre d'épingler sur `/home` ses **vues favorites** (par ex. *Lego Star Wars*, *Funko Pop Marvel*, *Wishlist Noël*), en combinant un thème + une franchise dans une tuile directe à 1 clic. 

### 6.4 Recherche globale enrichie dans la barre de recherche - oui dans option 3
- Aujourd'hui, la barre de recherche cherche dans `nom`, `categorie` et `numero`.
- En tapant `"Star Wars"` ou `"Disney"`, la liste déroulante pourrait proposer tout en haut une section **« Univers correspondants »** (ex. *Franchise : Star Wars (42 jouets) →*) en plus des résultats jouets individuels.

### 6.5 Statistiques et complétion par Univers - oui dans option 3
- Dans `/profile` ou en haut de chaque univers :
  - Taux d'exposition par univers (*ex : « 72 % de vos jouets Star Wars sont exposés »*).
  - Répartition par type (*ex : camembert ou barre segmentée : 57 % Lego, 28 % Funko Pop, 15 % Figurines*).
  - Fiches à compléter dans cet univers (lien direct vers `tab=new&scope=incomplete`).

### 6.6 Personnalisation visuelle liée à l'univers - oui dans option 3
- Rejoindre les idées du document `themes_cahier_des_charges.md` : attribuer éventuellement une couleur d'accent ou un fond subtil par univers (ex : halo ambre/or pour *Harry Potter*, bleu néon/rouge pour *Star Wars*, rouge/or pour *Marvel*).

---

## 7. Base déjà existante réutilisable dans le projet

Plusieurs briques mises en place sont directement réutilisables sans tout réécrire :

- **Référentiels V2** : tables `licenses`, `franchises`, `studios`, `categories_v2`, `characters`, `locations` + API `/api/referential/resolve` et `/api/referential/search`.
- **Hook global** : `hooks/toys/useGlobalToys.ts` (chargement multi-thèmes, résolution V2, images signées, bascules rapides `Exposé`/`Wishlist`, édition/suppression).
- **Exploration & filtrage par entité** : `utils/toyExplore.ts` (`collectExploreEntities`, `toyMatchesExploreEntity`, `buildExploreUrl`) et `components/toyGrid/ExploreToysView.tsx` (`/toys/explore`).
- **Onglet `New` et complétude dynamique** : `utils/toyCompleteness.ts` (détection des champs manquants selon le profil du thème).
- **Navigation tablette & mobile** : `components/layout/BottomNav.tsx` et tiroir rapide déjà extensibles.

---

## 8. Pistes de découpage pour la suite (V1 → V3)

Pour avancer sereinement sans tout bouleverser d'un coup :

1. **V1 — Bascule légère sur `/home` (Option 2/3)**
   - Ajouter le sélecteur **Par thèmes** | **Par univers** sur `/home` (sauvegardé en préférence).
   - Générer les cartes Univers depuis les données existantes (`franchises` / `licenses`) + section *Thèmes sans univers* pour les jouets non licenciés.
   - Rediriger le clic vers `/toys/explore?entity=...` déjà enrichi avec les onglets par thème (`Tous | Lego | Figurine | …`).
2. **V2 — Page Univers dédiée & ajout pré-rempli**
   - Créer la route dédiée `/univers/[slug]` avec bannière, compteurs (`Collection`, `Wishlist`, `Exposés`), sous-onglets par thème et onglets `Collection | Wishlist | New`.
   - Ajouter le bouton `+` contextuel avec choix du thème cible et pré-remplissage automatique de la franchise/licence dans `ToyModal`.
3. **V3 — Personnalisation & recherche unifiée**
   - Ajouter une image de couverture optionnelle sur les franchises/licences (avec fallback mosaïque 4 photos).
   - Ajouter les suggestions d'univers directement dans `SearchBar` et permettre d'épingler des combinaisons favorites sur `/home`.
