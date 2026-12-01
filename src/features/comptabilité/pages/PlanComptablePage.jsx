// src/features/comptabilite/pages/PlanComptablePage.jsx
//
// Ancienne page « Plan comptable ». Elle réimplémentait la liste des comptes
// (tableau, filtres, pagination, modales) alors que `accounts/AccountList.jsx`
// fait exactement la même chose avec `UnifiedIndexPage`.
//
// L'URL /comptabilite/plan-comptable est conservée : elle rend désormais la
// page unique des comptes comptables.
export { default } from './accounts/AccountList';
