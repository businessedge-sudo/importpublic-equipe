// Outils partagés : client Supabase, formatage, libellés, petites aides d'interface.
(function () {
  const cfg = window.IMPORT_PUBLIC_CONFIG;
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  const fcfa = (n) =>
    n == null ? '-' : new Intl.NumberFormat('fr-FR').format(Number(n)).replace(/ | /g, ' ') + ' F';

  const date = (d, avecHeure) => {
    if (!d) return '-';
    const o = { day: 'numeric', month: 'short' };
    if (avecHeure) { o.hour = '2-digit'; o.minute = '2-digit'; }
    return new Date(d).toLocaleDateString('fr-FR', o);
  };

  const joursRestants = (d) => {
    const ms = new Date(d) - Date.now();
    if (ms <= 0) return 'Clôturée';
    const j = Math.floor(ms / 86400000);
    if (j >= 1) return j === 1 ? 'Plus que 1 jour' : `Plus que ${j} jours`;
    const h = Math.max(1, Math.floor(ms / 3600000));
    return `Plus que ${h} h`;
  };

  // Échappe le texte saisi par les utilisateurs avant de l'insérer dans le HTML
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Numéro togolais saisi librement -> +228XXXXXXXX
  // Pays desservis (code ISO, nom, indicatif) et régions proposées (saisie libre possible)
  const PAYS = [
    ['TG', 'Togo', '228'], ['BJ', 'Bénin', '229'], ['GH', 'Ghana', '233'],
    ['BF', 'Burkina Faso', '226'], ['CI', "Côte d'Ivoire", '225'], ['NE', 'Niger', '227']
  ];
  const REGIONS = {
    TG: ['Grand Lomé', 'Maritime (hors Lomé)', 'Plateaux', 'Centrale', 'Kara', 'Savanes'],
    BJ: ['Littoral (Cotonou)', 'Atlantique', 'Ouémé', 'Plateau', 'Mono', 'Couffo', 'Zou', 'Collines', 'Borgou', 'Alibori', 'Atacora', 'Donga'],
    GH: ['Greater Accra', 'Ashanti', 'Volta', 'Oti', 'Eastern', 'Central', 'Western', 'Western North', 'Bono', 'Bono East', 'Ahafo',
         'Northern', 'Savannah', 'North East', 'Upper East', 'Upper West']
  };
  const nomPays = (c) => (PAYS.find((p) => p[0] === c) || [c, c || '-'])[1];
  const optionsPays = (sel) => PAYS.map(([c, n]) => `<option value="${c}"${c === (sel || 'TG') ? ' selected' : ''}>${n}</option>`).join('');
  const listeRegions = (pays) => (REGIONS[pays] || []).map((r) => `<option value="${r}">`).join('');

  // Numéro saisi librement -> format international (+indicatif), selon le pays choisi
  const normTel = (t, pays) => {
    const brut = String(t || '').trim();
    let d = brut.replace(/\D/g, '');
    if (!d) return '';
    if (brut.startsWith('+')) return '+' + d;
    if (d.startsWith('00')) return '+' + d.slice(2);
    const ind = (PAYS.find((p) => p[0] === (pays || 'TG')) || PAYS[0])[2];
    if (d.startsWith(ind) && d.length > 9) return '+' + d;
    if (pays === 'GH' && d.startsWith('0')) d = d.slice(1);
    return '+' + ind + d;
  };
  const waLien = (tel, texte) =>
    'https://wa.me/' + String(tel || '').replace(/\D/g, '') + (texte ? '?text=' + encodeURIComponent(texte) : '');

  const ETAPES_CAMPAGNE = [
    ['ouverte', 'Commandes ouvertes'],
    ['quota_atteint', 'Quota atteint'],
    ['commandee', 'Commandé au fournisseur'],
    ['entrepot_chine', 'Reçu à l\'entrepôt en Chine'],
    ['en_transit', 'En route vers Lomé'],
    ['arrivee', 'Arrivé à Lomé, prêt au retrait'],
    ['terminee', 'Terminé']
  ];
  const ETAPES_DEMANDE = [
    ['nouvelle', 'Demande reçue'],
    ['devis_envoye', 'Devis envoyé'],
    ['acceptee', 'Devis accepté'],
    ['payee', 'Paiement validé'],
    ['commandee', 'Commandé au fournisseur'],
    ['entrepot_chine', 'Reçu à l\'entrepôt en Chine'],
    ['en_transit', 'En route vers Lomé'],
    ['arrivee', 'Arrivé à Lomé, prêt au retrait'],
    ['livree', 'Livré']
  ];
  const LIB = {
    brouillon: 'Brouillon', ouverte: 'Ouverte', quota_atteint: 'Quota atteint', echec_quota: 'Quota non atteint',
    commandee: 'Commandée', entrepot_chine: 'Entrepôt Chine', en_transit: 'En transit', arrivee: 'Arrivée à Lomé',
    terminee: 'Terminée',
    en_attente_paiement: 'En attente de paiement', payee: 'Payée', a_rembourser: 'À rembourser',
    remboursee: 'Remboursée', annulee: 'Annulée', livree: 'Livrée',
    nouvelle: 'Nouvelle', devis_envoye: 'Devis envoyé', acceptee: 'Acceptée', refusee: 'Refusée',
    initie: 'En vérification', confirme: 'Validé', echoue: 'Rejeté', rembourse: 'Remboursé',
    tmoney: 'T-Money', flooz: 'Flooz', aerien: 'Aérien', maritime: 'Maritime',
    client: 'Client', groupeur: 'Assistant', admin: 'Admin', assistant: 'Assistant', representant: 'Représentant',
    partenaire: 'Représentant',
    // Commandes assistées
    a_confirmer: 'À confirmer', en_attente_client: 'À confirmer par le client', confirmee: 'Confirmée',
    // Colis
    attendu: 'En route vers le point', recu: 'Prêt au retrait', remis: 'Remis', non_recupere: 'Non récupéré', litige: 'Litige',
    // Commissions et ambassadeurs
    en_attente: 'En attente', validee: 'Validée', acquisition: 'Nouveau client', assistance: 'Assistance',
    actif: 'Actif', suspendu: 'Suspendu', due: 'À payer', especes: 'Espèces', virement: 'Virement',
    // Produits à l'étude
    idee: 'Idée', recherche: 'Recherche', analyse: 'Analyse', estimation: 'Estimation des coûts', lancee: 'Lancée', abandonnee: 'Abandonnée',
    fournisseur: 'Fournisseur', transport: 'Transport', douane: 'Douane', local: 'Frais locaux', autre: 'Autre'
  };
  const lib = (k) => LIB[k] || k;
  const TON = {
    ouverte: 'info', quota_atteint: 'ok', echec_quota: 'ko', terminee: 'neutre', brouillon: 'neutre',
    en_attente_paiement: 'alerte', payee: 'ok', a_rembourser: 'ko', remboursee: 'neutre', annulee: 'neutre', livree: 'ok',
    nouvelle: 'alerte', devis_envoye: 'info', acceptee: 'alerte', refusee: 'neutre',
    initie: 'alerte', confirme: 'ok', echoue: 'ko',
    a_confirmer: 'alerte', en_attente_client: 'alerte', confirmee: 'ok',
    attendu: 'info', recu: 'alerte', remis: 'ok', non_recupere: 'ko', litige: 'ko',
    en_attente: 'alerte', validee: 'info', actif: 'ok', suspendu: 'ko', due: 'alerte',
    idee: 'neutre', recherche: 'info', analyse: 'info', estimation: 'alerte', lancee: 'ok', abandonnee: 'neutre'
  };
  // { Taille: '42', Couleur: 'Noir' } -> « Taille : 42 · Couleur : Noir »
  const txtVariante = (v) => Object.entries(v || {}).map(([k, x]) => `${k} : ${x}`).join(' · ');
  const badge = (statut) => `<span class="badge badge-${TON[statut] || 'info'}">${esc(lib(statut))}</span>`;

  // Frise de suivi : étapes passées (datées), étape courante, étapes à venir
  const frise = (etapes, statutCourant, historique) => {
    const idx = etapes.findIndex(([k]) => k === statutCourant);
    const dates = {};
    (historique || []).forEach((h) => { if (!dates[h.statut]) dates[h.statut] = h.created_at; });
    return `<ol class="frise">${etapes
      .map(([k, l], i) => {
        const etat = idx < 0 ? 'avenir' : i < idx ? 'fait' : i === idx ? 'courant' : 'avenir';
        return `<li class="${etat}"><span class="pastille"></span><div><b>${esc(l)}</b>${
          dates[k] ? `<small>${date(dates[k], true)}</small>` : ''}</div></li>`;
      })
      .join('')}</ol>`;
  };

  const jauge = (payee, quota) => {
    const p = Math.min(100, Math.round((100 * (payee || 0)) / (quota || 1)));
    return `<div class="jauge" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100">
      <div class="jauge-barre" style="width:${p}%"></div></div>
      <div class="jauge-texte"><b>${payee || 0}</b> / ${quota} réservés · ${p}%</div>`;
  };

  // Messages d'erreur lisibles
  const msgErreur = (e) => {
    const m = (e && (e.message || e.error_description || e.msg)) || String(e);
    if (/Invalid login credentials/i.test(m)) return 'Email ou mot de passe incorrect.';
    if (/Email not confirmed/i.test(m)) return 'Confirmez d\'abord votre email (regardez votre boîte de réception).';
    if (/User already registered/i.test(m)) return 'Un compte existe déjà avec cet email. Connectez-vous.';
    if (/Database error saving new user/i.test(m)) return 'Ce numéro WhatsApp est déjà enregistré chez nous. Si nous vous avons envoyé un lien de suivi sur WhatsApp, ouvrez-le et touchez « Créer mon accès » : votre historique sera conservé. Sinon, écrivez-nous sur WhatsApp.';
    if (/Password should be/i.test(m)) return 'Le mot de passe doit faire au moins 6 caractères.';
    if (/rate limit/i.test(m)) return 'Trop de tentatives. Réessayez dans quelques minutes.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Connexion internet instable. Réessayez.';
    return m;
  };

  const toast = (texte, ton) => {
    const t = document.createElement('div');
    t.className = 'toast ' + (ton || '');
    t.textContent = texte;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('visible'), 10);
    setTimeout(() => { t.classList.remove('visible'); setTimeout(() => t.remove(), 300); }, 3500);
  };

  // Réduit une photo avant envoi (connexions lentes) : 1280 px max, JPEG
  // Réduit l'image en JPEG. Si le navigateur ne sait pas la lire (HEIC d'iPhone, format exotique),
  // on garde le fichier d'origine quand c'est un JPEG, PNG ou WebP de moins de 5 Mo, sinon message clair.
  const compresserImage = (fichier, max = 1280, qualite = 0.8) =>
    compresserImageBrut(fichier, max, qualite).catch(async (e) => {
      // Photo d'iPhone (HEIC) : conversion en JPEG dans le navigateur
      if (estHeic(fichier)) {
        const jpeg = await convertirHeic(fichier).catch(() => null);
        if (jpeg) return compresserImageBrut(jpeg, max, qualite).catch(() => jpeg);
      }
      if (/^image\/(jpeg|png|webp)$/.test(fichier.type) && fichier.size < 5 * 1024 * 1024) return fichier;
      throw new Error(`La photo « ${fichier.name || 'sans nom'} » n'a pas pu être lue (${fichier.type || 'format inconnu'}). Enregistrez-la en JPG ou PNG puis réessayez.`);
    });
  const estHeic = (f) => /heic|heif/i.test(f.type || '') || /\.(heic|heif)$/i.test(f.name || '');
  const convertirHeic = async (f) => {
    if (!window.heic2any) {
      await new Promise((ok, ko) => {
        const sc = document.createElement('script');
        sc.src = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
        sc.onload = ok; sc.onerror = () => ko(new Error('Conversion HEIC indisponible'));
        document.head.appendChild(sc);
      });
    }
    const b = await window.heic2any({ blob: f, toType: 'image/jpeg', quality: 0.85 });
    return Array.isArray(b) ? b[0] : b;
  };
  // Vérifie qu'une image se lit dans le navigateur (aperçu)
  const imageLisible = (fichier) => new Promise((ok) => {
    const img = new Image(); const u = URL.createObjectURL(fichier);
    img.onload = () => { URL.revokeObjectURL(u); ok(true); };
    img.onerror = () => { URL.revokeObjectURL(u); ok(false); };
    img.src = u;
  });
  const compresserImageBrut = (fichier, max, qualite) =>
    new Promise((ok, ko) => {
      const img = new Image();
      const delai = setTimeout(() => ko(new Error('Lecture de l\'image trop longue')), 20000);
      img.onload = () => {
        clearTimeout(delai);
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * r);
        c.height = Math.round(img.height * r);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => (b ? ok(b) : ko(new Error('Image illisible'))), 'image/jpeg', qualite);
        URL.revokeObjectURL(img.src);
      };
      img.onerror = () => { clearTimeout(delai); ko(new Error('Ce fichier n\'est pas une image lisible')); };
      img.src = URL.createObjectURL(fichier);
    });

  const urlImageCampagne = (chemin) =>
    chemin && /^https?:/.test(chemin) ? chemin
      : chemin ? sb.storage.from('campagnes').getPublicUrl(chemin).data.publicUrl : '';

  // Bloc prix « marketing » : notre prix, le prix constaté à Lomé barré, et l'économie en francs
  const blocPrix = (c, petit) => {
    const ref = Number(c.prix_reference) || 0;
    const prix = Number(c.prix_unitaire) || 0;
    // Comparaison honnête avec le prix en boutique à Lomé : on ajoute la douane par unité quand elle est connue
    const cout = prix + (c.type_prix === 'TTC' ? 0 : (Number(c.frais_douane_unitaire) || 0));
    const eco = ref > cout ? ref - cout : 0;
    const pct = eco ? Math.round((100 * eco) / ref) : 0;
    return `<div class="bloc-prix${petit ? ' petit' : ''}">
      <div class="bp-haut"><span class="bp-prix">${fcfa(prix)}</span>
        ${pct >= 5 ? `<span class="bp-avant"><small>À Lomé</small><s>${fcfa(ref)}</s></span>` : ''}</div>
      <div class="bp-ht">${c.type_prix === 'TTC' ? 'Tout compris · douane incluse' : `Hors taxes${c.frais_douane_unitaire ? ` · douane ${fcfa(c.frais_douane_unitaire)} à l'arrivée` : ' · douane et livraison à l\'arrivée'}`}</div>
      ${pct >= 5 ? `<div class="bp-eco"><span class="bp-long">Vous économisez</span><span class="bp-court">Économie</span><b>${fcfa(eco)}</b><em>-${pct} %</em></div>` : ''}
    </div>`;
  };

  // Compte à rebours d'une campagne : temps restant + barre qui avance jusqu'à la clôture
  // (aucun chiffre sur le nombre de commandes n'est montré au client)
  const restant = (d, court) => {
    const ms = new Date(d) - Date.now();
    if (ms <= 0) return null;
    const j = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
    if (court && j >= 1) return `${j} j ${h} h`;
    if (j >= 2) return `${j} jours${h ? ' ' + h + ' h' : ''}`;
    if (j === 1) return `1 jour ${h} h`;
    if (h >= 1) return `${h} h ${String(m).padStart(2, '0')} min`;
    return `${Math.max(1, m)} min`;
  };
  const delaiCampagne = (c, petit) => {
    const fin = new Date(c.date_cloture).getTime();
    const debut = new Date(c.ouverte_le || c.created_at || Date.now() - 86400000).getTime();
    const pct = Math.max(2, Math.min(100, Math.round((100 * (Date.now() - debut)) / Math.max(1, fin - debut))));
    const r = restant(c.date_cloture, petit);
    const urgent = r && fin - Date.now() < 3 * 86400000;
    return `<div class="delai${petit ? ' petit' : ''}${urgent ? ' urgent' : ''}" data-cloture="${esc(c.date_cloture)}" data-debut="${debut}">
      <div class="delai-tete"><span>⏳ ${r ? `${petit ? 'Fin dans' : 'Clôture dans'} <b>${r}</b>` : '<b>Campagne clôturée</b>'}</span>
        ${petit ? '' : `<small>${esc(new Date(c.date_cloture).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</small>`}</div>
      <div class="delai-barre"><span style="width:${r ? pct : 100}%"></span></div>
      ${r ? `<p class="delai-msg">${urgent ? 'Dernière ligne droite : commandez maintenant pour profiter de ce prix.' : 'Offre limitée dans le temps : commandez avant la clôture pour profiter de ce prix.'}</p>` : ''}
    </div>`;
  };
  // Met à jour les comptes à rebours affichés (appelé chaque minute)
  const rafraichirDelais = () => document.querySelectorAll('.delai[data-cloture]').forEach((el) => {
    const fin = new Date(el.dataset.cloture).getTime(), debut = Number(el.dataset.debut);
    const r = restant(el.dataset.cloture, el.classList.contains('petit'));
    const b = el.querySelector('.delai-tete b');
    if (b) b.textContent = r || 'Campagne clôturée';
    const barre = el.querySelector('.delai-barre span');
    if (barre) barre.style.width = (r ? Math.max(2, Math.min(100, Math.round((100 * (Date.now() - debut)) / Math.max(1, fin - debut)))) : 100) + '%';
  });
  setInterval(rafraichirDelais, 60000);

  // Désactive un bouton pendant une action asynchrone
  const occupe = async (bouton, action) => {
    const texte = bouton.textContent;
    bouton.disabled = true;
    bouton.textContent = 'Patiente…';
    try { return await action(); }
    catch (e) {
      // Plus jamais d'échec silencieux : toute erreur s'affiche
      console.error(e);
      toast(msgErreur(e), 'ko');
    }
    finally { bouton.disabled = false; bouton.textContent = texte; }
  };

  // Partage d'une campagne (WhatsApp, groupe, réseaux) : texte marketing prêt, lien vers la page de la campagne.
  // code = code ambassadeur facultatif, pour que les ventes lui soient attribuées.
  const lienCampagnePublic = (id, code) => `${cfg.urlSite}/${code ? '?ac=' + encodeURIComponent(code) : ''}#/campagne/${id}`;
  const lienSurMesurePublic = (code) => `${cfg.urlSite}/${code ? '?ac=' + encodeURIComponent(code) : ''}#/sur-mesure`;
  const messagePartage = (c, url, code) => {
    const prix = Number(c.prix_unitaire) || 0;
    const ref = Number(c.prix_reference) || 0;
    const cout = prix + (c.type_prix === 'TTC' ? 0 : (Number(c.frais_douane_unitaire) || 0));
    const eco = ref > cout && (ref - cout) / ref >= 0.05 ? ref - cout : 0;
    const fin = c.date_cloture ? new Date(c.date_cloture).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    return [
      `🛍️ *${c.titre}*`,
      c.accroche ? c.accroche : null,
      '',
      `💰 *${fcfa(prix)}*${eco ? ` au lieu de ${fcfa(ref)} à Lomé, soit ${fcfa(eco)} d'économie` : ''} (${c.type_prix === 'TTC' ? 'tout compris, douane incluse' : 'hors taxes'})`,
      fin ? `⏳ Commandes ouvertes jusqu'au ${fin}` : null,
      '📦 Commande groupée depuis la Chine, retrait à Lomé ou livraison chez vous',
      '',
      `👉 Réservez votre part ici : ${url}`,
      '',
      `🔎 Ce produit ne vous intéresse pas ? Vous avez un autre produit en tête ? Commandez-le sur mesure ici : ${lienSurMesurePublic(code)}`
    ].filter((l) => l !== null).join('\n');
  };
  // Ouvre directement WhatsApp avec le message prêt : on choisit ensuite le contact ou le groupe.
  // Téléphone : l'application WhatsApp. Ordinateur : WhatsApp Web dans le navigateur (wa.me y bloque sur une page intermédiaire).
  const estMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  function partagerCampagne(c, code) {
    const texte = encodeURIComponent(messagePartage(c, lienCampagnePublic(c.id, code), code));
    const url = estMobile() ? 'https://wa.me/?text=' + texte : 'https://web.whatsapp.com/send?text=' + texte;
    window.open(url, '_blank', 'noopener');
  }
  async function copierTexte(texte, ok, invite) {
    try { await navigator.clipboard.writeText(texte); toast(ok); }
    catch { prompt(invite, texte); }
  }
  const copierPartage = (c, code) => copierTexte(messagePartage(c, lienCampagnePublic(c.id, code), code),
    'Message copié : collez-le dans WhatsApp, Facebook…', 'Copiez ce message :');
  const copierLienCampagne = (c, code) => copierTexte(lienCampagnePublic(c.id, code),
    'Lien de la campagne copié', 'Copiez ce lien :');

  // Partage d'un article « Disponible tout de suite » (boutiques) : texte prêt + photo quand le téléphone le permet (statut WhatsApp)
  const lienArticlePublic = (id, rep) => `${cfg.urlSite}/${rep ? '?rep=' + encodeURIComponent(rep) : ''}#/article/${id}`;
  const messageArticle = (o, url, boutique) => [
    `🛍️ *${o.titre}*`,
    o.accroche || null,
    '',
    `💰 *${fcfa(o.prix)}*`,
    boutique ? `🏪 ${boutique}, sur Import Public` : null,
    '🔒 Paiement sécurisé : votre argent est gardé jusqu\'à la réception',
    '',
    `👉 Commandez ici : ${url}`
  ].filter((l) => l !== null).join('\n');
  async function partagerArticle(o, url, boutique) {
    const texte = messageArticle(o, url, boutique);
    // Téléphone : partage natif avec la photo (permet « Mon statut » sur WhatsApp)
    if (estMobile() && navigator.share) {
      try {
        const img = o.image_url || (o.images || [])[0] || o.image;
        if (img && navigator.canShare) {
          const rep = await fetch(urlImageCampagne(img), { mode: 'cors' });
          if (rep.ok) {
            const blob = await rep.blob();
            const fichier = new File([blob], 'article.' + ((blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')), { type: blob.type || 'image/jpeg' });
            if (navigator.canShare({ files: [fichier] })) { await navigator.share({ files: [fichier], text: texte }); return; }
          }
        }
        await navigator.share({ text: texte }); return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    window.open((estMobile() ? 'https://wa.me/?text=' : 'https://web.whatsapp.com/send?text=') + encodeURIComponent(texte), '_blank', 'noopener');
  }
  const copierPartageArticle = (o, url, boutique) => copierTexte(messageArticle(o, url, boutique), 'Message copié : collez-le dans WhatsApp, Facebook…', 'Copiez ce message :');

  window.IA = {
    lienArticlePublic, messageArticle, partagerArticle, copierPartageArticle,
    lienCampagnePublic, lienSurMesurePublic, messagePartage, partagerCampagne, copierPartage, copierLienCampagne,
    sb, cfg, fcfa, date, joursRestants, esc, normTel, waLien, ETAPES_CAMPAGNE, ETAPES_DEMANDE, PAYS, nomPays, optionsPays, listeRegions,
    lib, badge, frise, jauge, msgErreur, toast, compresserImage, imageLisible, estHeic, convertirHeic, urlImageCampagne, occupe, txtVariante, blocPrix, delaiCampagne, rafraichirDelais
  };
})();

// Remplit les emplacements d'icônes déclarés dans le HTML (data-ico="nom")
(function () {
  if (!window.ICO) return;
  document.querySelectorAll('[data-ico]').forEach((el) => {
    const svg = window.ICO[el.dataset.ico];
    if (svg) el.insertAdjacentHTML('afterbegin', svg);
  });
})();
