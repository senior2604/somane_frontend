# Suivi de l’uniformisation des index comptables

Progression : **19/20 (95 %)**.

« Conforme structurellement » signifie ici : définition d’index déclarée et page branchée au preset. Ce statut ne vaut pas preuve d’interaction ni preuve comportementale. Le Plan comptable est compté avec Comptes : les deux routes rendent le même composant. Achats, Ventes, Core et Partenaires ne sont pas comptés dans les 20 index comptables.

Le total 19/20 inclut les deux index pilotes Pièces et Écritures comptables, les 14 index des Lots 1 et 2 et les index compatibles du Lot 3. Le Lettrage est explicitement laissé hors preset. Le statut est une mesure de branchement au contrat; les tests cités séparément déterminent la couverture visuelle et comportementale.

## Conformes structurellement

| Index | Route | Définition |
|---|---|---|
| Pièces comptables | /comptabilite/pieces | `accounting.pieces` |
| Écritures comptables | /comptabilite/ecritures | `accounting.entry-lines.index (bootstrap backend)` |
| Comptes / Plan comptable | /comptabilite/accounts (alias /plan-comptable) | `comptabilite.AccountAccount` |
| Plans comptables | /comptabilite/plans | `comptabilite.AccountAccount.tree` |
| Référentiels comptables | /comptabilite/frameworks | `comptabilite.FinanceAccountFramework` |
| Groupes de comptes | /comptabilite/groups | `comptabilite.AccountGroup` |
| Types de comptes | /comptabilite/types | `comptabilite.AccountAccountType` |
| Journaux | /comptabilite/journaux | `comptabilite.AccountJournal` |
| Séquences | /comptabilite/sequences | `comptabilite.Sequence` |
| Positions fiscales | /comptabilite/positions-fiscales | `comptabilite.AccountFiscalPosition` |
| Taux fiscaux | /comptabilite/taux-fiscaux | `comptabilite.AccountTax` |
| Groupes de taxes | /comptabilite/tax-groups | `comptabilite.AccountTaxGroup` |
| Retenues à la source | /comptabilite/withholding-taxes | `comptabilite.AccountWithholdingTax` |
| Paiements | /comptabilite/paiements | `comptabilite.AccountPayment` |
| Méthodes de paiement | /comptabilite/methodes-paiement | `comptabilite.AccountPaymentMethod` |
| Conditions de paiement | /comptabilite/conditions-paiement | `comptabilite.AccountPaymentTerm` |
| Emprunts | /comptabilite/emprunts | `comptabilite.AccountLoan` |
| Immobilisations | /comptabilite/immobilisations | `comptabilite.AccountAsset` |
| Catégories d’immobilisations | /comptabilite/categories-immobilisations | `comptabilite.AccountAssetCategory` |

## Non migrés / hors preset

| Index | Route | État | Motif |
|---|---|---|---|
| Lettrage | /comptabilite/lettrage | Hors preset | Hors preset des listes simples : filtres multi-dates propres au rapprochement, regroupements hiérarchiques avec calculs par groupe et actions mutantes de lettrage/délettrage. La page utilise déjà UnifiedIndexPage, mais son contrat interactif ne peut pas être remplacé sans risquer de changer le workflow; aucune vue ni fonction n’a été retirée. |

## Fonctions désactivées

Les fonctions désactivées sont listées par index avec leur raison. Les contrats des index migrés sont validés au démarrage par `listDisabledIndexFeatures(INDEX_DEFINITIONS)`.

