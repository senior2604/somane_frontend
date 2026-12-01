# Migration vers les définitions d'entité

Une définition d'entité validée est la source commune des champs reconnus, des zones de carte, des filtres, des permissions déclaratives et de l'adaptateur de données. Les valeurs non déclarées ne sont jamais ajoutées automatiquement à une carte.

## Cartes d'entité

`src/components/entities/EntityCard.jsx` est le rendu partagé piloté par `src/entities/fieldTypes.js`. Une définition déclare les zones `title`, `subtitle`, `badge`, `meta` et `actions`; chaque champ référencé doit exister dans `fields`. La validation Zod est exécutée à l'import de l'application et refuse les zones inconnues, les champs dupliqués ou absents, les actions non déclarées et les champs sans renderer. Une valeur API non déclarée ne peut pas apparaître automatiquement dans la carte.

La liste est décrite séparément par `list.columns` (clé d'affichage + champ métier); le contenu complémentaire reste dans les zones `card`. Le validateur compare leurs références et émet un avertissement en développement en cas de doublon. Le type `accountList` rend les lignes de comptes avec leur code, libellé, description, débit et crédit dans un format partagé.

L'e2e `e2e/entity-card.spec.js` vérifie les lignes de comptes attendues, l'absence des valeurs déjà présentes dans la ligne, ainsi que les états de chargement et d'erreur. Sa capture est `e2e/screenshots/piece-account-preview.png`.

## Superpositions communes

La carte de détail et l'infobulle classique restent deux composants distincts : la première présente un aperçu métier interactif; la seconde révèle un texte tronqué ou le libellé d'un contrôle. Leur règle de placement est centralisée dans `src/utils/overlayPlacement.js` : elles privilégient des côtés verticaux opposés selon la position du curseur, puis se replient vers le côté disponible si nécessaire. Les infobulles classiques restent indépendantes des aperçus de carte.

## Pilote : Partenaires

- `/comptabilite/pieces` : l'aperçu suit le modèle visuel validé : en-tête « Pièce comptable », référence et total, puis `account_lines` (compte, libellé, description, débit et crédit) extraits à la demande par `piecesPreviewAdapter`. La référence et le total sont volontairement répétés dans l'en-tête selon la capture demandée; les autres champs de la liste ne sont pas repris dans le corps de l'aperçu. Les colonnes restent déclarées séparément dans `piecesEntity.list.columns`.
- `/partners` : l'aperçu actuel répète plusieurs colonnes de liste. Aucun changement de contenu n'est appliqué en attendant la validation de la proposition utilisateur.
- `/partners/create` : création et association d'un utilisateur via l'adaptateur; le rendu de formulaire métier reste spécifique.
- `/partners/:id` : lecture, modification, suppression, groupes et création d'utilisateur via l'adaptateur; le flux métier du formulaire reste spécifique.
- Les listes de pays, régions et villes utilisées par le formulaire passent également par l'adaptateur.
- `/partner` (`PartnersPage.jsx`) : ancienne page encore active, non migrée dans ce pilote.

## Proposition en attente : Partenaires

Colonnes actuelles par défaut : `nom`, `type_partenaire`, `is_company`, `telephone`, `email`, `statut`, plus le compte utilisateur. L'aperçu actuel répète `nom`, `email`, `statut`, `type_partenaire`, `telephone` et `is_company`; `numero_fiscal` n'est pas une colonne par défaut.

Contenu proposé, non implémenté : adresse complète (`adresse`, complément, code postal, ville et pays), téléphone mobile, identifiants fiscaux/légaux (`numero_fiscal`, `vat`, registre de commerce) et site web. Ces champs sont complémentaires à la liste par défaut.

## Non migré

Les autres entités et les autres pages restent sur leur implémentation actuelle jusqu'à une migration explicitement effectuée et vérifiée. La migration d'une définition ne vaut pas migration automatique du reste du système.

## Règle d'évolution

Les nouveaux types de champs sont ajoutés au registre central puis testés dans les rendus communs. Une exception au rendu d'une carte doit être déclarée avec `card.render.component` et une `reason` non vide; elle ne se glisse pas dans une page via un renderer libre.
