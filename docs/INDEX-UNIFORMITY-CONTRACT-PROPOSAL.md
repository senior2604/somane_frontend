# Contrat d'uniformite des index - etat du pilote

Etat releve dans le code le 20 novembre 2026. Audit statique des routes actives, des composants utilises et des props des index. Aucune page metier n'est modifiee par ce document.

## Legende et limites de lecture

- ✅ dans la matrice de branchement : la fonction utilise le composant commun correspondant. Cela ne signifie PAS que le rendu est identique a Pieces comptables.
- ⚠️ dans la matrice de branchement : le rendu est configurable/specialise ou construit localement; identite non garantie.
- ❌ : la fonction n'est pas branchee sur l'index observe.

Une seconde matrice ci-dessous mesure l'identite par rapport a Pieces comptables. Pour cette matrice, ✅ est reserve a une verification visuelle et dimensionnelle; ⚠️ signifie different ou pas encore compare; ❌ signifie fonction absente. Le test Playwright de reference verifie le pilote uniquement, il ne certifie aucune autre page.

Pour les pages qui n'utilisent pas `UnifiedIndexPage`, `⚠️` signifie que l'interface est construite localement et n'est donc pas garantie identique; ce symbole ne pretend pas que chacune des fonctions est absente. Un audit detaille fonction par fonction de ces rendus locaux reste a faire.

Dans les matrices, `Som.` = resume, `Rech.` = recherche, `Filt.` = filtres, `Fav.` = favoris, `Grp.` = regroupements, `Vues` = modes de vue, `Act.titre` = actions du titre, `Act.lot` = actions de selection, `Apercu` = carte de survol, `Tri` = tri, `Pages` = pagination, `Etats` = chargement/erreur/vide.

## Inventaire de reference : Pieces comptables

Page de reference observee : `/comptabilite/pieces`, `src/features/comptabilité/pages/PiecesComptables/List.jsx`.

| Fonction | Rendu responsable | Branchement/configuration de Pieces comptables |
| --- | --- | --- |
| Resume de page | `UnifiedIndexPage` -> `.somane-page-summary` | `pageHeader.summary`: Total HT, Taxes, Total TTC. Les valeurs sont propres a la page. |
| Recherche | `UnifiedIndexPage` -> barre `.somane-list-search` | `searchValue`, `onSearchChange`, `searchPlaceholder`; les chips actifs partagent cette barre. |
| Filtres | `UnifiedIndexPage` -> panneau/portail `.somane-list-filter-panel`; contenu par `FilterPanel` et ses primitives partagees | `renderFilters` de Pieces fournit les champs de filtre metier. L'ouverture, le positionnement, la fermeture et le cadre sont communs. |
| Favoris | `UnifiedIndexPage` -> section Favoris du panneau de recherche | Etat de recherche persiste par cle; Pieces fournit `favoriteState` et `onApplyFavoriteState` pour restaurer son etat metier. |
| Regroupements | `UnifiedIndexPage` -> section Regrouper par | Options configurees : partenaire, journal, statut, paiement, date. Moteur et commandes sont communs. |
| Vues | `UnifiedIndexPage` -> `.somane-view-switch`; rendu des vues metier dans `PiecesAnalyticsViews.jsx` et renderers de liste/kanban | Vues configurees par `indexViewConfiguration`; renderers specialises calendrier, Gantt, pivot et graphique. Le conteneur ne fabrique pas ces analyses metier. |
| Actions du titre | `UnifiedIndexPage` -> slot `pageHeader.actions` | `DataToolsDropdown` dans le slot : imprimer, exporter, importer. Le bouton Nouveau est un slot d'action primaire distinct. |
| Actions de lot | `UnifiedIndexPage` -> barre `.somane-list-selection-bar` | `selectionActions`, selection des pieces et resume de selection propres a la page. |
| Apercu au survol | `UnifiedIndexPage` -> `HoverPreviewCard` | `rowPreview` de Pieces rend `EntityCard`; le chargement des lignes est fourni par l'adaptateur de preview. |
| Tri | `UnifiedIndexPage` -> bouton d'en-tete de colonne | Le composant central gere l'interaction/icone; les colonnes et les valeurs de tri viennent de la page. |
| Pagination | `UnifiedIndexPage` -> `.somane-list-pagination` | Page, taille et options fournis par Pieces; rendu et commandes communs. |
| Chargement / erreur / vide | `UnifiedIndexPage` et primitives de feedback communes | Pieces passe `loading`, `error`, textes, et handlers de fermeture. Le texte reste propre a l'entite. |
| Tableau / selection / colonnes | `UnifiedIndexPage` | Pieces fournit `rows`, `columns`, leurs valeurs/rendus metier, colonnes visibles et configuration de memoire. |
| Style et dimensions | `design-tokens.css`, `design-system.css` et classes de `UnifiedIndexPage` | La reference visuelle ne doit pas etre recopiee en CSS local dans chaque page. |