| Index | Fonction | Raison |
|---|---|---|
| Comptes / Plan comptable | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Comptes / Plan comptable | vues spécialisées | Aucune vue spécialisée n’est ajoutée au preset des listes simples. |
| Plans comptables | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Plans comptables | vues spécialisées | Aucune vue spécialisée n’est ajoutée au preset des listes simples. |
| Plans comptables | regroupement | La vue est une arborescence comptes/classes; un regroupement transversal dupliquerait ou casserait les liens parent-enfant. |
| Plans comptables | tri | La vue est hiérarchique; un tri global des lignes casserait l’ordre parent-enfant. |
| Plans comptables | actions de lot | Aucune action de lot métier n’est proposée sur cet index. |
| Référentiels comptables | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Référentiels comptables | vues spécialisées | Aucune vue spécialisée n’est ajoutée au preset des listes simples. |
| Groupes de comptes | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Groupes de comptes | vues spécialisées | Aucune vue spécialisée n’est ajoutée au preset des listes simples. |
| Groupes de comptes | regroupement | La liste est une arborescence de classes; le parent est déjà représenté par la hiérarchie. |
| Groupes de comptes | tri | Le tri global casserait l’ordre hiérarchique des classes comptables. |
| Types de comptes | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Types de comptes | vues spécialisées | Aucune vue spécialisée n’est ajoutée au preset des listes simples. |
| Journaux | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Journaux | vues spécialisées | Les vues pilotées par métadonnées restent inchangées; le preset n’en remplace aucune. |
| Séquences | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Séquences | vues spécialisées | Aucune vue spécialisée n’est ajoutée au preset des listes simples. |
| Positions fiscales | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Positions fiscales | vues spécialisées | Aucune vue spécialisée métier n’est déclarée pour cet index dans le preset des listes simples. |
| Taux fiscaux | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Taux fiscaux | vues spécialisées | Aucune vue spécialisée métier n’est déclarée pour cet index dans le preset des listes simples. |
| Groupes de taxes | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Groupes de taxes | vues spécialisées | Aucune vue spécialisée métier n’est déclarée pour cet index dans le preset des listes simples. |
| Retenues à la source | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Retenues à la source | vues spécialisées | Aucune vue spécialisée métier n’est déclarée pour cet index dans le preset des listes simples. |
| Paiements | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Paiements | vues spécialisées | Aucune vue spécialisée métier n’est déclarée pour cet index dans le preset des listes simples. |
| Méthodes de paiement | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Méthodes de paiement | vues spécialisées | Aucune vue spécialisée métier n’est déclarée pour cet index dans le preset des listes simples. |
| Conditions de paiement | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Conditions de paiement | vues spécialisées | La page n’avait qu’une liste; le contrat conserve ce mode sans inventer de Kanban ou de vue métier. |
| Conditions de paiement | actions de lot | Aucune action de lot n’existait pour les conditions de paiement; aucune mutation de masse n’est introduite. |
| Emprunts | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Emprunts | vues spécialisées | Aucune vue métier supplémentaire n’est définie dans le preset des listes simples; les vues actuelles restent disponibles via les métadonnées. |
| Immobilisations | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Immobilisations | vues spécialisées | Aucune vue métier supplémentaire n’est définie dans le preset des listes simples; les vues actuelles restent disponibles via les métadonnées. |
| Catégories d’immobilisations | aperçu au survol | Aucune donnée complémentaire n’est définie sans doublon avec les colonnes. |
| Catégories d’immobilisations | vues spécialisées | Aucune vue métier supplémentaire n’est définie dans le preset des listes simples; les vues actuelles restent disponibles via les métadonnées. |

## Diagnostic des filtres Lot 1

Analyse statique de `HEAD` : les pages avaient déjà leurs états, callbacks et filtrages locaux, tandis que `UnifiedIndexPage` fermait le panneau au `mousedown` dès que la cible était hors du panneau. Les sélecteurs `SomaneSelect` rendent leur menu dans un portail hors panneau : leurs choix étaient donc exposés au même défaut avant migration comme après. Les boutons `FilterOption` restent dans le panneau. L’ancienne version n’a pas été rejouée dans un navigateur; le constat « avant » est une déduction du code, pas une mesure E2E historique.

