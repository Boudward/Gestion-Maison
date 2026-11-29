// Conversion des quantités de recette vers l'unité de base de l'ingrédient,
// puis vers ce qu'on achète en magasin (conditionnement du commerce).

const MASSE = { mg: 0.001, g: 1, kg: 1000 };
const VOLUME = { ml: 1, cl: 10, dl: 100, l: 1000, cs: 15, cc: 5, verre: 200 };
// Unités qui comptent des pièces quand l'ingrédient se compte à la pièce
const COMPTES = ['gousse', 'tranche', 'sachet', 'boite', 'botte', 'pot', 'morceau'];

// Quantité exprimée dans l'unité de base de l'ingrédient, ou null si non convertible
export function versBase(quantite, unite, ing) {
  if (quantite == null || !ing) return null;
  const base = ing.unite_base;
  const densite = Number(ing.densite) || 1;
  const poidsPiece = Number(ing.poids_piece) || null;

  if (!unite) {
    if (base === 'piece') return quantite;
    if (base === 'g' && poidsPiece) return quantite * poidsPiece;
    return null;
  }
  if (MASSE[unite]) {
    const g = quantite * MASSE[unite];
    if (base === 'g') return g;
    if (base === 'ml') return g / densite;
    if (base === 'piece' && poidsPiece) return g / poidsPiece;
    return null;
  }
  if (VOLUME[unite]) {
    const ml = quantite * VOLUME[unite];
    if (base === 'ml') return ml;
    if (base === 'g') return ml * densite;
    if (base === 'piece' && poidsPiece) return (ml * densite) / poidsPiece;
    return null;
  }
  if (COMPTES.includes(unite) && base === 'piece') return quantite;
  return null;
}

function nombre(n, decimales = 1) {
  return Number(n.toFixed(decimales)).toLocaleString('fr-FR');
}

// Affichage d'une quantité dans l'unité de base : 1250 g -> "1,25 kg"
export function afficherBase(q, base) {
  if (base === 'g') return q >= 1000 ? `${nombre(q / 1000, 2)} kg` : `${Math.round(q)} g`;
  if (base === 'ml') {
    if (q >= 1000) return `${nombre(q / 1000, 2)} L`;
    if (q >= 100) return `${nombre(q / 10, 0)} cl`;
    return `${Math.round(q)} ml`;
  }
  return nombre(q, 1);
}

// Ce qu'on achète : "2 × paquet de 1 kg", "450 g", "3"
export function quantiteAchat(qBase, ing) {
  const format = Number(ing?.format_qte) || null;
  const libelle = ing?.format_libelle;
  if (!qBase || qBase <= 0) return format && libelle ? `1 ${libelle}` : '';

  if (format && libelle) {
    const n = Math.max(1, Math.ceil(qBase / format - 1e-9));
    return n === 1 ? `1 ${libelle}` : `${n} × ${libelle}`;
  }
  if (ing.unite_base === 'piece') return String(Math.ceil(qBase - 1e-9));
  // Vendu au poids ou au volume : arrondi au-dessus (10 g / 10 ml près, 50 g au-delà du kilo)
  const pas = qBase >= 1000 ? 50 : 10;
  const arrondi = Math.ceil(qBase / pas - 1e-9) * pas;
  let texte = afficherBase(arrondi, ing.unite_base);
  if (ing.unite_base === 'g' && ing.poids_piece) {
    const pieces = Math.ceil(qBase / Number(ing.poids_piece) - 1e-9);
    texte += ` (≈ ${pieces} pièce${pieces > 1 ? 's' : ''})`;
  }
  return texte;
}
