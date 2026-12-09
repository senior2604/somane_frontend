# Audit d'uniformite du frontend

Date du relevé : 2026-11-16

Ce document décrit l'état du dépôt observé, pas un objectif présenté comme déjà atteint. Le relevé combine les routes de `src/routes/AppRouter.jsx`, les usages des conteneurs communs et une recherche statique des tableaux et composants de métadonnées. Les tableaux intégrés aux formulaires ou aux rapports ne sont pas automatiquement des écarts : leur rôle métier doit être examiné.

## Architecture cible

```text
ApplicationLayout
  ├── Header et navigation communs
  └── Contenu de route
      ├── UnifiedIndexPage       listes et vues de données
      ├── UnifiedFormPage        création, édition, consultation
      └── vues spécialisées      rapports, tableaux de lignes éditables
```

Les pages métier fournissent les données, le modèle, les colonnes/champs et les actions métier. Les conteneurs React définissent la structure et les comportements communs. Les classes du design system définissent leur apparence. Les métadonnées configurent les champs et les vues, mais ne remplacent ni les conteneurs ni les règles métier.

## Sources de référence

| Responsabilité | Fichier canonique observé | État |
| --- | --- | --- |
| Coquille de l'application | `src/components/ApplicationLayout.jsx` | Réutilisée par le shell canonique |
| Assemblage du shell et providers de route | `src/components/ApplicationRouteLayout.jsx` | Point d'entrée commun : providers UI/contextuels, Header, Sidebar et contenu |
| Assemblage visuel | `src/layouts/MainLayout.jsx` | Appelé uniquement par `ApplicationRouteLayout`; les classes de contenu sont configurables |
| En-tête actif | `src/components/Header.jsx` | Importé une seule fois par `MainLayout`; `UnifiedHeader.jsx` est un alias de compatibilité |
| En-tête du contenu de liste, barre de recherche, vues, tableau, pagination | `src/components/UnifiedIndexPage.jsx` | Base commune active; composant très étendu, à garder comme point d'évolution central |
| En-tête et structure des formulaires | `src/components/UnifiedFormPage.jsx` | Base commune active, mais adoption incomplète |
| Tokens visuels | `src/styles/design-tokens.css` | Source des valeurs de design |
| Composants et règles visuelles | `src/styles/design-system.css` | Source des styles `somane-*` |
| Résolution des vues et champs modèle | `src/services/metadataViews.js` | Parse les vues et applique les colonnes configurées |
| Types de vues disponibles | `src/services/indexViewRegistry.js` | Registre commun liste, kanban, calendrier, Gantt, pivot, graphique, etc. |
| Configuration UI disponible aux pages | `src/context/UiContext.jsx` | Fournit la configuration issue du bootstrap |
| Sections de formulaire pilotées par métadonnées | `src/components/MetadataFormSections.jsx` | Présent, mais détecté dans un seul consommateur métier (`PartnerShared.jsx`) |
| Sous-composants partagés | `src/components/shared/FilterPanel.jsx`, `Badge.jsx`, `RowActions.jsx` | Disponibles; leur emploi doit encore être vérifié page par page |
| Panneaux contextuels et actions de documents | `src/context/ContextualPanelContext.jsx`, `src/components/DataToolsDropdown.jsx`, `src/components/HoverPreviewCard.jsx` | Composants réutilisables présents; vérifier leur adoption et éviter les variantes locales |
| Contrat d'utilisation | `docs/CONVENTIONS-UI.md` | Documente la règle; ne prouve pas à lui seul la conformité |

## Adoption observée

Le scan trouve 27 fichiers métier qui utilisent `UnifiedIndexPage` et 21 qui utilisent `UnifiedFormPage`. Il trouve 28 fichiers métier qui référencent `applyConfiguredListColumns`. Ces chiffres mesurent les usages source, pas le pourcentage de conformité : un usage peut encore avoir des styles ou une structure locale, et certaines pages spécialisées ne sont pas des listes/formulaires classiques.