| Index | Source avant (HEAD) | Filtre exercé | Avant (analyse du code) | Après (Playwright) | Cause / preuve |
|---|---|---|---|---|---|
| Comptes | `src/features/comptabilité/pages/accounts/AccountList.jsx` | Statut « Inactifs » | Portail exposé au défaut commun | Fonctionne | `SomaneSelect` portail; requête vérifiée avec `active=false`, puis état initial restauré. |
| Plans comptables | `src/features/comptabilité/pages/plans-comptables/PlanList.jsx` | Statut « Inactifs » | Portail exposé au défaut commun | Fonctionne | Même fermeture prématurée; lignes locales vérifiées puis restaurées. |
| Référentiels | `src/features/comptabilité/pages/frameworks/FrameworkList.jsx` | Statut « Inactifs » | Filtrage local présent | Fonctionne | Boutons `FilterOption` restent dans le panneau; lignes changent et sont restaurées. |
| Groupes de comptes | `src/features/comptabilité/pages/groups/GroupList.jsx` | Référentiel OHADA | Portail exposé au défaut commun | Fonctionne | Paramètre API `framework=2` vérifié et lignes restaurées sur SYS. |
| Types de comptes | `src/features/comptabilité/pages/types/TypeList.jsx` | Statut « Inactifs » | Portail exposé au défaut commun | Fonctionne | Filtre local exercé puis retiré; panneau commun garde le menu portail ouvert. |
| Journaux | `src/features/comptabilité/pages/Journaux/Index.jsx` | Statut « Inactifs » | Filtrage local présent | Fonctionne | Boutons `FilterOption`; liste réduite puis restaurée. |
| Séquences | `src/features/comptabilité/pages/Sequences/List.jsx` | « Configurées » | Filtrage local présent | Fonctionne | Boutons `FilterOption`; liste réduite puis restaurée. |

Preuve contrôlée du défaut : retirer temporairement `isSelectPopover` du moteur fait échouer le scénario Comptes; aucune requête `active=false` n’est émise et l’attente Playwright expire. Correctif rétabli : le même scénario passe et contrôle explicitement le paramètre `active=false` dans la requête interceptée. Le test Groupes contrôle également `framework=2`.

Tests Playwright paramétrés Lot 1 : filtres avec retrait/restauration 7/7, recherche 7/7, tri activé 5/5 (inversion de direction), regroupement 5/5 activés (choix, état actif et rendu Kanban); les deux arborescences vérifient l’absence du regroupement désactivé. Le test Favoris enregistre puis restaure le statut personnalisé et le regroupement Pays sur Référentiels, et vérifie les lignes et les colonnes Kanban. Plans comptables et Groupes de comptes n’ont pas de tri global ni de regroupement, pour préserver leur hiérarchie. Réponses API simulées.

Tests Playwright Lot 2 : chacun des 7 index vérifie un filtre métier (réduction puis exclusion de l’autre ligne fixture), recherche (correspondance), changement de tri, choix d’un regroupement et enregistrement/restauration d’un favori contenant filtre + regroupement. Réponses API simulées.

Tests Playwright Lot 3 : Immobilisations, Catégories d’immobilisations et Emprunts vérifient chacun filtre, recherche, tri, regroupement et restauration d’un favori (filtre + regroupement). Les fixtures API sont simulées. Le Lettrage est exclu des tests génériques pour préserver son panneau métier et ses regroupements hiérarchiques.

Vérification finale de cette passe : Playwright **27/27** en séquentiel; tests unitaires **25 suites / 110 tests**; build de production réussi avec avertissements ESLint déjà présents dans le dépôt et base Browserslist datée. La mesure compare désormais les index des Lots 1 à 3 à Pièces.

Couverture : **structure** (contrat, zones, dimensions comparées à Pièces à 1 px), **interaction** (ouvrir/choisir/effacer, changement de vue, favori), **comportement** (paramètres API explicitement contrôlés pour les filtres Lot 1 comptes/groupes; lignes filtrées, recherche, inversion du tri, groupement et favoris Lots 1 à 3). Ne sont pas couverts ici : API réelle, toutes les valeurs de regroupement/tri, scénarios de permissions et mesure E2E de l’ancienne révision.

## En-tête Partenaires

