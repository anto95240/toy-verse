   # Guide d'organisation : Univers, Franchises, Films & Format / Type

Ce guide résume la règle à 4 niveaux de ToyVerse / Jouetopia et comment organiser votre collection depuis **`/admin/referential/organize`** (qui suit exactement ces **4 onglets**, 1 par type).

---

## 1. La règle complète en 4 niveaux (= les 4 onglets)

| Onglet / Niveau | Rôle | Exemples concrets | Action dans `/admin/referential/organize` |
|---|---|---|---|
| **1. Univers** | Grand studio ou monde principal indépendant | `Disney`, `Pixar`, `Star Wars`, `DC Comics`, `Marvel`, `DreamWorks` | Onglet **1. Univers** (`Univers racine`) |
| **2. Franchises** | Saga ou sous-licence rattachée à un Univers | `Batman` *(→ DC Comics)*, `How to Train Your Dragon` *(→ DreamWorks)*, `The Mandalorian` *(→ Star Wars)* | Onglet **2. Franchises** *(choisir son Univers parent)* |
| **3. Films & Séries** | Titre exact d'un film, dessin animé ou série | Sous `Pixar` : `Cars`, `Toy Story`<br>Sous `Disney` : `Winnie l'ourson`, `Stitch`, `101 Dalmatiens`, `Zootopie`, `Vaiana` | Onglet **3. Films & Séries** *(ou champ `Film / Série` sur le jouet)* |
| **4. Format / Type** | Caractéristique physique ou précision du jouet | `Côté lumineux`, `Côté obscur`, `Articulée`, `Statuette`, `Mini` | Onglet **4. Format / Type** *(à **laisser** en Format / Type)* |

> **Exemple clé : Disney vs Pixar & Cars**
> - **`Disney`** et **`Pixar`** restent tous les deux dans **1. Univers** *(sans parent)* pour être bien séparés.
> - **`Cars`** est un film de **`Pixar`** : dans **1. Univers**, ouvrez **Gérer** sur `Cars` → choisissez `Univers : Pixar` → cliquez sur **`Passer en 3. Film`**. Tous ses jouets passent alors sur **Univers = `Pixar`** et **Film / Série = `Cars`**.

---

## 2. Comment tout remettre en lot dans « 4. Format / Type » pour repartir à zéro

Si des éléments ont été déplacés trop vite (ex. `Côté lumineux`, `Côté obscur`), ou pour tout retrier proprement :
1. Ouvrez l'onglet **1. Univers**, **2. Franchises** ou **3. Films & Séries**.
2. Cochez les lignes concernées (ou cliquez sur **Tout sélectionner**).
3. Cliquez sur **`Remettre dans 4. Format / Type (N)`** *(laissez la catégorie parente sur `Auto` pour réactiver automatiquement le parent d'origine `Personnage`, `Animaux`, etc.)*.
4. Tous ces éléments réapparaissent dans **4. Format / Type** pour être reclassés un par un ou par lot.

---

## 3. Trier vos sous-catégories depuis « 4. Format / Type »

1. Utilisez le filtre **`Tous les univers`** (ex. `Disney`, `Pixar`, `Star Wars`) pour avancer univers par univers.
2. Pour chaque ligne :
   - **`Côté lumineux`**, **`Côté obscur`**, formats physiques → gardez sur **`Format / Type`**.
   - Titre de film (`Toy Story`, `Winnie l'ourson`, `101 Dalmatiens`, `Zootopie`, `Vaiana`, `Cars`…) → cliquez **`Film / Série`** *(corrigez l'orthographe si besoin)*.
   - Vraie sous-saga → cliquez **`Franchise`** + choisissez son **Parent**.
   - Grand monde indépendant → cliquez **`Univers`**.
3. Cochez les lignes modifiées et cliquez sur **`Tout appliquer`**.

---

## 4. Fusionner les doublons (sans repasser par `/admin/migration`)

**Non, il n'y a pas besoin de repasser par `/admin/migration`.**

Dans les onglets **1. Univers** ou **2. Franchises**, ouvrez **Gérer** sur le doublon → menu **`Fusionner ce doublon`** → **`Fusionner`** :
- **`DC`** → Garder **`DC Comics`**
- **`Dragons`** → Garder **`How to Train Your Dragon`**
- **`Jurassic World`** → Garder **`Jurassic Park / Jurassic World`**

La fusion bascule tous les jouets automatiquement, conserve l'ancien nom en **alias** pour la recherche/l'IA, et archive le doublon.