| Domaine routé | Listes avec `UnifiedIndexPage` | Formulaires avec `UnifiedFormPage` | Écarts principaux à examiner |
| --- | ---: | ---: | --- |
| Comptabilité | 20 fichiers, dont la page de référence Pièces comptables | 19 fichiers | Les pages analytiques (balance, grand livre, états financiers) ont des tableaux métiers spécialisés. Vérifier leur shell, barre d'actions et styles; ne pas les convertir aveuglément en liste générique. |
| Achats | 3 (`BonsCommandePage`, `DemandesAchatPage`, `LignesBonCommandePage`) | 0 détecté | Les formulaires et plusieurs composants `List.jsx` contiennent encore leurs structures propres. Vérifier lesquels sont réellement montés par les routes avant migration. |
| Ventes | 2 (`ReportingVentes/List.jsx`, `CommandesClient/List.jsx`) | 0 détecté | Les formulaires de commande et les autres listes de ventes restent à contrôler/migrer. |
| Partenaires / entités | 2 listes (`Entities/List.jsx`, `Partners/List.jsx`) | 2 (`Partners/Create.jsx`, `Partners/Show.jsx`) | Les écrans de création/consultation d'entités ne sont pas tous alignés sur le conteneur formulaire. |
| Rapports financiers | 0 détecté | 0 détecté | Pages d'import, configuration et états financières à traiter avec des conteneurs adaptés à leur rôle; les tableaux réglementaires restent des vues spécialisées. |
| Stock | 0 détecté | 0 détecté | Les pages de liste existantes sont spécifiques. Le module n'apparaît pas comme groupe de routes explicite dans `AppRouter.jsx` au relevé; vérifier son mode de montage avant de le classer comme actif. |
| Administration / système | Adoption partielle | Adoption partielle | Plusieurs écrans système ont leurs propres tableaux. Ils doivent partager shell, en-têtes et primitives; leurs grilles de configuration peuvent conserver un rendu métier spécialisé. |

## Matrice des routes métier principales