| Route | Avant : y / hauteur de la ligne | Après : y / hauteur | Pull calculé après |
|---|---:|---:|---:|
| Pièces comptables (référence) | 48 / 42 px | 48 / 42 px | 24 px |
| `/partners` | 72 / 42 px | 48 / 42 px | 24 px |
| `/comptabilite/partenaires` | 72 / 42 px | 48 / 42 px | 24 px |

Cause prouvée : aucun bouton, résumé ni padding interne supplémentaire ne créait l’écart. Le parent `.somane-page-layout` avait `--somane-page-pull: 0px` sur Core; `UnifiedIndexPage` neutralisait le retrait commun et `src/pages/Partners/List.jsx` le neutralisait à nouveau avec `pullToHeader={0}`. Le DOM calculé donnait alors `margin-block-start: 0px`, ligne à `y=72`; Pièces utilise `--somane-page-pull: 24px`, marge haute `-24px`, ligne à `y=48`. Correctif aux sources communes : retrait de la condition Core dans `src/components/UnifiedIndexPage.jsx`, retrait de la surcharge dans `src/pages/Partners/List.jsx`. Après correction, les deux routes Partenaires ont `y=48`, hauteur 42px, même que Pièces. `/partners` conserve son retrait horizontal (x=265px) dû au shell avec sidebar.

Le test E2E compare à 1px près la position verticale de la ligne et des contrôles (résumé, recherche, pagination), ainsi que la hauteur de la ligne, sur les deux routes; il vérifie aussi que les 17 index migrés des Lots 1 à 3 restent alignés à Pièces. Captures avant/après dans `e2e/screenshots/partners-header-*.png`.

## Compléments avant Lot 3

`pullToHeader` a été supprimé de `UnifiedIndexPage`; les pages d’index ne peuvent plus fournir de retrait vertical local. Le nom existe encore dans `UnifiedFormPage` et ses deux appels `src/pages/Partners/Create.jsx` et `src/pages/Partners/Show.jsx` : ce sont des formulaires/fiches, hors contrat d’index.

Mesure seule d’Entités (`/entities`) à 1440×900 : en-tête y=48 px, référence Pièces y=48 px, écart 0 px. Aucun contenu n’a été modifié. Capture : `e2e/screenshots/entities-header-y-diagnostic.png`.

## Comparaison visuelle

Les rectangles de l’en-tête, résumé, recherche, pagination, panneau de filtres, colonne de regroupement et Favoris sont comparés à Pièces comptables avec une tolérance de 1 px. Captures : `e2e/screenshots/lot1-reference-filter-panel.png` et `e2e/screenshots/lot1-filter-*.png`.

## CSS Lot 1 après centralisation

- Les deux exceptions initiales ont été supprimées. L’espacement de `.somane-list-header-description` est désormais uniforme dans `src/styles/design-system.css` (marge 0, interligne 1), Journaux inclus.
- La largeur desktop de `.somane-list-pagination` utilise désormais `--somane-list-pagination-width: 124.8px` dans `src/styles/design-tokens.css`, appliqué à toutes les listes sous contrat par `.unified-index-root[data-index-contract] .somane-list-pagination` dans `src/styles/design-system.css` (aucun ciblage d’entité).
- `.somane-search-panel__section` : hauteur fixe partagée de 280px, colonnes identiques; le contenu défile dans la zone dédiée. Cette règle a été remontée dans `src/styles/design-system.css` et la comparaison Playwright prouve les dimensions identiques.
- Règles CSS spécifiques à une entité restantes : **aucune**. Il reste un sélecteur générique au niveau du contrat pour uniformiser la pagination entre index déclarés; aucun sélecteur ne vise une entité. Le test paramétré des index migrés compare leurs dimensions à Pièces à 1 px.

## Portée réelle du 19/20

