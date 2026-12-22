// ============================================================
// Liste des catégories d'un événement BibaCal, modifiable depuis la plateforme de gestion (concert, soirée DJ, souper…).
//
// Même principe que la catégorie d'un shop (voir shopLists.js) : la liste de départ est dans le code (constants.js : EVENT_CATEGORIES) ; la plateforme
// de gestion la complète dans la base (table custom_list_items, list_key « event_category » : élément ajouté à la main (code « perso_… »), élément de
// départ renommé ou masqué ; table custom_list_order : l'ordre d'affichage des puces de filtre). Chaque événement garde SA liste de codes, dans l'ordre
// qu'on lui a donné (colonne events_directory.categories). Ce fichier ne contient que la clé (aucun accès réseau).
// ============================================================
export const EVENT_CATEGORY_LIST_KEY = "event_category";
