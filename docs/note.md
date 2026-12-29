Analyzed note.md:L1-9
Analyzed ToyForm.tsx:L250-350
Analyzed universeCatalog.ts:L1-150
Used tool: read_file
Analyzed ToyForm.tsx:L420-520
Analyzed HomePageClient.tsx:L320-421
Analyzed universeCatalog.ts:L151-250

Voici les réponses concrètes en français clair (sans jargon) :

---

### 1. Faut-il remodifier tous les jouets un par un ?

**Non.** Justement pour éviter d'éditer vos ~44 jouets Disney (et les autres) fiche par fiche, j'ai ajouté un outil de **reclassement en masse** dans l'admin.

Vous n'avez à utiliser **`Modifier`** sur un jouet individuel que si vous voulez lui rajouter un *vrai* format physique (ex. `Mini figurine`, `Statuette`) ou remplir un jouet qui n'avait aucune info du tout.

---

### 2. Comment faire concrètement dans l'interface ? (en 2 étapes)

Ouvrez l'administration via l'icône **puzzle** dans la barre du haut (ou allez directement sur `/admin/referential/category` et `/admin/referential/franchise`) :

#### Étape A — Transformer vos anciens « films en sous-catégorie » d'un seul coup (`/admin/referential/category`)
1. Dans la liste des catégories, chaque ligne affiche maintenant le nombre de jouets (`X jouet(s)`).
2. Repérez vos anciens films (`Toy Story`, `Winnie l'ourson`, `Stitch`, `101 Damaltians`, `Zootopie`, `Vaiana`, etc.) et cliquez sur le bouton bleu    **Reclasser** ([CategoryReclassifyModal.tsx](file:///c:/ANTOINE/GITHUB/toy-verse/components/admin/CategoryReclassifyModal.tsx)).
3. Dans la fenêtre qui s'ouvre :
   - **Déplacer vers « Film / Série / Sous-univers »** est coché par défaut : vous pouvez même corriger la faute d'orthographe au passage (ex. `101 Damaltians` → `101 Dalmatiens`).
   - **Associer aussi à un « Univers / Franchise »** (optionnel) : utile uniquement si vous voulez *en plus* créer/lier une sous-franchise (ex. `Toy Story` rattaché au parent `Disney`), **sans effacer** `Disney` déjà présent sur le jouet.
   - Gardez **Retirer « … » des jouets** et **Archiver** cochés.
4. Cliquez sur **Appliquer** : l'action [reclassifyCategoryToToys](file:///c:/ANTOINE/GITHUB/toy-verse/app/actions/referential.ts#L244-L360) met à jour tous les jouets concernés en une seule fois.

#### Étape B — Regrouper vos grands univers (`/admin/referential/franchise`)
1. Sur `/admin/referential/franchise`, cliquez sur **✏️** sur une sous-franchise (ex. `Pixar`, `Cars`, `Batman`, `How to Train Your Dragon`).
2. Choisissez son **Parent** (ex. `Pixar` → `Disney`, `Cars` → `Pixar`, `Batman` → `DC Comics`, `How to Train Your Dragon` → `DreamWorks`), puis cliquez sur **Enregistrer**.
3. Dès qu'au moins un parent est défini, le sélecteur **`Franchises | Univers parents`** apparaît automatiquement sur `/home` dans **Par univers** ([HomePageClient.tsx](file:///c:/ANTOINE/GITHUB/toy-verse/app/(protected)/home/HomePageClient.tsx#L254-L280)) :
   - **Franchises** affiche les sous-univers séparément (`Pixar`, `Cars`, `Batman`…), sans compter en double un jouet qui porterait à la fois le parent et l'enfant ([universeCatalog.ts](file:///c:/ANTOINE/GITHUB/toy-verse/utils/universeCatalog.ts#L101-L119)).
   - **Univers parents** regroupe tout sous l'univers racine (`Disney` inclut alors `Disney` + `Pixar` + `Cars`).

---

### 3. Comment gérer tout ça dans la fenêtre d'édition d'un jouet (`Ajouter` / `Modifier`) ?

Dans [ToyForm.tsx](file:///c:/ANTOINE/GITHUB/toy-verse/components/toys/ToyForm.tsx#L298-L327), les rôles sont maintenant bien séparés :

| Champ dans le formulaire | À quoi il sert | Exemple pour *Buzz l'éclair planant* |
|---|---|---|
| **Univers / Franchise(s)** | Le(s) grand(s) univers ou licence(s) (**choix multiple** possible) | `Disney` *(ou `Disney` + `Pixar`)* |
| **Film / Série / Sous-univers** | Le film, dessin animé ou série exact(e) | `Toy Story` |
| **Format / Type** *(ex-Type de figurine)* | Le format physique du jouet | `Statuette` / `Standard` *(ou vide)* |

*(Si `Film / Série / Sous-univers` ou `Format / Type` est caché dans « Plus de détails » pour un thème donné, vous pouvez remonter le champ dans les champs principaux depuis `/profile/type-toy`.)*

---

### 4. À propos du sélecteur `Franchises | Univers | Film` sur `/home`

Aujourd'hui sur `/home`, il n'y a **que** **`Franchises | Univers parents`** (pas encore de 3ᵉ bouton **`Films`** qui regrouperait les jouets par le champ `Film / Série / Sous-univers`).

Voulez-vous que j'ajoute ce 3ᵉ onglet **`Films / Séries`** sur `/home` (pour obtenir **`Franchises | Univers | Films`** et pouvoir cliquer directement sur *Toy Story*, *Winnie l'ourson*, *Zootopie*, *Vaiana*, etc.) ?