- Le compteur couvre le branchement d’une définition au registre, avec fonctions requises, valeurs de contenu et désactivations justifiées. Il ne certifie pas à lui seul toutes les interactions ni la fidélité métier.
- Actions du titre : le contrat déclare des clés autorisées et le composant commun fournit la zone de rendu; la matrice ne prouve pas que chaque action déclarée est identique ou testée sur chaque index.
- Actions de lot : seulement le rendu/activation configurés; les scénarios Lot 2 ne testent pas les effets métier de ces mutations. Les actions existantes des pages n’ont pas toutes été normalisées par ce preset.
- Aperçus : désactivés avec raison sur les index simples des Lots 1 et 2; aucune carte d’aperçu métier n’est couverte pour ces index.
- Rapports : le script génère le compte structurel et le tableau des désactivations; il ne constitue pas une validation fonctionnelle des opérations ni un rapport d’accès au backend.

## Conditions de paiement

La page entre dans `standardReferenceIndex` sans perte métier : liste uniquement (un mode unique est valide), recherche, filtres Actives/Inactives/Sur facture, résumé, tri, pagination, regroupement, Favoris, création, actualisation et liens vers Paiements/Méthodes. Les cinq colonnes, dont Aperçu, restent présentes. Le panneau propriétaire, le menu de colonnes et la pagination dédiés ont été remplacés par les mécanismes partagés de `UnifiedIndexPage`. Les vues spécialisées, l’aperçu au survol et les actions de lot sont désactivés avec raison dans le manifeste.

## Validation sur données réelles

Playwright authentifié le 7 décembre 2026 contre l’API locale, sans interception des routes API. Le login E2E et la sélection d’entité ont réussi. L’audit stable couvre les 19 index `conforming` du manifeste comptable, plus `/partners` : 20 routes. Toutes affichent des lignes réelles, terminent sans état de chargement ni erreur console; les réponses API observées sont 200.

| Index | Route | Lignes visibles |
|---|---|---:|
| Pièces | `/comptabilite/pieces` | 15 |
| Écritures | `/comptabilite/ecritures` | 15 |
| Comptes | `/comptabilite/accounts` | 25 |
| Plans comptables | `/comptabilite/plans` | 50 |
| Référentiels | `/comptabilite/frameworks` | 1 |
| Groupes de comptes | `/comptabilite/groups` | 8 |
| Types de comptes | `/comptabilite/types` | 25 |
| Journaux | `/comptabilite/journaux` | 7 |
| Séquences | `/comptabilite/sequences` | 6 |
| Positions fiscales | `/comptabilite/positions-fiscales` | 1 |
| Taux fiscaux | `/comptabilite/taux-fiscaux` | 2 |
| Groupes de taxes | `/comptabilite/tax-groups` | 1 |
| Retenues | `/comptabilite/withholding-taxes` | 1 |
| Paiements | `/comptabilite/paiements` | 2 |
| Méthodes de paiement | `/comptabilite/methodes-paiement` | 2 |
| Conditions de paiement | `/comptabilite/conditions-paiement` | 1 |
| Emprunts | `/comptabilite/emprunts` | 5 |
| Immobilisations | `/comptabilite/immobilisations` | 1 |
| Catégories d’immobilisations | `/comptabilite/categories-immobilisations` | 2 |
| Partenaires (Core) | `/partners` | 11 |

Les cartes réelles de Pièces et d’Écritures fonctionnent : la pièce survolée présente ses cinq lignes et leurs numéros de compte; l’aperçu d’une écriture montre les quatre contreparties, tandis que l’équilibre est calculé sur les cinq lignes de la pièce. Captures : `C:/Users/senio/Documents/Codex/e2e-real-accounting/card-piece.png` et `card-entry-lines.png`.

Écart Partenaires : l’aperçu actuel ne présente pas l’adresse ni le RCCM, qui ne sont pas déclarés dans sa définition de carte. Le NIF est prévu, mais est vide sur l’enregistrement survolé. Aucun contenu n’a été ajouté à la page. Capture locale `card-partner.png` contient des données de partenaire et doit rester privée.

