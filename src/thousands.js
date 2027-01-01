// Les grands nombres des jeux : un point au millier, « 1.000 » (demande de Mehdi, 2027-01-01, 20:14).
export const thousands = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