Sources verifiees : `src/features/comptabilité/pages/PiecesComptables/List.jsx`, `src/components/UnifiedIndexPage.jsx`, `src/components/HoverPreviewCard.jsx`, `src/components/entities/EntityCard.jsx`, `src/components/shared/FilterPanel.jsx`, `src/features/comptabilité/pages/PiecesComptables/PiecesAnalyticsViews.jsx`, `src/styles/design-tokens.css`, `src/styles/design-system.css`.

## Comptabilite

Codes des colonnes dans l'ordre : Som. / Rech. / Filt. / Fav. / Grp. / Vues / Act.titre / Act.lot / Apercu / Tri / Pages / Etats.

Dans la colonne source, les chemins comptables sont relatifs a `src/features/comptabilité/pages/`, Core a `src/pages/`, Achats a `src/features/achat/pages/` et Ventes a `src/features/vente/pages/`. Les routes ont ete recoupees dans `src/routes/AppRouter.jsx`.

| Index actif (route; composant source) | Som. | Rech. | Filt. | Fav. | Grp. | Vues | Act.titre | Act.lot | Apercu | Tri | Pages | Etats |
| --- |:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Pieces comptables (`/comptabilite/pieces`; `PiecesComptables/List.jsx`) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Ecritures comptables (`/comptabilite/ecritures`; `EcrituresComptables/List.jsx`) | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Comptes (`/comptabilite/accounts`; `accounts/AccountList.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Plan comptable (`/comptabilite/plan-comptable`; `PlanComptablePage.jsx` re-exporte `accounts/AccountList.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Plans comptables (`/comptabilite/plans`; `plans-comptables/PlanList.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Referentiels (`/comptabilite/frameworks`; `frameworks/FrameworkList.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Groupes de comptes (`/comptabilite/groups`; `groups/GroupList.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Types de comptes (`/comptabilite/types`; `types/TypeList.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Journaux (`/comptabilite/journaux`; `Journaux/Index.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Positions fiscales (`/comptabilite/positions-fiscales`; `PositionsFiscales/index.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Taux fiscaux (`/comptabilite/taux-fiscaux`; `TauxFiscaux/Index.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Groupes de taxes (`/comptabilite/tax-groups`; `TaxGroups/Index.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Retenues a la source (`/comptabilite/withholding-taxes`; `WithholdingTaxes/Index.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Paiements (`/comptabilite/paiements`; `payement/PaymentList.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Methodes de paiement (`/comptabilite/methodes-paiement`; `payement/PaymentMethods.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Conditions de paiement (`/comptabilite/conditions-paiement`; `payement/PaymentTerms.jsx`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Emprunts (`/comptabilite/emprunts`; `emprunts/LoanList.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Immobilisations (`/comptabilite/immobilisations`; `immobilisations/AssetList.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Categories d'immobilisations (`/comptabilite/categories-immobilisations`; `immobilisations/AssetCategoryList.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Lettrage (`/comptabilite/lettrage`; `Lettrage/Index.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Sequences (`/comptabilite/sequences`; `Sequences/List.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |

Les lignes comportant `⚠️` pour les vues indiquent que le moteur est partage, mais que les modes disponibles ne sont pas configures comme ceux de Pieces comptables. `EcrituresComptables/List.jsx` utilise le tri serveur; l'interface de tri est dans le conteneur, mais le changement de tri est gere par la page et son adaptateur API.

## Core

| Index actif (route; composant source) | Som. | Rech. | Filt. | Fav. | Grp. | Vues | Act.titre | Act.lot | Apercu | Tri | Pages | Etats |
| --- |:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Entites (`/entities`; `pages/Entities/List.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ |
| Partenaires (`/partners`, aussi montee sous `/comptabilite/partenaires`; `pages/Partners/List.jsx`) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ |
| Ancien index partenaires (`/partner`; `pages/Partners/PartnersPage.jsx`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Utilisateurs et securite (`/UsersGestions`; `SecurityList`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Utilisateurs et entites (`/userentities`; `UserEntitiesPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Groupes (`/groupes`; `GroupesPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Banques (`/banks`; `BanksPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Banques partenaires (`/PartnerBanks`; `PartnerBanksPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Pays (`/countries`; `CountriesPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Devises (`/currencies`; `CurrenciesPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Taux de change (`/ExchangeRates`; `ExchangeRatesPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Langues (`/Languages`; `LanguagesPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Traductions (`/translations`; `TranslationsPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Etats geographiques (`/States`; `StatesPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Taches (`/tasks`; `TasksPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Modules (`/modules`; `ModulesPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Journal système (`/journal`; `JournalPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Modèles (`/models`; `ModelsPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Champs des modèles (`/model-fields`; `ModelFieldsPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Schéma des champs (`/model-fields/schema`; `ModelFieldsSchemaPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Aperçu des champs (`/field-preview`; `FieldPreviewPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Vue d'ensemble des métadonnées (`/metadata-overview`; `DynamizationOverviewPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Affichage groupé de champs (`/field-displays`; `FieldDisplayBatchPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Vues QWeb (`/qweb-views`; `QWebViewsPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Menus (`/ui-menus`; `MenusPage`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |

Les index Core hors Entites/Partenaires n'ont pas tous ete ouverts et compares composant par composant dans cet audit statique. Le code confirme qu'ils ne sont pas recenses parmi les consommateurs de `UnifiedIndexPage`; ils restent donc ⚠️ et non ✅. Les sources de routes sont dans `src/routes/AppRouter.jsx`; les composants correspondants sont sous `src/pages/`.

## Achats (a part)

| Index actif (route; composant source) | Som. | Rech. | Filt. | Fav. | Grp. | Vues | Act.titre | Act.lot | Apercu | Tri | Pages | Etats |
| --- |:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Bons de commande (`/achats/bons-commande`; `achat/pages/BonsCommandePage.jsx`) | ❌ | ✅ | ❌ | ❌ | ❌ | ⚠️ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ |
| Demandes d'achat (`/achats/demandes-achat`; `achat/pages/DemandesAchatPage.jsx`) | ❌ | ✅ | ❌ | ❌ | ❌ | ⚠️ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ |
| Lignes de bons de commande (`/achats/lignes-bon-commande`; `achat/pages/LignesBonCommandePage.jsx`) | ❌ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ |
| Lignes de demandes d'achat (`/achats/lignes-demande-achat`; `achat/pages/LignesDemandeAchatPage.jsx`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Prix fournisseurs (`/achats/prix-fournisseurs`; `achat/pages/PrixFournisseursPage.jsx`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |

## Ventes (a part)

| Index actif (route; composant source) | Som. | Rech. | Filt. | Fav. | Grp. | Vues | Act.titre | Act.lot | Apercu | Tri | Pages | Etats |
| --- |:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Commandes clients (`/vente/commandes`; `vente/pages/CommandesClient/List.jsx`) | ❌ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ |
| Lignes de commandes (`/vente/lignes-commandes`; `LignesCommandeClientList`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Equipes commerciales (`/vente/equipes`; `EquipesCommercialesList`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Produits (`/vente/produits`; `ProduitsList`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Listes de prix (`/vente/pricelists`; `PricelistsList`) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Reporting ventes (`/vente/reporting`; `vente/pages/ReportingVentes/List.jsx`) | ❌ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ |

## Pourquoi l'usage du conteneur ne garantit pas l'uniformite

`UnifiedIndexPage` rend des fonctions communes, mais plusieurs fonctions sont facultatives (`pageHeader.summary`, `renderFilters`, `selectionActions`, `rowPreview`, `viewModes`). Les pages choisissent actuellement de les passer ou non. Le slot `pageHeader.actions` a un menu impression/export par defaut, mais son contenu peut etre remplace. Le conteneur ne peut donc pas garantir que tous les index exposent les memes fonctions.

Exemple verifie : `EcrituresComptables/List.jsx` utilise `UnifiedIndexPage`, mais ne passe ni `rowPreview`, ni `selectionActions`, ni action dans `pageHeader`. Donc sa carte de survol et ses actions de lot ne sont pas celles de Pieces comptables; le composant commun ne les ajoute pas implicitement.

Les filtres utilisent le meme panneau quand `renderFilters` est fourni, mais la page fournit elle-meme son contenu. Des index Achats utilisant le conteneur n'ont pas de `renderFilters`, donc le bouton/panneau de filtre n'est pas branche comme sur Pieces comptables. Les resumes peuvent etre absents; les vues retombent souvent sur la liste et le kanban par defaut au lieu de la configuration Pieces.

## Matrice d'identite verifiee

Cette matrice ne confond pas le partage d'un composant avec l'identite du rendu. Elle fait le point visuel verifiable a cette etape, apres le test du pilote.

| Index | Base de rendu constatee dans le code | Identique a Pieces (rendu et dimensions) | Preuve visuelle prise dans cette etape |
| --- | --- |:---:| --- |
| Pieces comptables | `UnifiedIndexPage` + definition `piecesIndex` | ✅ | Avant/apres a 1440x900; en-tete, resume, recherche, pagination compares a 1 px pres. |
| Ecritures comptables | `UnifiedIndexPage` + contrat `entryLinesIndex` | ⚠️ | En-tete, resume, recherche et pagination mesures identiques au pilote; corps et carte sont propres a l'entite. |
| Partenaires | `EntityListPage` et primitives d'index actuelles | ⚠️ | Non compare dans ce pilote. |
| Autres index Comptabilite utilisant `UnifiedIndexPage` | `UnifiedIndexPage`, configuration par page | ⚠️ | Aucun test visuel d'equivalence dans ce pilote. |
| Index Core hors Partenaires | composants locaux ou configurations variables | ⚠️ | Aucun test visuel d'equivalence dans ce pilote. |
| Index Achats et Ventes | composants locaux et/ou `UnifiedIndexPage` selon la route | ⚠️ | Aucun test visuel d'equivalence dans ce pilote. |

La matrice de branchement exhaustive plus haut reste l'inventaire statique des fonctions presentes/absentes et des composants appeles. Ses ✅ ne certifient pas l'identite visuelle; cette derniere se lit ici.

## Contrat propose pour une definition d'index

Le contrat est une declaration de capacites attendues. Pour chaque fonction, l'entite doit soit la configurer, soit la desactiver avec une justification non vide. Un champ vide, `undefined` ou omis est une erreur, pas une desactivation implicite.

```js
const piecesIndex = {
  contractVersion: 1,
  entity: piecesEntity,
  features: {
    summary: { enabled: true, items: ['totalHt', 'taxes', 'totalTtc'] },
    search: { enabled: true, fields: ['name', 'ref', 'partner'] },
    filters: { enabled: true, definition: piecesFilters },
    favorites: { enabled: true, scope: 'user-and-entity' },
    grouping: { enabled: true, fields: ['partner', 'journal', 'state', 'payment', 'date'] },
    // Un seul mode est valide, sans justification.
    views: { enabled: true, modes: ['list'], defaultMode: 'list' },
    titleActions: { enabled: true, actions: piecesTitleActions },
    bulkActions: { enabled: true, actions: piecesBulkActions },
    // Activer seulement si l'apercu apporte des informations absentes de la liste.
    hoverPreview: { enabled: true, definition: piecesPreview },
    sorting: { enabled: true, fields: ['date', 'name', 'journal', 'partner'] },
    pagination: { enabled: true, defaultPageSize: 15, pageSizeOptions: [15, 25, 50, 100, 200] },
    states: {
      enabled: true,
      loading: { message: 'Chargement des pieces comptables...' },
      error: { retry: true },
      empty: { message: 'Aucune piece comptable' },
    },
  },
};
```

Desactivation explicite :

```js
hoverPreview: { enabled: false, reason: 'Aucune information complementaire disponible pour cette entite.' }
```

Un mode de vue unique est une configuration active valide, sans `reason`. Une justification est obligatoire uniquement pour une fonction desactivee. L'apercu est desactive avec une raison plutot que rempli d'informations deja visibles dans les colonnes.

Pour les fonctions activees, les donnees sont specialisees par entite mais le renderer et le comportement ne le sont pas. Par exemple, `summary.items` specifie les indicateurs; il ne fournit pas un composant JSX. `filters.definition` decrit les filtres et champs; leur rendu passe par les primitives centrales de `FilterPanel`. `views.modes` declare les modes disponibles; chaque mode est rendu par un composant du registre central. Les exceptions JSX libres sont interdites dans ce contrat initial.

### Validation proposee

1. Schema Zod central `src/entities/indexDefinition.js`, impose exactement les 12 fonctions et les variantes `enabled: true` ou `enabled: false`.
2. Si `enabled: true`, les donnees necessaires sont obligatoires et verifiees : indicateurs non vides, champs de recherche valides, definition de filtres, options de vues reconnues, actions avec identifiants, colonnes de tri existantes, tailles de page valides, messages d'etats.
3. Si `enabled: false`, `reason.trim().length > 0` est obligatoire; aucun renderer ni controle de cette fonction ne doit etre monte.
4. Chaque reference de champ est resolue contre les champs de l'entite et, pour les vues/actions, contre des registres centraux fermes.
5. Le registre de definitions est valide au chargement en developpement et par un test CI dedie. Une erreur mentionne route, entite, fonction et champ fautif. La CI echoue sur toute definition manquante ou invalide.
6. `UnifiedIndexPage` recoit la definition valide, pas un assortiment libre de props fonctionnelles. Les adaptateurs de donnees restent propres au domaine; ils ne redefinissent pas le chrome ni les interactions communes.

### Rapport des fonctions desactivees

Le test CI `src/entities/indexDefinition.test.js` appelle `listDisabledIndexFeatures(INDEX_DEFINITIONS)` et imprime chaque fonction desactivee avec son entite et sa raison sous `[INDEX-DISABLED-FEATURES]`. Le registre courant affiche `[]`: aucune fonction n'est desactivee pour Pieces ou Ecritures. Une fonction desactivee sans raison non vide echoue a la validation Zod.

## Migration d'Ecritures comptables

La page `/comptabilite/ecritures` est migree vers `entryLinesIndex`; Partenaires reste intact.

**Apercu.** Réutilise `piecesPreviewAdapter` et le champ `accountList` du composant `EntityCard`. La ligne survolee est retiree des lignes affichees; le nombre et l'equilibre sont calcules sur la piece complete. Le cache est par entite/piece, le delai est 600 ms, l'`AbortSignal` est transmis a la requete et la carte a un defilement interne borne a 520 px.

**Actions de lot.** Uniquement « Exporter la sélection ». Le test Playwright sélectionne une seule ligne sur quatre, déclenche le téléchargement et vérifie que le CSV contient cette ligne et aucune des trois autres. Aucune action de lot comptable modificatrice n'est exposee.

**Vues.** L'index expose actuellement Tableau et Kanban, avant comme apres migration. Le code de cette page ne declare aucun renderer calendrier, Gantt, pivot ou graphique; aucune vue additionnelle n'a ete retiree.

**Backend reel.** `http://localhost:8000/api/compta/move-lines/?page_size=1` est joignable mais renvoie HTTP 401 `Informations d'authentification non fournies.` Les tests fonctionnels utilisent donc des donnees simulees; le comportement sur de vraies donnees n'est pas verifie.

La page de reference sera alors le contrat configure de Pieces comptables, tandis que les composants de reference resteront `UnifiedIndexPage`, `FilterPanel` et ses primitives, `HoverPreviewCard`, le registre de vues et le design system. Le contrat doit etre valide avant toute migration de pages.

## Non verifie / a valider

- Les pages Core, Achats et Ventes utilisant des rendus locaux sont signalees ⚠️; leur equivalence fonctionnelle exacte demande une inspection visuelle et interactive page par page. Les routes ont ete recoupees dans `src/routes/AppRouter.jsx`.
- Hors page pilote, aucune mesure navigateur des dimensions, du focus clavier, des cartes de survol ou du positionnement des filtres n'a ete prise.
- Les indicateurs, filtres, regroupements, vues, actions et champs d'aperçu attendus pour chaque entite doivent etre valides par le metier avant d'instancier le contrat.
- Etapes (a) Pieces et (b) Ecritures realisees. Etape (c) Partenaires reste en attente separee.