Sur Taux fiscaux réels, le filtre Achat réduit la liste et son effacement la restaure; la recherche réduit les résultats et le regroupement s’active. La sauvegarde/restauration d’un favori avec regroupement n’a pas été attestée de manière fiable sur les données réelles. Le champ de recherche est volontairement représenté par la puce du favori actif; le test Playwright sur fixtures confirme que la recherche sauvegardée filtre toujours les lignes. Export CSV d’Écritures : sélection réelle exportée seule, ligne voisine non sélectionnée absente.

Un défaut commun de hitbox empêchait le clic utilisateur sur le tri : la poignée de redimensionnement héritait de `width:100%` et `height:100%` de la règle générique des boutons enfants. Correction commune dans `src/styles/design-system.css`; le test du Lot 1 utilise maintenant de vrais clics navigateur. Tests ciblés Playwright : 9/9; tests unitaires `UnifiedIndexPage` : 4/4; build production réussi avec avertissements ESLint existants. Le serveur CRA existant ne répondait plus; le build statique isolé a été bloqué au login par CORS. La validation visuelle post-correctif et la reprise Playwright réelle après correctif restent donc non vérifiées.

La sortie JSON sans corps de réponses ni données personnelles est dans `C:/Users/senio/Documents/Codex/e2e-real-accounting/index-audit-stable.json`; les captures d’index réelles correspondantes sont les fichiers `*-stable.png` du même dossier. Le diagnostic atteste 19 index du manifeste + Partenaires testé séparément; il ne suffit pas à déclarer « 16/20 conformes sur données réelles » avec comparaison visuelle exhaustive.

## Proposition de préparation Core

Aucun index Core n’est modifié dans cette passe. Ordre proposé, soumis à validation :

1. Devises (`/currencies`) comme pilote du preset de référence, après caractérisation des opérations CRUD et actions existantes; conserver le contenu et les comportements métier.
2. Pays (`/countries`) après séparation explicite de la liste des subdivisions; ne pas aplatir les relations parent/enfant dans le preset.
3. Entités (`/entities`) après les listes simples : elles utilisent déjà `UnifiedIndexPage`, mais le changement d’entité et les permissions nécessitent des tests de caractérisation spécifiques.
4. Partenaires : déjà sur le composant d’index commun; définir et vérifier les champs complémentaires réels de l’aperçu avant de le déclarer validé.
5. Banques, banques partenaires, utilisateurs/sécurité, traductions, tâches et menus : hors premier lot générique, car ils comportent des relations, permissions, hiérarchies ou éditeurs spécialisés.

Preset proposé : liste, recherche, filtres, favoris, regroupement seulement s’il ne casse pas une hiérarchie, tri, pagination, résumé et états communs. Les actions restent typées par entité; l’aperçu est désactivé avec raison tant que son caractère complémentaire n’est pas démontré. Ne pas forcer les autres index dans ce preset.

## Vérifications différées

- Backend réel / 401 : vérification différée; le test navigateur utilise des réponses API simulées.
- Le regroupement est exercé sur chaque index qui l’active, mais le test Kanban vérifie la présence d’au moins une colonne de groupe; il ne valide pas toutes les valeurs métier ni les agrégations de chaque champ.
- Le test de tri vérifie l’activation et l’inversion de direction, pas l’ordre de toutes les valeurs métier pour chaque type de colonne.
- Grand livre, Balances et États financiers : étape dédiée ultérieure.
- La comparaison Partenaires vérifie l’axe vertical et la hauteur, car `/partners` garde une largeur différente à cause de son shell avec sidebar.
- Lot 2 : les interactions passent avec des fixtures navigateur, pas avec le backend réel. L’endpoint de données réel et le cas 401 restent différés comme demandé.
- Passe sur backend réel : fournir un compte de test non-production avec accès Comptabilité, l’entité/entreprise de test et des enregistrements représentatifs. On peut se connecter via l’UI; si l’E2E doit s’authentifier directement, fournir un token court de test dans une variable d’environnement/secret local (pas dans le chat ni dans le dépôt), plus l’URL backend et les instructions d’authentification. Il faut aussi autoriser les cas de données qui couvrent filtres, états, relations et listes vides; des écritures de test ne sont nécessaires que si l’on doit tester des actions mutantes.

