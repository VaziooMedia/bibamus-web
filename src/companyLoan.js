// La banque de BarLife (idée de Mehdi, 2027-01-01, 18:09 et 18:19) : elle complète l'apport privé d'une ouverture. Plus elle prête, plus le taux monte ; les intérêts sont fixés au départ.
// Le même calcul que le serveur (`open_bar_company`, script bibamus-sql-fizz-6-societe.sql), ici seulement pour l'affichage.
export const MIN_SHARE = 0.1; // ma part, au moins
export const minOwn = (total) => Math.ceil(total * MIN_SHARE);
export function loanFor(total, own, maxRate) {
  const loan = total - own;
  const share = loan / Math.max(1, total);
  const interest = Math.round((loan * share * maxRate) / 90);
  return { loan, interest, rate: Math.round((share * 100 * maxRate) / 90), debt: loan + interest };
}