| Route / famille | Page réellement montée | Base de rendu observée | Suite |
| --- | --- | --- | --- |
| `/entities` | `src/pages/Entities/List.jsx` | `UnifiedIndexPage` + `FilterPanel` partagé | `modelName`, colonnes configurables, résumé/actions; filtres pays/statut et puces utilisent maintenant les primitives communes. |
| `/entities/create`, `/entities/:id` | `src/pages/Entities/Create.jsx`, `Show.jsx` | `EntityForm` piloté par métadonnées, coque locale | Prochaine migration Core : aligner le chrome sur `UnifiedFormPage` sans réécrire `EntityForm`, ses onglets ni ses validations. |
| `/partners` | `src/pages/Partners/List.jsx` | `UnifiedIndexPage` + `FilterPanel` partagé | Colonnes configurables; filtres type/statut et actualisation intégrés au modèle commun; le résumé n'est plus dupliqué dans le menu. |
| `/partners/create`, `/partners/:id` | `src/pages/Partners/Create.jsx`, `Show.jsx` | `UnifiedFormPage` | `PartnerShared.jsx` est le seul consommateur métier détecté de `MetadataFormSections`; étendre cette approche sans dupliquer les champs métier. |
| `/comptabilite/pieces` | `src/features/comptabilité/pages/PiecesComptables/List.jsx` | `UnifiedIndexPage` + vues spécialisées | Prototype de référence pour la barre commune. Garder le calcul et les vues métier dans des renderers dédiés. |
| `/comptabilite/pieces/create`, `/:id`, `/:id/edit` | `PiecesComptables/PieceForm.jsx` | `UnifiedFormPage` + tableau éditable métier | Coque commune; le tableau de lignes comptables reste un composant spécialisé réutilisable, pas une liste d'index. |
| `/comptabilite/ecritures` | `EcrituresComptables/List.jsx` | `UnifiedIndexPage` | Comparer les props, le résumé et les filtres avec Pièces comptables; ne pas créer un second en-tête. |
| `/comptabilite/accounts`, `/frameworks`, `/groups`, `/types`, `/plans`, `/sequences` | `AccountList`, `FrameworkList`, `GroupList`, `TypeList`, `PlanList`, `Sequences/List` | `UnifiedIndexPage` | Contrôle des métadonnées, des actions de page et des colonnes locales. |
| `/comptabilite/journaux`, `/lettrage`, `/paiements`, `/methodes-paiement` | `Journaux/Index`, `Lettrage/Index`, `PaymentList`, `PaymentMethods` | `UnifiedIndexPage` | Contrôle des filtres locaux et des props du conteneur; les tableaux détaillés d'écritures restent spécialisés. |
| `/comptabilite/immobilisations`, `/categories-immobilisations`, `/emprunts` | `AssetList`, `AssetCategoryList`, `LoanList` | `UnifiedIndexPage` | Contrôle des métadonnées et des résumés/actions spécifiques. |
| `/comptabilite/positions-fiscales`, `/taux-fiscaux`, `/tax-groups`, `/withholding-taxes` | pages `Index` correspondantes | `UnifiedIndexPage` | Contrôle des props communes; les pages d'édition doivent rester sur le même conteneur formulaire. |
| `/comptabilite/grand-livre`, `/balance*`, `/Bilan` | pages `GrandLivre`, `Balance*`, `EtatsFinanciers` | Rapports avec tableaux métier | À uniformiser côté shell, titre, actions et filtres; définir un conteneur de rapport distinct de `UnifiedIndexPage`. |
| `/achats/bons-commande`, `/demandes-achat`, `/lignes-bon-commande` | `BonsCommandePage.jsx`, `DemandesAchatPage.jsx`, `LignesBonCommandePage.jsx` | `UnifiedIndexPage` | Garder ces trois fichiers comme adaptateurs métier; supprimer le code doublon seulement après vérification des usages des anciens `List.jsx`. |
| `/achats/lignes-demande-achat`, `/prix-fournisseurs` | `LignesDemandeAchatPage.jsx`, `PrixFournisseursPage.jsx` | Rendu spécifique | Migrer vers `UnifiedIndexPage` si ce sont bien des listes d'index; valider les routes et l'état de chargement. |
| `/vente/commandes` | `CommandesClient/List.jsx` | `UnifiedIndexPage` + filtres partagés + colonnes métier/configurables | Migré; vérifier les actions métier en exécution et poursuivre avec les autres listes de vente. |
| `/vente/lignes-commandes` | composants de lignes | Vue métier spécialisée | Déterminer si cette route est un index autonome ou un sous-tableau avant migration. |
| `/vente/produits`, `/vente/pricelists` | composants de listes importés par `AppRouter.jsx` | Pas d'usage `UnifiedIndexPage` détecté | Vérifier leur source et migrer après validation des colonnes/actions et des appels API. |
| `/vente/reporting` | `ReportingVentes/List.jsx` | `UnifiedIndexPage` | Prendre comme exemple d'intégration de liste de reporting, pas comme nouveau chrome. |
| `/financial-reports/*` | listes, imports, détails, paramètres et états | Aucun `UnifiedIndexPage` / `UnifiedFormPage` détecté | Concevoir une base de rapport/import adaptée; distinguer formulaires CRUD et sorties financières réglementaires. |
| Pages système (`/banks`, `/countries`, `/currencies`, `/tasks`, `/models`, `/model-fields`, etc.) | fichiers sous `src/pages/` | Plusieurs tableaux locaux | Inventorier route et modèle avant migration. Réutiliser la base d'index pour les CRUD; garder les éditeurs de métadonnées comme vues spécialisées. |

Les 20 fichiers comptables de liste détectés sont : `accounts/AccountList`, `DashboardPage`, `EcrituresComptables/List`, `emprunts/LoanList`, `frameworks/FrameworkList`, `groups/GroupList`, `immobilisations/AssetCategoryList`, `immobilisations/AssetList`, `Journaux/Index`, `Lettrage/Index`, `payement/PaymentList`, `payement/PaymentMethods`, `PiecesComptables/List`, `plans-comptables/PlanList`, `PositionsFiscales/index`, `Sequences/List`, `TauxFiscaux/Index`, `TaxGroups/Index`, `types/TypeList`, `WithholdingTaxes/Index`.

