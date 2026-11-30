// Fonction Supabase "import-recette" – version 1.9.0 (dernière modification de cette fonction)
// Reçoit { url } et renvoie la recette trouvée dans la page :
// { titre, image_url, portions, temps_total, ingredients: string[], etapes: string[], url_source }
// Avec { url, mode: "produit" } (page produit d'une enseigne), renvoie :
// { nom, marque, image_url, taille, fil_ariane, url_source }
// Lit les données structurées schema.org "Recipe" (JSON-LD) publiées par Jow, Marmiton, etc.
//
// À déployer avec « Verify JWT » DÉSACTIVÉ : la fonction vérifie elle-même que l'appel
// vient d'un utilisateur connecté (compatible avec les nouvelles clés Supabase).

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reponse(corps: unknown, status = 200) {
  return new Response(JSON.stringify(corps), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

// Cherche récursivement un objet du type voulu (Recipe, Product…) ; gère @graph et les tableaux
function trouverType(noeud: any, voulu: string): any | null {
  if (!noeud || typeof noeud !== "object") return null;
  if (Array.isArray(noeud)) {
    for (const n of noeud) {
      const r = trouverType(n, voulu);
      if (r) return r;
    }
    return null;
  }
  const type = noeud["@type"];
  if (type === voulu || (Array.isArray(type) && type.includes(voulu))) return noeud;
  for (const cle of ["@graph", "mainEntity", "itemListElement", "itemOffered"]) {
    if (noeud[cle]) {
      const r = trouverType(noeud[cle], voulu);
      if (r) return r;
    }
  }
  return null;
}

// Tous les blocs JSON-LD de la page
function blocsJsonLd(html: string): any[] {
  const blocs: any[] = [];
  for (const s of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      blocs.push(JSON.parse(s[1].trim()));
    } catch {
      // JSON invalide : ignoré
    }
  }
  return blocs;
}

function produit(html: string, url: string) {
  const blocs = blocsJsonLd(html);
  const p = trouverType(blocs, "Product");
  const fil = trouverType(blocs, "BreadcrumbList");
  const filTexte = (fil?.itemListElement ?? [])
    .map((e: any) => texte(e.name ?? e.item?.name ?? ""))
    .filter(Boolean)
    .join(" > ");
  const poids = p?.weight ? `${p.weight.value ?? ""} ${p.weight.unitText ?? p.weight.unitCode ?? ""}`.trim() : "";
  const titreBrut = metaOg(html, "og:title") ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "";
  return {
    nom: texte(p?.name ?? titreBrut),
    marque: texte(typeof p?.brand === "string" ? p.brand : p?.brand?.name ?? ""),
    image_url: image(p?.image) ?? metaOg(html, "og:image"),
    taille: texte(p?.size ?? poids ?? ""),
    description: texte(p?.description ?? metaOg(html, "og:description") ?? "").slice(0, 300),
    fil_ariane: filTexte,
    url_source: url,
  };
}

const ENTITES: Record<string, string> = {
  eacute: "é", egrave: "è", ecirc: "ê", euml: "ë", agrave: "à", acirc: "â", ccedil: "ç",
  icirc: "î", iuml: "ï", ocirc: "ô", ugrave: "ù", ucirc: "û", oelig: "œ", Eacute: "É",
  deg: "°", rsquo: "’", lsquo: "‘", hellip: "…", laquo: "«", raquo: "»", frac12: "½", frac14: "¼", frac34: "¾",
};

function decoderEntites(t: string): string {
  return t
    .replace(/&([a-zA-Z0-9]+);/g, (m, nom) => ENTITES[nom] ?? m)
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function texte(v: unknown): string {
  return decoderEntites(String(v ?? "")).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

// "PT1H15M" -> 75
function dureeMinutes(iso?: string): number | null {
  if (!iso || typeof iso !== "string") return null;
  const m = iso.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/);
  if (!m) return null;
  const total = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  return total || null;
}

function portions(y: unknown): number {
  const v = Array.isArray(y) ? y[0] : y;
  const n = parseInt(String(v ?? "").match(/\d+/)?.[0] ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : 4;
}

function image(img: any): string | null {
  if (!img) return null;
  if (typeof img === "string") return img;
  if (Array.isArray(img)) return image(img[0]);
  return img.url ?? null;
}

function etapes(instr: any): string[] {
  if (!instr) return [];
  if (typeof instr === "string") return instr.split(/\n+/).map(texte).filter(Boolean);
  if (Array.isArray(instr)) {
    return instr.flatMap((e) => {
      if (typeof e === "string") return [texte(e)];
      if (e["@type"] === "HowToSection") return etapes(e.itemListElement);
      return [texte(e.text ?? e.name)];
    }).filter(Boolean);
  }
  return [];
}

function metaOg(html: string, prop: string): string | null {
  const re = new RegExp(`<meta[^>]+property=["']${prop}["'][^>]+content=["']([^"']+)["']`, "i");
  return html.match(re)?.[1] ?? null;
}

// Vérifie que la requête vient d'un utilisateur connecté de l'appli
async function utilisateurConnecte(req: Request): Promise<boolean> {
  const auth = req.headers.get("Authorization") ?? "";
  const url = Deno.env.get("SUPABASE_URL");
  const cle = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!auth.startsWith("Bearer ") || !url) return false;
  const rep = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: auth, apikey: cle } });
  return rep.ok;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  try {
    if (!(await utilisateurConnecte(req))) {
      return reponse({ erreur: "Connexion requise : reconnecte-toi à l'appli." }, 401);
    }

    const { url, mode } = await req.json();
    if (!url || !/^https?:\/\//i.test(url)) return reponse({ erreur: "Adresse invalide" }, 400);

    const page = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GestionMaison/1.0; usage personnel)",
        "Accept-Language": "fr-FR,fr;q=0.9",
      },
    });
    if (page.status === 403 || page.status === 429) {
      return reponse({ erreur: `Ce site refuse la lecture automatique (erreur ${page.status}). Saisis-le à la main.` }, 502);
    }
    if (!page.ok) return reponse({ erreur: `La page répond ${page.status}` }, 502);
    const html = await page.text();

    if (mode === "produit") {
      const p = produit(html, url);
      if (!p.nom) return reponse({ erreur: "Aucun produit lisible sur cette page. Saisis-le à la main." }, 422);
      return reponse(p);
    }

    const recette = trouverType(blocsJsonLd(html), "Recipe");

    if (!recette) {
      return reponse({
        erreur: "Aucune recette lisible sur cette page. Saisis-la à la main.",
        titre: texte(metaOg(html, "og:title") ?? ""),
        image_url: metaOg(html, "og:image"),
        url_source: url,
      }, 422);
    }

    return reponse({
      titre: texte(recette.name),
      image_url: image(recette.image),
      portions: portions(recette.recipeYield),
      temps_total: dureeMinutes(recette.totalTime) ??
        ((dureeMinutes(recette.prepTime) ?? 0) + (dureeMinutes(recette.cookTime) ?? 0) || null),
      ingredients: (recette.recipeIngredient ?? recette.ingredients ?? []).map(texte).filter(Boolean),
      etapes: etapes(recette.recipeInstructions),
      // Catégorie, cuisine et mots-clés donnés par le site : aident à classer la recette
      mots_cles: [recette.recipeCategory, recette.recipeCuisine, recette.keywords].flat().filter(Boolean).map(texte).join(", "),
      url_source: url,
    });
  } catch (e) {
    return reponse({ erreur: `Import impossible : ${(e as Error).message}` }, 500);
  }
});
