# Lot 3: Lettrage hors preset simple

Immobilisations, Catégories d'immobilisations et Emprunts restent sur leurs
définitions d'index existantes. Aucun contenu ni aucune vue n'est retiré. Le
test comportemental Playwright couvre filtre, recherche, tri, regroupement et
favoris pour ces trois pages.

Lettrage reste hors du preset des listes simples. La page combine deux filtres
de dates indépendants (date comptable et date de facture), chacun avec des
périodes année/trimestre/mois/semaine/jour/plage personnalisée. Les
regroupements forment des niveaux hiérarchiques et calculent des totaux par
groupe; la sélection déclenche des opérations métier de lettrage, lettrage
automatique et délettrage. Le mettre de force dans le preset actuel risquerait
de modifier la sélection, les règles d'équilibre ou les actions existantes.

Pour une intégration ultérieure, le contrat devra ajouter :

- des filtres de période typés, avec choix de la date source et bornes inclusives;
- des regroupements hiérarchiques capables de déclarer agrégats et règles de
  propagation/tri par niveau;
- des actions de lot typées (lettrer, lettrer automatiquement, délettrer), avec
  préconditions de sélection, confirmation, permissions et invalidations;
- une réponse de données portant les soldes résiduels et informations de
  lettrage nécessaires sans recalcul divergent côté client.

À ce stade, le test Lot 3 existant utilise des données simulées. Lettrage n'est
pas inclus dans ce test et n'a pas été validé sur données réelles.