Les 19 fichiers comptables de formulaire détectés sont : `accounts/AccountForm`, `emprunts/LoanForm`, `frameworks/FrameworkForm`, `groups/GroupCreate`, `groups/GroupDetail`, `groups/GroupEdit`, `immobilisations/AssetCategoryForm`, `immobilisations/AssetForm`, `Journaux/JournalForm`, `payement/PaymentForm`, `payement/PaymentMethodForm`, `PiecesComptables/PieceForm`, `PositionsFiscales/FiscalPositionForm`, `Sequences/Create`, `Sequences/Show`, `TauxFiscaux/TaxForm`, `TaxGroups/TaxGroupForm`, `types/TypeForm`, `WithholdingTaxes/WithholdingTaxForm`.

## Divergences structurelles confirmées

1. `UnifiedHeader.jsx` est conservé comme ré-export de compatibilité vers `Header.jsx`; il ne définit plus un second en-tête.
2. `ProtectedLayout`, `ComptabiliteLayout`, `AchatLayout`, `VenteLayout` et `FinancialReportsLayout` délèguent désormais à `ApplicationRouteLayout`. Le shell, le Header, la Sidebar et les providers UI/contextuels sont donc assemblés au même endroit. Le contenu peut garder une variante explicite de padding sans recréer le shell.
3. Des éléments `<table>` sont encore présents hors de `UnifiedIndexPage`. Ils incluent à la fois des index à migrer et des sous-tableaux métier légitimes (lignes comptables éditables, échéanciers, matrices de rapports). Chaque occurrence doit être classée avant modification.
4. `MetadataFormSections.jsx` existe, mais la construction des champs de formulaire reste en grande partie spécifique. Le mode liste est plus largement branché aux métadonnées que le mode formulaire.

## Ordre de migration proposé

1. **Shell** : terminé dans les routes principales via `ApplicationRouteLayout`; contrôler visuellement les modules et consolider seulement si un écart concret subsiste.
2. **Listes métier ordinaires** : commandes clients migrées vers `UnifiedIndexPage`. Continuer par les listes actives d'achats, partenaires/entités et ventes restantes; garder les données et actions locales, déplacer le chrome dans le conteneur.
3. **Formulaires** : étendre et appliquer `UnifiedFormPage` et `MetadataFormSections` aux formulaires simples avant les formulaires à lignes éditables.
4. **Vues spécialisées** : définir des conteneurs communs pour rapport, pivot, calendrier et sous-tableaux éditables sans les forcer dans le modèle d'une liste CRUD.
5. **Nettoyage ciblé** : retirer seulement les implémentations obsolètes dont l'absence d'usage par les routes a été vérifiée.
6. **Contrôle continu** : tests de contrat des conteneurs, puis vérification des routes et de leurs props à chaque migration. Une évolution commune se fait dans le conteneur et le design system, jamais par copie dans chaque page.

## Périmètre courant

Le travail actif est limité à **Comptabilité et Core**. Ventes et achats sont hors périmètre pour cette passe. Dans le Core, les filtres des index Entités et Partenaires viennent d'être alignés; restent notamment la coque des fiches Entité et l'inventaire des écrans système actifs. En comptabilité, les index CRUD utilisent largement le conteneur commun; les écarts à traiter ensuite sont les paramètres modèle/métadonnées des listes qui ne les déclarent pas et le chrome commun des rapports (grand livre, balances, états financiers), sans transformer leurs tableaux réglementaires en listes génériques.

## Règle de travail

Avant toute modification d'une page, noter son conteneur canonique, son modèle de métadonnées, ses exceptions métier et les styles locaux encore nécessaires. Après la modification, vérifier que les dimensions et commandes communes viennent toujours du conteneur. Toute exception doit être documentée et justifiée par le métier, pas par une préférence de page.
