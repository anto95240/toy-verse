# ToyVerse — Reconnaissance de la collection : Ce qu'il reste à faire

| Champ | Valeur |
|---|---|
| Document source | `docs/ToyVerse-Reconnaissance-Collection.md` |
| Date | Décembre 2026 |
| Statut | V1 (Scan de recherche) implémentée — V2/V3 à planifier |

---

## 1. Déjà en place (V1 — Scan de recherche & ajout assisté)

- **Scanner depuis la recherche (`SearchBar`, `SearchOverlay`, `/home`)** : prise de photo caméra ou import depuis la galerie (`components/search/ToyScannerModal.tsx`).
- **Analyse de toute la collection (`POST /api/ai/recognize-toy`)** : identification visuelle du jouet via Gemini Vision et comparaison avec la collection personnelle de l'utilisateur (avec pré-filtrage en 2 passes au-delà de 250 jouets).
- **Affichage des correspondances** : liste des jouets correspondants avec miniature, score de confiance et lien direct vers la fiche (`/[themeSlug]?selectedToyId=...`).
- **Bascule vers l'ajout si absent de la collection** : ouverture de `ToyModal` avec :
  - le champ **Thème du jouet** (affiché uniquement dans ce contexte de scan),
  - la **photo scannée** pré-chargée dans le champ photo,
  - le pré-remplissage des informations identifiées (nom, catégorie, studio, franchise, personnages, numéro, année, pièces, taille).

---

## 2. Ce qu'il reste à faire (issu de `ToyVerse-Reconnaissance-Collection.md`)

### 2.1 Base de référence personnelle multi-photos (§6.1, §6.3.2)
- Ajouter la gestion de **photos secondaires** sur la fiche jouet : vue avant, vue arrière, vue latérale, détail, emballage, accessoires, photo personnalisée.
- Construire une **empreinte visuelle** multi-vues par jouet (différentes orientations, distances, conditions lumineuses, avec/sans accessoires).

### 2.2 Embeddings visuels & stockage vectoriel (§6.3.10, §9.4, §9.5)
- Mettre en place l'extraction et le stockage d'**embeddings vectoriels** par photo (`Photo (N) ──< Embedding (N)`) dans Supabase (`pgvector` ou table dédiée indexée par `user_id`).
- Implémenter la comparaison vectorielle par similarité côté serveur (niveau 2) pour garantir un temps de réponse < 3 s même sur plusieurs milliers de jouets et réduire le coût d'inférence.

### 2.3 Apprentissage progressif, confirmations & corrections (§6.3.3, §6.3.4, §6.3.5, §6.3.7)
- Créer le journal des scans en base : `ScanEvent (user_id, photo_url, result_toy_id, confidence, status, created_at)`.
- Implémenter les actions explicites :
  - **« Oui, c'est ce jouet »** : ajoute la photo scannée et son embedding à l'empreinte visuelle du jouet pour renforcer la confiance future.
  - **« Ce n'est pas ce jouet »** : permet de sélectionner le bon jouet dans la collection et enregistre la correction pour améliorer les prochains scans.
- Gestion des **niveaux de confiance** configurables (§6.3.4) :
  - Confiance élevée (ex. ≥ 90 %) : ouverture automatique directe de la fiche.
  - Confiance moyenne (50–89 %) : affichage des meilleurs candidats.
  - Confiance faible (< 50 %) : demande de nouvelle photo / ajout manuel.
- Cas de **plusieurs jouets similaires** (§6.3.5) : affichage dédié « Quel jouet recherchez-vous ? » alimentant l'apprentissage.

### 2.4 Qualité photo & expérience caméra (§10)
- Détection de flou et vérification de luminosité côté client avant l'envoi de la photo.
- Conseils UX guidés lors de la prise de photo (cadrage, lumière, angle).

### 2.5 Confidentialité & contrôle RGPD des données de reconnaissance (§6.3.9, §7)
- Interface dédiée dans le profil permettant à l'utilisateur de :
  - supprimer les photos secondaires et/ou les embeddings d'un jouet spécifique (réinitialisation de sa reconnaissance),
  - supprimer l'ensemble des données de reconnaissance du compte,
  - activer/désactiver l'apprentissage automatique (consentement révocable),
  - exporter puis supprimer l'intégralité de ses données (portabilité & droit à l'effacement en un parcours).

### 2.6 Statistiques de reconnaissance (§6.4)
- Ajouter au tableau de bord statistiques :
  - nombre de scans effectués,
  - taux de reconnaissances réussies,
  - nombre de corrections utilisateur,
  - taux de confiance moyen.

### 2.7 Modélisation des exemplaires identiques & champs étendus (§6.1, §10)
- Prendre en charge les **quantités / instances multiples** d'un même jouet dans la collection.
- Compléter la fiche jouet avec les champs manquants du cahier des charges si souhaités (nom alternatif, état, prix d'achat, date d'acquisition, statut détaillé `stocké / à_déplacer / à_réparer / à_vendre / à_donner / prêté / manquant`, tags personnalisés, notes personnelles, emplacement texte libre).

### 2.8 Hors ligne, PWA & i18n (§4.2, §7, §9.6)
- Synchronisation et cache local (IndexedDB / Service Worker) pour consulter la collection et ajouter des fiches hors ligne avec synchronisation différée.
- Mode dégradé de recherche texte disponible hors ligne lorsque le scanner (connecté) n'est pas joignable.
- Internationalisation complète (français / anglais) via système d'i18n.

### 2.9 Garde-fous IA, industrialisation & interopérabilité (§6.3.8, §10, §12, §14, §15)
- Tests automatisés vérifiant qu'aucune modification ou suppression automatique n'a lieu sur la base d'une reconnaissance incertaine.
- Couche d'abstraction du fournisseur de vision (permettant de basculer de modèle/fournisseur) et gestion des quotas de scans.
- API de reconnaissance réutilisable pour connexion future avec la gestion des espaces/rotations (`docs/Cahier-des-charges-ToyVerse-Espaces-Exposition-Rotation.md`).
