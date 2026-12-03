// Import Public, espace équipe : plateforme multi-vendeurs et envoi de colis
//  - Réglages : interrupteurs des fonctionnalités, comptes testeurs, tarifs et paramètres colis
//  - #/candidatures, #/candidature/<id> : demandes vendeurs / groupeurs
//  - #/marchands : vendeurs et groupeurs, badges, suspension, forfaits, montants à facturer
//  - #/envois, #/envois/<id> : colis déposés, convois, remises
window.IP_PLATEFORME = function (ctx) {
  const { sb, cfg, fcfa, date, esc, waLien, msgErreur, toast, occupe } = window.IA;
  const { etat, vue } = ctx;
  const estSupport = () => etat.profil && ['admin', 'assistant'].includes(etat.profil.role);
  const estAdmin = () => etat.profil && etat.profil.role === 'admin';
  const refuse = () => { vue.innerHTML = '<div class="carte vide">Réservé à l\'administrateur et aux assistants.</div>'; };
  const ETATS = [['cachee', 'Cachée'], ['test', 'Test (admin + testeurs)'], ['ouverte', 'Ouverte à tous']];
  const TAILLES = [['petit', 'Petit'], ['moyen', 'Moyen'], ['grand', 'Grand']];
  const STATUTS_ENVOI = { cree: 'À déposer', depose: 'Déposé', en_route: 'En route', arrive: 'Arrivé', remis: 'Remis', annule: 'Annulé' };

  // ==================================================================
  // Réglages
  // ==================================================================
  async function sectionsReglages() {
    if (!estAdmin()) return { html: '', brancher() {} };
    const [{ data: fonctions }, { data: testeurs }, { data: tarifs }, { data: params }, { data: villes }, { data: points }] = await Promise.all([
      sb.from('fonctionnalites').select('*').order('code'),
      sb.from('testeurs').select('user_id, profils(nom_complet,telephone,email)'),
      sb.from('tarifs_colis').select('*'),
      sb.from('parametres').select('cle,valeur,libelle').or('cle.like.colis_%,cle.like.commission_%,cle.like.abonnement_%').order('cle'),
      sb.from('villes_colis').select('*').order('zone').order('nom'),
      sb.from('points_retrait').select('id,nom,ville,actif,collecte').order('ville')]);
    etat.etatsFonctions = Object.fromEntries((fonctions || []).map((f) => [f.code, f.etat]));
    etat.formulesBoutique = (await sb.from('formules_boutique').select('*').order('ordre')).data || [];
    const tarif = (z, t) => ((tarifs || []).find((x) => x.zone === z && x.taille === t) || {}).prix;
    const html = `
      <div class="carte" id="carte-fonctions"><h2>Nouvelles fonctionnalités</h2>
        <p class="discret">« Test » : visible seulement par vous et les comptes testeurs. « Ouverte » : visible par tout le monde, sans nouvelle mise en ligne.</p>
        ${(fonctions || []).map((f) => `<div class="ligne-fonction"><div><b>${esc(f.nom)}</b><small class="discret">${esc(f.description || '')}</small></div>
          <select data-fonction="${esc(f.code)}">${ETATS.map(([v, l]) => `<option value="${v}"${f.etat === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>`).join('')}
        <h3>Comptes testeurs</h3>
        <div id="liste-testeurs">${(testeurs || []).map((t) => `<div class="ligne-fonction"><span>${esc((t.profils && (t.profils.nom_complet || t.profils.email)) || t.user_id)} <small class="discret">${esc((t.profils && t.profils.telephone) || '')}</small></span>
          <button type="button" class="btn btn-lien btn-petit" data-retirer-testeur="${t.user_id}">Retirer</button></div>`).join('') || '<p class="discret">Aucun testeur.</p>'}</div>
        <form id="form-testeur" class="rangee" style="align-items:flex-end"><div><label for="t-cherche">Ajouter (email ou téléphone)</label><input id="t-cherche" required></div>
          <div><button class="btn btn-second">Ajouter</button></div></form>
      </div>
      <form class="carte" id="form-tarifs"><h2>Envoi de colis : tarifs</h2>
        <p class="discret">Prix par trajet et par taille, en F CFA. Zone 1 : jusqu'à ~150 km · zone 2 : ~150 à 350 km · zone 3 : au-delà. Une case vide = trajet pas encore proposé.</p>
        <table class="tableau"><thead><tr><th></th>${TAILLES.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>
        ${[1, 2, 3].map((z) => `<tr><th>Zone ${z}</th>${TAILLES.map(([t]) => `<td><input type="number" min="0" step="50" data-tarif="${z}-${t}" value="${tarif(z, t) ?? ''}" style="width:100%"></td>`).join('')}</tr>`).join('')}
        </tbody></table>
        ${(params || []).filter((p) => p.cle.startsWith('colis_')).map((p) => `<label>${esc(p.libelle || p.cle)}</label><input type="number" min="0" step="any" data-param="${esc(p.cle)}" value="${Number(p.valeur)}">`).join('')}
        <button class="btn" style="margin-top:12px">Enregistrer les tarifs</button>
      </form>
      <form class="carte" id="form-formules"><h2>Vendeurs et groupeurs : tarifs</h2>
        ${(params || []).filter((p) => !p.cle.startsWith('colis_')).map((p) => `<label>${esc(p.libelle || p.cle)}</label><input type="number" min="0" step="any" data-param2="${esc(p.cle)}" value="${Number(p.valeur)}">`).join('')}
        <h3>Formules des boutiques</h3>
        <table class="tableau"><thead><tr><th>Formule</th><th>Prix / mois</th><th>Articles max (vide = illimité)</th><th>Mises en avant</th></tr></thead><tbody>
        ${(etat.formulesBoutique || []).map((f) => `<tr><td>${esc(f.nom)}</td><td><input type="number" min="0" data-f="${f.code}" data-c="prix" value="${f.prix}" ${f.code === 'essai' ? 'disabled' : ''}></td>
          <td><input type="number" min="1" data-f="${f.code}" data-c="max_articles" value="${f.max_articles ?? ''}"></td><td><input type="number" min="0" data-f="${f.code}" data-c="mises_en_avant" value="${f.mises_en_avant}"></td></tr>`).join('')}</tbody></table>
        <button class="btn" style="margin-top:12px">Enregistrer</button></form>
      <div class="carte"><h2>Envoi de colis : villes et points</h2>
        <p class="discret">La zone d'un trajet = l'écart entre les zones des deux villes (Lomé = 0). Les points « dépôt » reçoivent les colis à envoyer.</p>
        <table class="tableau"><thead><tr><th>Ville</th><th>Zone</th><th>Desservie</th></tr></thead><tbody>
          ${(villes || []).map((v) => `<tr><td>${esc(v.nom)}</td><td><input type="number" min="0" max="3" data-ville-zone="${esc(v.nom)}" value="${v.zone}" style="width:60px"></td>
            <td><input type="checkbox" data-ville-actif="${esc(v.nom)}" ${v.actif ? 'checked' : ''}></td></tr>`).join('')}</tbody></table>
        <form id="form-ville" class="rangee" style="align-items:flex-end"><div><label>Nouvelle ville</label><input id="v-nom" required></div>
          <div><label>Zone</label><input id="v-zone" type="number" min="0" max="3" value="1" required></div><div><button class="btn btn-second">Ajouter</button></div></form>
        <h3>Points de dépôt</h3>
        ${(points || []).filter((p) => p.actif).map((p) => `<label class="case"><input type="checkbox" data-collecte="${p.id}" ${p.collecte ? 'checked' : ''}> ${esc(p.ville || '')} · ${esc(p.nom)}</label>`).join('')}
      </div>`;
    return {
      html,
      brancher() {
        vue.querySelectorAll('[data-fonction]').forEach((s) => s.addEventListener('change', () => occupe(s, async () => {
          if (s.value === 'ouverte' && !confirm('Ouvrir cette fonctionnalité à TOUS les visiteurs maintenant ?')) { ctx.router(); return; }
          const { error } = await sb.from('fonctionnalites').update({ etat: s.value, maj_le: new Date().toISOString() }).eq('code', s.dataset.fonction);
          toast(error ? msgErreur(error) : 'Fonctionnalité : ' + ETATS.find((e) => e[0] === s.value)[1], error ? 'ko' : undefined);
        })));
        vue.querySelectorAll('[data-retirer-testeur]').forEach((b) => b.addEventListener('click', () => occupe(b, async () => {
          const { error } = await sb.from('testeurs').delete().eq('user_id', b.dataset.retirerTesteur);
          if (error) toast(msgErreur(error), 'ko'); else ctx.router();
        })));
        document.getElementById('form-testeur').addEventListener('submit', (ev) => {
          ev.preventDefault();
          occupe(ev.target.querySelector('button'), async () => {
            const q = document.getElementById('t-cherche').value.trim();
            const chiffres = q.replace(/\D/g, '');
            const r = q.includes('@') ? await sb.from('profils').select('id,nom_complet').ilike('email', q).limit(2)
              : await sb.from('profils').select('id,nom_complet').ilike('telephone', '%' + chiffres.slice(-8)).limit(2);
            if (!r.data || r.data.length !== 1) { toast(r.data && r.data.length ? 'Plusieurs comptes trouvés, précisez' : 'Aucun compte trouvé', 'ko'); return; }
            const { error } = await sb.from('testeurs').insert({ user_id: r.data[0].id });
            if (error) { toast(/duplicate/i.test(error.message) ? 'Déjà testeur' : msgErreur(error), 'ko'); return; }
            toast((r.data[0].nom_complet || 'Compte') + ' est testeur'); ctx.router();
          });
        });
        document.getElementById('form-tarifs').addEventListener('submit', (ev) => {
          ev.preventDefault();
          occupe(ev.target.querySelector('button'), async () => {
            const lignes = [...vue.querySelectorAll('[data-tarif]')].map((i) => {
              const [z, t] = i.dataset.tarif.split('-');
              return { zone: Number(z), taille: t, prix: i.value === '' ? null : Number(i.value) };
            });
            const r1 = await sb.from('tarifs_colis').upsert(lignes);
            if (r1.error) { toast(msgErreur(r1.error), 'ko'); return; }
            for (const i of vue.querySelectorAll('[data-param]')) {
              const r = await sb.from('parametres').update({ valeur: Number(i.value) }).eq('cle', i.dataset.param);
              if (r.error) { toast(msgErreur(r.error), 'ko'); return; }
            }
            toast('Tarifs enregistrés');
          });
        });
        document.getElementById('form-formules').addEventListener('submit', (ev) => {
          ev.preventDefault();
          occupe(ev.target.querySelector('button'), async () => {
            for (const i of vue.querySelectorAll('[data-param2]')) {
              const r = await sb.from('parametres').update({ valeur: Number(i.value) }).eq('cle', i.dataset.param2);
              if (r.error) { toast(msgErreur(r.error), 'ko'); return; }
            }
            const parF = {};
            vue.querySelectorAll('[data-f]').forEach((i) => { (parF[i.dataset.f] = parF[i.dataset.f] || {})[i.dataset.c] = i.value === '' ? null : Number(i.value); });
            for (const [code, ch] of Object.entries(parF)) {
              if (code === 'essai') delete ch.prix;
              const r = await sb.from('formules_boutique').update(ch).eq('code', code);
              if (r.error) { toast(msgErreur(r.error), 'ko'); return; }
            }
            toast('Tarifs vendeurs et groupeurs enregistrés');
          });
        });
        vue.querySelectorAll('[data-ville-zone]').forEach((i) => i.addEventListener('change', async () => {
          const { error } = await sb.from('villes_colis').update({ zone: Number(i.value) }).eq('nom', i.dataset.villeZone);
          toast(error ? msgErreur(error) : 'Zone enregistrée', error ? 'ko' : undefined);
        }));
        vue.querySelectorAll('[data-ville-actif]').forEach((i) => i.addEventListener('change', async () => {
          const { error } = await sb.from('villes_colis').update({ actif: i.checked }).eq('nom', i.dataset.villeActif);
          toast(error ? msgErreur(error) : 'Enregistré', error ? 'ko' : undefined);
        }));
        document.getElementById('form-ville').addEventListener('submit', (ev) => {
          ev.preventDefault();
          occupe(ev.target.querySelector('button'), async () => {
            const { error } = await sb.from('villes_colis').insert({ nom: document.getElementById('v-nom').value.trim(), zone: Number(document.getElementById('v-zone').value) });
            if (error) toast(msgErreur(error), 'ko'); else ctx.router();
          });
        });
        vue.querySelectorAll('[data-collecte]').forEach((i) => i.addEventListener('change', async () => {
          const { error } = await sb.from('points_retrait').update({ collecte: i.checked }).eq('id', i.dataset.collecte);
          toast(error ? msgErreur(error) : (i.checked ? 'Point de dépôt activé' : 'Point de dépôt retiré'), error ? 'ko' : undefined);
        }));
      }
    };
  }

  const cartesReglages = () => estSupport() ? `<div class="tuiles tuiles-liens">
      <a class="tuile bleu" href="#/candidatures"><span class="tuile-ico">${window.ICO.utilisateur}</span><b>Candidatures</b><span>Vendeurs et groupeurs</span></a>
      <a class="tuile vert" href="#/marchands"><span class="tuile-ico">${window.ICO.sac}</span><b>Marchands</b><span>Boutiques, badges, abonnements</span></a>
      ${estAdmin() ? `<a class="tuile" href="#/versements"><span class="tuile-ico">${window.ICO.sac}</span><b>Versements</b><span>À verser, à encaisser</span></a>` : ''}
      ${estAdmin() || (etat.etatsFonctions || {}).envoi_colis === 'ouverte' ? `<a class="tuile orange" href="#/envois"><span class="tuile-ico">${window.ICO.camion}</span><b>Envois de colis</b><span>Dépôts, convois, remises</span></a>` : ''}</div>` : '';

  // ==================================================================
  // Candidatures
  // ==================================================================
  async function vueCandidatures() {
    if (!estSupport()) return refuse();
    const { data } = await sb.from('candidatures_marchand').select('*, profils:user_id(nom_complet,telephone,email)').order('cree_le', { ascending: false }).limit(100);
    const lib = { en_attente: ['À examiner', 'alerte'], validee: ['Validée', 'ok'], refusee: ['Refusée', 'ko'] };
    vue.innerHTML = `<p><a href="#/reglages">← Réglages</a></p><h1>Candidatures</h1>
      ${(data || []).map((c) => `<a class="carte ev-cmd" href="#/candidature/${c.id}" style="display:block;text-decoration:none;color:inherit">
        <div class="ev-cmd-tete"><b>${esc(c.nom_boutique)}</b><span class="badge badge-${lib[c.statut][1]}">${lib[c.statut][0]}</span></div>
        <p class="discret">${c.type === 'groupeur' ? 'Groupeur' : 'Vendeur'} · ${esc(c.ville)} · ${esc((c.profils && c.profils.nom_complet) || '')} · ${esc(date(c.cree_le))}</p></a>`).join('')
        || '<div class="carte vide">Aucune candidature pour l\'instant.</div>'}`;
  }

  async function vueCandidature(id) {
    if (!estSupport()) return refuse();
    const { data: c } = await sb.from('candidatures_marchand').select('*, profils:user_id(nom_complet,telephone,email,reference)').eq('id', id).maybeSingle();
    if (!c) { vue.innerHTML = '<div class="carte vide">Candidature introuvable.</div>'; return; }
    const signe = async (p) => (p ? (await sb.storage.from('candidatures').createSignedUrl(p, 3600)).data?.signedUrl : null);
    const [piece, verso, selfie, ...photos] = await Promise.all([signe(c.piece_path), signe(c.piece_verso_path), signe(c.selfie_path), ...(c.photos || []).map(signe)]);
    const nomPiece = { cni: 'Carte d\'identité', permis: 'Permis de conduire', passeport: 'Passeport', electeur: 'Carte d\'électeur' }[c.piece_type] || 'Pièce d\'identité';
    const img = (u, l) => u ? `<figure class="cand-img"><a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="${esc(l)}"></a><figcaption>${esc(l)}</figcaption></figure>` : '';
    const p = c.profils || {};
    vue.innerHTML = `<p><a href="#/candidatures">← Candidatures</a></p>
      <h1>${esc(c.nom_boutique)}</h1>
      <div class="deux-colonnes"><div class="colonne">
      <div class="carte"><dl class="fiche">
        <dt>Type</dt><dd>${c.type === 'groupeur' ? 'Groupeur (achats groupés)' : 'Vendeur (articles disponibles)'}</dd>
        <dt>Candidat</dt><dd>${esc(p.nom_complet || '')} · ${esc(p.reference || '')}<br>${esc(p.email || '')}</dd>
        <dt>WhatsApp boutique</dt><dd><a href="${esc(waLien(c.telephone, 'Bonjour, '))}" target="_blank" rel="noopener">${esc(c.telephone)}</a></dd>
        <dt>Ville / adresse</dt><dd>${esc(c.ville)}${c.adresse ? ' · ' + esc(c.adresse) : ''}</dd>
        <dt>Ce qu'il vend</dt><dd>${esc(c.categorie || '-')}</dd>
        ${c.description ? `<dt>Présentation</dt><dd style="white-space:pre-line">${esc(c.description)}</dd>` : ''}
        <dt>Paiement</dt><dd>${c.lien_paiement ? `<a href="${esc(c.lien_paiement)}" target="_blank" rel="noopener">${esc(c.lien_paiement)}</a><br>` : ''}${c.numero_tmoney ? 'T-Money ' + esc(c.numero_tmoney) + '<br>' : ''}${c.numero_flooz ? 'Flooz ' + esc(c.numero_flooz) : ''}</dd>
      </dl></div>
      ${c.statut === 'en_attente' ? `<div class="carte"><h2>Décision</h2>
        <p class="discret">Vérifiez que la photo avec la pièce correspond bien à la pièce, et que le nom correspond au compte. Ouvrez le lien de paiement pour voir à quel nom il est.</p>
        <div class="boutons"><button class="btn btn-ok" id="valider">Valider et ouvrir son espace</button><button class="btn btn-ko" id="refuser">Refuser</button></div></div>`
        : `<div class="carte"><p>${c.statut === 'validee' ? 'Validée' : 'Refusée'} le ${esc(date(c.traitee_le))}${c.motif_refus ? ' · ' + esc(c.motif_refus) : ''}.</p>${c.marchand_id ? '<a class="btn btn-second" href="#/marchands">Voir dans Marchands</a>' : ''}</div>`}
      </div><div class="colonne"><div class="carte"><h2>Pièces</h2>${!piece && !selfie ? '<p class="discret">Aucune pièce d\'identité à l\'inscription : elle sera demandée au marchand avant son premier versement.</p>' : ''}<div class="cand-imgs">
        ${img(piece, nomPiece + (verso ? ' (recto)' : ''))}${img(verso, nomPiece + ' (verso)')}${img(selfie, 'Photo avec la pièce')}${photos.map((u, i) => img(u, 'Boutique ' + (i + 1))).join('')}</div></div></div></div>`;
    const v = document.getElementById('valider');
    if (v) {
      v.addEventListener('click', () => occupe(v, async () => {
        const { error } = await sb.rpc('traiter_candidature', { p_id: c.id, p_valider: true, p_motif: null });
        if (error) { toast(msgErreur(error), 'ko'); return; }
        toast('Validée : son espace est ouvert et il est prévenu'); location.hash = '#/marchands';
      }));
      document.getElementById('refuser').addEventListener('click', (ev) => {
        const motif = prompt('Motif du refus (le candidat le verra) :');
        if (!motif) return;
        occupe(ev.currentTarget, async () => {
          const { error } = await sb.rpc('traiter_candidature', { p_id: c.id, p_valider: false, p_motif: motif });
          if (error) { toast(msgErreur(error), 'ko'); return; }
          toast('Refusée : le candidat est prévenu'); location.hash = '#/candidatures';
        });
      });
    }
  }

  // ==================================================================
  // Marchands
  // ==================================================================
  const DUREES = [[1, '1 mois'], [3, '3 mois'], [6, '6 mois'], [12, '12 mois']];
  const ROLES = { proprietaire: 'Propriétaire / associé', gestionnaire: 'Secrétaire / gestionnaire', representant: 'Représentant' };
  const PAYS = { TG: 'Togo', BJ: 'Bénin', CI: 'Côte d\'Ivoire', GH: 'Ghana', BF: 'Burkina Faso', NE: 'Niger', ML: 'Mali', SN: 'Sénégal', NG: 'Nigeria', GN: 'Guinée', CM: 'Cameroun', GA: 'Gabon' };
  const nomPays = (c) => PAYS[(c || '').toUpperCase()] || c || '';
  const texteInvitation = (nom, email) => `Bonjour, votre espace « ${nom} » est prêt sur Import Public. `
    + `Connectez-vous, ou créez votre compte, avec l'adresse e-mail ${email} ici : ${cfg.urlSite}/#/compte?inscription=1 `
    + `Votre espace apparaîtra ensuite dans « Mon compte ».`;
  const LIB_FORMULE = { essai: 'Essai gratuit', starter: 'Starter', pro: 'Pro', premium: 'Premium', entreprise: 'Entreprise' };
  const LIB_DUREE = Object.fromEntries(DUREES);
  async function vueMarchands() {
    if (!estSupport()) return refuse();
    const [{ data, error }, { data: formules }, { data: idts }] = await Promise.all([sb.rpc('stats_marchands'), sb.from('formules_boutique').select('*').order('ordre'),
      sb.from('groupeurs').select('id,identite_statut,identite_piece_type,identite_recto,identite_verso,identite_selfie,identite_motif,prix_abonnement,duree_abonnement_mois,frais_installation,installation_payee_le').neq('type', 'plateforme')]);
    const IDT = Object.fromEntries((idts || []).map((x) => [x.id, x]));
    const { data: ambs } = await sb.from('groupeurs').select('id,ambassadeurs(code)').not('ambassadeur_id', 'is', null);
    const AMB = Object.fromEntries((ambs || []).map((x) => [x.id, x.ambassadeurs && x.ambassadeurs.code]));
    const LIB_IDT = { non_fournie: ['Pièce non fournie', 'info'], en_attente: ['Pièce à vérifier', 'alerte'], verifiee: ['Vendeur identifié', 'ok'], refusee: ['Pièce refusée', 'ko'] };
    if (error) { vue.innerHTML = `<div class="carte vide">${esc(msgErreur(error))}</div>`; return; }
    const aujourd = new Date().toISOString().slice(0, 10);
    vue.innerHTML = `<p><a href="#/reglages">← Réglages</a></p><h1>Marchands</h1>
      <p class="discret">Groupeurs : commission en % de leur marge, retenue avant versement. Vendeurs : abonnement mensuel, sans commission. Les versements se font dans <a href="#/versements">Versements</a>.</p>
      <details class="carte"><summary><b>+ Créer une boutique et l'attribuer à un e-mail</b></summary>
        <form id="form-creer-bq" style="margin-top:10px">
          <p class="discret">Si la personne n'a pas encore de compte, la boutique l'attend : elle lui est attribuée dès qu'elle crée son compte avec cet e-mail.</p>
          <div class="rangee"><div><label>Nom de la boutique</label><input name="nom" required></div>
            <div><label>Type</label><select name="type"><option value="vendeur">Vendeur (boutique)</option><option value="groupeur">Groupeur</option></select></div></div>
          <div class="rangee"><div><label>E-mail du propriétaire</label><input name="email" type="email" required></div>
            <div><label>WhatsApp de la boutique</label><input name="wa" type="tel"></div></div>
          <div class="rangee"><div><label>Ville</label><input name="ville" value="Lomé"></div>
            <div><label>Formule</label><select name="formule">${(formules || []).map((f) => `<option value="${f.code}">${esc(f.nom)}${f.sur_devis ? '' : ' · ' + fcfa(f.prix)}</option>`).join('')}</select></div></div>
          <div class="rangee bq-devis" hidden><div><label>Prix sur devis (F)</label><input name="prix" type="number" min="0" step="500"></div>
            <div><label>Payé tous les</label><select name="duree">${DUREES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
            <div><label>Frais d'installation (F, une fois)</label><input name="install" type="number" min="0" step="1000"></div></div>
          <div class="rangee"><div><label>Code de l'ambassadeur qui l'a apportée (facultatif)</label><input name="ac" placeholder="Ex. : K7P2QX"></div></div>
          <button class="btn" style="margin-top:12px">Créer la boutique</button>
        </form><div id="bq-cree"></div></details>
      ${(data || []).map((m) => `<div class="carte ev-cmd">
        <div class="ev-cmd-tete"><b>${esc(m.nom)}</b><span>${m.verification === 'verifie' ? '<span class="badge badge-ok">✓ Vendeur vérifié</span>' : ''}
          ${m.statut === 'suspendu' ? '<span class="badge badge-ko">Suspendu</span>' : ''}${m.type === 'vendeur' && !m.a_jour ? '<span class="badge badge-ko">Abonnement expiré</span>' : ''}
          ${IDT[m.id] ? `<span class="badge badge-${LIB_IDT[IDT[m.id].identite_statut][1]}">${LIB_IDT[IDT[m.id].identite_statut][0]}</span>` : ''}</span></div>
        ${IDT[m.id] && IDT[m.id].identite_statut === 'en_attente' ? `<div class="carte-interne" data-idt="${m.id}"><button class="btn btn-petit" data-voir-idt="${m.id}">Voir la pièce et décider</button></div>` : ''}
        <p class="discret">${m.type === 'groupeur' ? 'Groupeur' : 'Vendeur'} · ${esc(m.ville || '')} · <a href="${esc(waLien(m.telephone || '', 'Bonjour, '))}" target="_blank" rel="noopener">${esc(m.telephone || '')}</a> · depuis le ${esc(date(m.cree_le))}
          ${m.type === 'vendeur' ? ` · formule <b>${esc(LIB_FORMULE[m.formule] || m.formule || '-')}</b>${m.abonnement_jusqu_au ? ' jusqu\'au ' + esc(date(m.abonnement_jusqu_au)) : ''}` : ''}</p>
        <div class="ls-chiffres">
          <div><b>${m.type === 'groupeur' ? m.campagnes_publiees : m.articles}</b><span>${m.type === 'groupeur' ? 'Groupages publiés' : 'Articles en vente'}</span></div>
          <div><b>${fcfa(m.ventes)}</b><span>Ventes encaissées</span></div>
          ${m.type === 'groupeur' ? `<div><b>${fcfa(m.commission)}</b><span>Commission gagnée</span></div>` : ''}
          <div><b>${fcfa(m.en_attente)}</b><span>En attente</span></div><div><b>${fcfa(m.a_verser)}</b><span>À lui verser</span></div>
          ${m.a_encaisser ? `<div><b>${fcfa(m.a_encaisser)}</b><span>Commission à encaisser</span></div>` : ''}</div>
        ${m.type === 'groupeur' ? `<form class="rangee form-marchand" data-id="${m.id}" style="align-items:flex-end">
            <div><label>Commission (% de sa marge)</label><input name="taux" type="number" min="0" max="50" step="0.5" value="${m.taux_commission ?? 10}"></div>
            <div><button class="btn btn-second">Enregistrer</button></div></form>`
          : `<form class="rangee form-abo" data-id="${m.id}" style="align-items:flex-end">
            <div><label>Abonnement payé : formule</label><select name="formule">${(formules || []).filter((f) => f.prix > 0 || f.sur_devis).map((f) => `<option value="${f.code}"${f.code === (m.formule === 'essai' ? 'starter' : m.formule) ? ' selected' : ''}>${esc(f.nom)} · ${f.sur_devis ? 'sur devis' : fcfa(f.prix)}</option>`).join('')}</select></div>
            ${m.formule === 'entreprise' ? `<div><label>Prix sur devis (F)</label><input name="devis" type="number" min="0" step="500" value="${IDT[m.id] && IDT[m.id].prix_abonnement ? IDT[m.id].prix_abonnement : ''}"></div>
              <div><label>Payé tous les</label><select name="duree">${DUREES.map(([v, l]) => `<option value="${v}"${IDT[m.id] && IDT[m.id].duree_abonnement_mois === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
            <div><label>Référence du paiement</label><input name="ref" required></div>
            <div><button class="btn btn-second">Enregistrer le paiement${m.formule === 'entreprise' ? '' : ' (+1 mois)'}</button></div></form>
          ${m.formule === 'entreprise' ? `<p class="discret">Entreprise : ${IDT[m.id] && IDT[m.id].prix_abonnement ? fcfa(IDT[m.id].prix_abonnement) + ' tous les ' + esc(LIB_DUREE[IDT[m.id].duree_abonnement_mois] || '1 mois') : 'prix sur devis à fixer'}
            ${IDT[m.id] && IDT[m.id].frais_installation ? ` · installation ${fcfa(IDT[m.id].frais_installation)} ${IDT[m.id].installation_payee_le ? '<span class="badge badge-ok">réglée</span>' : `<button class="btn btn-lien btn-petit" data-install="${m.id}">Installation payée</button>`}` : ''}</p>` : ''}`}
        <div class="boutons">
          <a class="btn btn-second btn-petit" href="${esc(cfg.urlSite)}/#/boutique/${esc(m.slug)}" target="_blank" rel="noopener">Voir la boutique</a>
          <a class="btn btn-second btn-petit" href="${esc(cfg.urlSite)}/#/espace-vendeur/${m.id}" target="_blank" rel="noopener">Son espace</a>
          <button class="btn btn-second btn-petit" data-equipe="${m.id}" data-nom="${esc(m.nom)}">Membres et accès</button>
          <button class="btn btn-second btn-petit" data-ac-bq="${m.id}">Ambassadeur${AMB[m.id] ? ' : ' + esc(AMB[m.id]) : ''}</button>
          <a class="btn btn-second btn-petit" href="${esc(cfg.urlSite)}/#/espace-vendeur/${m.id}/equipe" target="_blank" rel="noopener">Ventes par représentant et pays</a>
          <button class="btn btn-second btn-petit" data-badge="${m.id}" data-v="${m.verification}">${m.verification === 'verifie' ? 'Retirer le badge « Vendeur vérifié »' : 'Boutique visitée : donner le badge « Vendeur vérifié »'}</button>
          <button class="btn btn-lien btn-petit" data-statut="${m.id}" data-s="${m.statut}">${m.statut === 'actif' ? 'Suspendre' : 'Réactiver'}</button></div>
        <div class="carte-interne" data-zone-equipe="${m.id}" hidden></div>
      </div>`).join('') || '<div class="carte vide">Aucun vendeur ni groupeur pour l\'instant.</div>'}`;
    const maj = (id, champs, msg) => sb.from('groupeurs').update(champs).eq('id', id).then(({ error: e }) => { if (e) toast(msgErreur(e), 'ko'); else { toast(msg); ctx.router(); } });
    vue.querySelectorAll('.form-marchand').forEach((f) => f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      occupe(f.querySelector('button'), () => maj(f.dataset.id, { taux_commission: Number(f.taux.value) }, 'Commission enregistrée'));
    }));
    vue.querySelectorAll('.form-abo').forEach((f) => f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      occupe(f.querySelector('button'), async () => {
        if (f.devis) { const r0 = await sb.from('groupeurs').update({ prix_abonnement: Number(f.devis.value) || null, duree_abonnement_mois: Number(f.duree.value) }).eq('id', f.dataset.id); if (r0.error) { toast(msgErreur(r0.error), 'ko'); return; } }
        const { data: t, error: e } = await sb.rpc('regler_marchand', { p_marchand: f.dataset.id, p_sens: 'abonnement', p_operateur: 'tmoney', p_reference: f.ref.value, p_numero: null, p_formule: f.formule.value });
        if (e) { toast(msgErreur(e), 'ko'); return; }
        toast(`Abonnement de ${fcfa(t)} enregistré : un mois de plus, le vendeur est prévenu`); ctx.router();
      });
    }));
    vue.querySelectorAll('[data-voir-idt]').forEach((b) => b.addEventListener('click', async () => {
      const x = IDT[b.dataset.voirIdt];
      const signe = async (p) => (p ? (await sb.storage.from('candidatures').createSignedUrl(p, 3600)).data?.signedUrl : null);
      const [r, v, sf] = await Promise.all([signe(x.identite_recto), signe(x.identite_verso), signe(x.identite_selfie)]);
      const nomP = { cni: 'Carte d\'identité', permis: 'Permis', passeport: 'Passeport', electeur: 'Carte d\'électeur' }[x.identite_piece_type] || 'Pièce';
      const img = (u, l) => u ? `<figure class="cand-img"><a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt=""></a><figcaption>${esc(l)}</figcaption></figure>` : '';
      const z = b.parentElement;
      z.innerHTML = `<div class="cand-imgs">${img(r, nomP + (v ? ' (recto)' : ''))}${img(v, nomP + ' (verso)')}${img(sf, 'Avec la pièce')}</div>
        <div class="boutons" style="margin-top:8px"><button class="btn btn-ok btn-petit" data-idt-ok="1">Pièce conforme : « Vendeur identifié »</button><button class="btn btn-ko btn-petit" data-idt-ok="0">Refuser</button></div>`;
      z.querySelectorAll('[data-idt-ok]').forEach((k) => k.addEventListener('click', () => {
        const ok = k.dataset.idtOk === '1';
        const motif = ok ? null : prompt('Motif du refus (le marchand le verra) :');
        if (!ok && !motif) return;
        occupe(k, async () => {
          const { error: e } = await sb.rpc('verifier_identite', { p_marchand: x.id, p_ok: ok, p_motif: motif });
          if (e) { toast(msgErreur(e), 'ko'); return; }
          toast(ok ? 'Identité vérifiée, le marchand est prévenu' : 'Refusé, le marchand est prévenu'); ctx.router();
        });
      }));
    }));
    vue.querySelectorAll('[data-badge]').forEach((b) => b.addEventListener('click', () => occupe(b, () => maj(b.dataset.badge,
      b.dataset.v === 'verifie' ? { verification: IDT[b.dataset.badge] && IDT[b.dataset.badge].identite_statut === 'verifiee' ? 'identifie' : 'nouveau', verifie_le: null } : { verification: 'verifie', verifie_le: new Date().toISOString() }, 'Badge mis à jour'))));
    vue.querySelectorAll('[data-statut]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.s === 'actif' && !confirm('Suspendre ce marchand ? Sa boutique et son espace seront fermés.')) return;
      occupe(b, () => maj(b.dataset.statut, { statut: b.dataset.s === 'actif' ? 'suspendu' : 'actif' }, b.dataset.s === 'actif' ? 'Marchand suspendu' : 'Marchand réactivé'));
    }));
    // Création d'une boutique
    const fc = document.getElementById('form-creer-bq');
    const majDevis = () => { const sd = (formules || []).find((x) => x.code === fc.formule.value); fc.querySelector('.bq-devis').hidden = !(sd && sd.sur_devis) || fc.type.value !== 'vendeur'; };
    fc.formule.addEventListener('change', majDevis); fc.type.addEventListener('change', majDevis); majDevis();
    fc.addEventListener('submit', (ev) => {
      ev.preventDefault();
      occupe(fc.querySelector('button'), async () => {
        const nom = fc.nom.value.trim(); const email = fc.email.value.trim().toLowerCase();
        const { data: r, error: e } = await sb.rpc('creer_boutique', { p_nom: nom, p_type: fc.type.value, p_email: email, p_ville: fc.ville.value.trim() || null,
          p_whatsapp: fc.wa.value.trim() || null, p_formule: fc.type.value === 'vendeur' ? fc.formule.value : null,
          p_prix: Number(fc.prix.value) || null, p_duree: Number(fc.duree.value) || 1, p_installation: Number(fc.install.value) || null });
        if (e) { toast(msgErreur(e), 'ko'); return; }
        if (fc.ac.value.trim()) { const ra = await sb.rpc('definir_ambassadeur_boutique', { p_marchand: r.id, p_code: fc.ac.value.trim() }); if (ra.error) toast('Boutique créée, mais ' + msgErreur(ra.error), 'ko'); }
        const txt = texteInvitation(nom, email);
        document.getElementById('bq-cree').innerHTML = `<div class="alerte alerte-info" style="margin-top:10px"><b>Boutique créée.</b>
          ${r.invitation ? 'Cette personne n\'a pas encore de compte : la boutique lui sera attribuée dès qu\'elle s\'inscrit avec ' + esc(email) + '.' : 'Elle est déjà attribuée au compte ' + esc(email) + ', qui a reçu un message.'}
          <p style="margin-top:8px">Message à lui envoyer :</p><textarea rows="3" readonly>${esc(txt)}</textarea>
          <div class="boutons"><button type="button" class="btn btn-second btn-petit" id="bq-copier">Copier</button>
            ${fc.wa.value.trim() ? `<a class="btn btn-ok btn-petit" target="_blank" rel="noopener" href="${esc(waLien(fc.wa.value.trim(), txt))}">Envoyer sur WhatsApp</a>` : ''}</div></div>`;
        document.getElementById('bq-copier').addEventListener('click', async () => { try { await navigator.clipboard.writeText(txt); toast('Message copié'); } catch { prompt('Copiez :', txt); } });
        toast('Boutique créée');
      });
    });
    // Ambassadeur qui a apporté la boutique (prime)
    vue.querySelectorAll('[data-ac-bq]').forEach((b) => b.addEventListener('click', () => {
      const code = prompt('Code de l\'ambassadeur qui a apporté cette boutique (vide pour retirer). Sinon, c\'est le parrain du propriétaire qui touche la prime.', AMB[b.dataset.acBq] || '');
      if (code === null) return;
      occupe(b, async () => {
        const { data: n, error: e } = await sb.rpc('definir_ambassadeur_boutique', { p_marchand: b.dataset.acBq, p_code: code });
        if (e) { toast(msgErreur(e), 'ko'); return; }
        toast(n ? 'Rattachée à ' + n : 'Ambassadeur retiré'); ctx.router();
      });
    }));
    // Frais d'installation reçus
    vue.querySelectorAll('[data-install]').forEach((b) => b.addEventListener('click', () => {
      const ref = prompt('Référence du paiement des frais d\'installation :');
      if (ref === null) return;
      occupe(b, async () => {
        const { data: t, error: e } = await sb.rpc('regler_marchand', { p_marchand: b.dataset.install, p_sens: 'installation', p_operateur: 'tmoney', p_reference: ref, p_numero: null, p_formule: null });
        if (e) { toast(msgErreur(e), 'ko'); return; }
        toast(`Installation de ${fcfa(t)} enregistrée`); ctx.router();
      });
    }));
    // Membres et accès
    vue.querySelectorAll('[data-equipe]').forEach((b) => b.addEventListener('click', () => {
      const z = vue.querySelector(`[data-zone-equipe="${b.dataset.equipe}"]`);
      if (!z.hidden) { z.hidden = true; return; }
      z.hidden = false; afficherEquipe(z, b.dataset.equipe, b.dataset.nom);
    }));
    void aujourd;
  }

  async function afficherEquipe(z, id, nomBq) {
    z.innerHTML = '<p class="discret">Chargement…</p>';
    const { data: mb, error } = await sb.rpc('membres_boutique', { p_marchand: id });
    if (error) { z.innerHTML = `<p>${esc(msgErreur(error))}</p>`; return; }
    const recharger = () => afficherEquipe(z, id, nomBq);
    z.innerHTML = `<h3>Membres et accès</h3>
      <p class="discret">Composez l'équipe librement : le chef seul, le chef et sa secrétaire, le chef et ses représentants… Le propriétaire d'une boutique Entreprise peut ensuite ajouter lui-même ses membres.</p>
      <div class="tableau-defile"><table class="tableau"><tbody>
        ${mb.membres.map((x) => `<tr><td>${esc(x.nom || '')}<br><small class="discret">${esc(x.email || '')}</small></td><td>${esc(ROLES[x.role])}</td>
          <td>${esc(nomPays(x.pays))}${x.zone ? ' · ' + esc(x.zone) : ''}</td>
          <td><button class="btn btn-lien btn-petit" data-retirer-m="${x.user_id}">Retirer</button></td></tr>`).join('')}
        ${mb.invitations.map((i) => `<tr><td>${i.email ? esc(i.email) : 'Lien d\'invitation'}<br><small class="discret">${i.email ? 'en attente de son inscription' : 'valable jusqu\'au ' + esc(date(i.expire_le))}</small></td><td>${esc(ROLES[i.role])}</td>
          <td>${esc(nomPays(i.pays))}${i.zone ? ' · ' + esc(i.zone) : ''}</td>
          <td>${i.email ? `<button class="btn btn-second btn-petit" data-msg-inv="${esc(i.email)}">Message</button> ` : ''}<button class="btn btn-lien btn-petit" data-annuler-inv="${i.id}">Annuler</button></td></tr>`).join('')}
        ${!mb.membres.length && !mb.invitations.length ? '<tr><td class="discret">Aucun membre.</td></tr>' : ''}
      </tbody></table></div>
      <div class="carte-interne" style="margin-top:10px"><b>Inviter par lien (sans connaître son e-mail)</b>
        <div class="rangee" style="align-items:flex-end"><div><label>Rôle</label><select class="inv-role">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
          <div><label>Pays (représentant)</label><select class="inv-pays"><option value="">-</option>${Object.entries(PAYS).map(([c, n]) => `<option value="${c}">${n}</option>`).join('')}</select></div>
          <div><button type="button" class="btn btn-ok btn-petit inv-creer">Créer le lien</button></div></div><div class="inv-resultat"></div></div>
      <p class="discret" style="margin-top:10px">Ou par e-mail :</p>
      <form class="form-membre-dir" style="margin-top:4px">
        <div class="rangee"><div><label>E-mail</label><input name="email" type="email" required></div>
          <div><label>Rôle</label><select name="role">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
          <div><label>Pays</label><select name="pays"><option value="">-</option>${Object.entries(PAYS).map(([c, n]) => `<option value="${c}">${n}</option>`).join('')}</select></div></div>
        <div class="rangee"><div><label>Ville ou zone</label><input name="zone"></div><div><label>WhatsApp professionnel</label><input name="wa" type="tel"></div></div>
        <button class="btn btn-second btn-petit" style="margin-top:8px">Ajouter / modifier</button></form>`;
    z.querySelector('.form-membre-dir').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const f = ev.target;
      occupe(f.querySelector('button'), async () => {
        const { data: r, error: e } = await sb.rpc('gerer_membre', { p_marchand: id, p_email: f.email.value.trim(), p_role: f.role.value, p_pays: f.pays.value || null,
          p_zone: f.zone.value.trim() || null, p_whatsapp: f.wa.value.trim() || null, p_contact_public: true });
        if (e) { toast(msgErreur(e), 'ko'); return; }
        toast(r.invitation ? 'Invitation enregistrée : envoyez-lui le message' : 'Membre ajouté, il est prévenu'); recharger();
      });
    });
    z.querySelector('.inv-creer').addEventListener('click', (ev) => occupe(ev.currentTarget, async () => {
      const role = z.querySelector('.inv-role').value;
      const { data: tok, error: e } = await sb.rpc('creer_lien_invitation', { p_marchand: id, p_role: role, p_pays: z.querySelector('.inv-pays').value || null, p_zone: null });
      if (e) { toast(msgErreur(e), 'ko'); return; }
      const txt = `Bonjour, votre espace « ${nomBq} » est prêt sur Import Public (${ROLES[role].toLowerCase()}). Ouvrez ce lien, créez votre compte avec l'e-mail de votre choix (ou connectez-vous) et acceptez l'invitation : ${cfg.urlSite}/?invitation=1#/invitation/${tok}`;
      z.querySelector('.inv-resultat').innerHTML = `<textarea rows="3" readonly style="margin-top:8px">${esc(txt)}</textarea>
        <div class="boutons"><a class="btn btn-ok btn-petit" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Envoyer sur WhatsApp</a>
        <button type="button" class="btn btn-second btn-petit inv-copier">Copier</button></div><p class="aide">Lien à usage unique, valable 14 jours.</p>`;
      z.querySelector('.inv-copier').addEventListener('click', async () => { try { await navigator.clipboard.writeText(txt); toast('Message copié'); } catch { prompt('Copiez :', txt); } });
    }));
    z.querySelectorAll('[data-msg-inv]').forEach((b) => b.addEventListener('click', async () => {
      const txt = texteInvitation(nomBq, b.dataset.msgInv);
      try { await navigator.clipboard.writeText(txt); toast('Message d\'invitation copié'); } catch { prompt('Copiez :', txt); }
    }));
    z.querySelectorAll('[data-annuler-inv]').forEach((b) => b.addEventListener('click', () => occupe(b, async () => {
      const { error: e } = await sb.rpc('annuler_invitation', { p_id: b.dataset.annulerInv }); if (e) toast(msgErreur(e), 'ko'); else recharger();
    })));
    z.querySelectorAll('[data-retirer-m]').forEach((b) => b.addEventListener('click', () => {
      if (!confirm('Retirer ce membre ?')) return;
      occupe(b, async () => { const { error: e } = await sb.rpc('retirer_membre', { p_marchand: id, p_user: b.dataset.retirerM }); if (e) toast(msgErreur(e), 'ko'); else recharger(); });
    }));
  }

  // ==================================================================
  // Versements : ce qu'Import Public doit verser aux marchands, et ce qu'ils lui doivent
  // ==================================================================
  async function vueVersements() {
    if (!estAdmin()) return refuse();
    const { data, error } = await sb.rpc('stats_marchands');
    if (error) { vue.innerHTML = `<div class="carte vide">${esc(msgErreur(error))}</div>`; return; }
    const aVerser = (data || []).filter((m) => m.a_verser > 0);
    const aEncaisser = (data || []).filter((m) => m.a_encaisser > 0);
    const abos = (data || []).filter((m) => m.type === 'vendeur' && m.abonnement_jusqu_au && new Date(m.abonnement_jusqu_au) <= new Date(Date.now() + 5 * 864e5));
    const { data: idts } = await sb.from('groupeurs').select('id,identite_statut').neq('type', 'plateforme');
    const { data: retraits } = await sb.rpc('retraits_a_traiter');
    const op = (o) => o === 'tmoney' ? 'T-Money' : 'Flooz';
    const blocRetraits = `<h2>Retraits demandés</h2>${(retraits || []).map((r) => `<form class="carte ev-cmd form-retrait" data-id="${r.id}">
        <div class="ev-cmd-tete"><b>${esc(r.boutique)}</b><b>${fcfa(r.montant)}</b></div>
        <p>Envoyer sur <b>${op(r.operateur)} ${esc(r.numero)}</b> <button type="button" class="btn btn-lien btn-petit" data-copier="${esc(r.numero)}">Copier le numéro</button>
          · demandé le ${esc(date(r.cree_le))} · disponible ${fcfa(r.disponible)}</p>
        ${r.identite !== 'verifiee' ? '<div class="alerte alerte-alerte">Identité pas encore vérifiée.</div>' : ''}
        <p class="aide">Faites le transfert de ${fcfa(r.montant)} moins les frais Mobile Money, puis indiquez la référence et les frais retenus : le vendeur est prévenu.</p>
        <div class="rangee" style="align-items:flex-end"><div><label>Référence du transfert</label><input name="ref" required></div>
          <div><label>Frais de transfert (F)</label><input name="frais" type="number" min="0" value="0"></div>
          <div><button class="btn btn-ok">Payé</button></div><div><button type="button" class="btn btn-lien" data-refuser-retrait="${r.id}">Refuser</button></div></div></form>`).join('') || '<div class="carte vide">Aucun retrait demandé.</div>'}`;
    const idOk = Object.fromEntries((idts || []).map((x) => [x.id, x.identite_statut === 'verifiee']));
    const ligneVerser = (m) => !idOk[m.id] ? `<div class="carte ev-cmd"><div class="ev-cmd-tete"><b>${esc(m.nom)}</b><b>${fcfa(m.a_verser)}</b></div>
      <div class="alerte alerte-alerte">Identité pas encore vérifiée : pas de versement possible. Le marchand doit envoyer sa pièce depuis son espace (Mes gains), puis vous la validez dans <a href="#/marchands">Marchands</a>.</div></div>` : `<form class="carte ev-cmd form-verser" data-id="${m.id}">
      <div class="ev-cmd-tete"><b>${esc(m.nom)}</b><b>${fcfa(m.a_verser)}</b></div>
      <p class="discret">Verser sur : ${[m.numero_tmoney && 'T-Money ' + esc(m.numero_tmoney), m.numero_flooz && 'Flooz ' + esc(m.numero_flooz), m.lien_paiement && `<a href="${esc(m.lien_paiement)}" target="_blank" rel="noopener">son lien</a>`].filter(Boolean).join(' · ') || '<b>aucun numéro : demandez-le-lui</b>'}</p>
      <div class="rangee" style="align-items:flex-end"><div><label>Envoyé par</label><select name="op"><option value="tmoney">T-Money</option><option value="flooz">Flooz</option><option value="virement">Virement</option></select></div>
        <div><label>Référence du transfert</label><input name="ref" required></div><div><button class="btn btn-ok">Versement fait</button></div></div></form>`;
    vue.innerHTML = `<p><a href="#/reglages">← Réglages</a></p><h1>Versements</h1>
      <p class="discret">Faites le transfert depuis votre compte, puis enregistrez-le ici : le marchand est prévenu et le détail apparaît dans son espace.</p>
      ${blocRetraits}
      <h2>Tout verser (fin de mois)</h2><p class="discret">En fin de mois, versez à chaque vendeur tout son disponible, même sous le minimum de retrait.</p>
      ${aVerser.map(ligneVerser).join('') || '<div class="carte vide">Rien à verser pour le moment.</div>'}
      ${aEncaisser.length ? `<h2>Commissions à encaisser (ventes payées en espèces)</h2>${aEncaisser.map((m) => `<form class="carte ev-cmd form-encaisser" data-id="${m.id}">
        <div class="ev-cmd-tete"><b>${esc(m.nom)}</b><b>${fcfa(m.a_encaisser)}</b></div>
        <div class="rangee" style="align-items:flex-end"><div><label>Référence</label><input name="ref" required></div><div><button class="btn btn-second">Commission reçue</button></div></div></form>`).join('')}` : ''}
      <h2>Abonnements boutiques (échéance dans 5 jours ou dépassée)</h2>
      ${abos.map((m) => `<div class="carte ev-cmd"><div class="ev-cmd-tete"><b>${esc(m.nom)}</b><span class="badge badge-${m.a_jour ? 'alerte' : 'ko'}">${esc(LIB_FORMULE[m.formule] || '')} · ${esc(date(m.abonnement_jusqu_au))}</span></div>
        <p class="discret"><a href="#/marchands">Enregistrer le paiement dans Marchands</a> · <a href="${esc(waLien(m.telephone || '', 'Bonjour, votre abonnement Import Public arrive à échéance. '))}" target="_blank" rel="noopener">Lui écrire</a></p></div>`).join('') || '<div class="carte vide">Aucune échéance proche.</div>'}`;
    vue.querySelectorAll('[data-copier]').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copier); toast('Numéro copié'); } catch { prompt('Copiez :', b.dataset.copier); } }));
    vue.querySelectorAll('.form-retrait').forEach((f) => f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      occupe(f.querySelector('.btn-ok'), async () => {
        const { error: e } = await sb.rpc('payer_retrait', { p_id: f.dataset.id, p_reference: f.ref.value.trim(), p_frais: Number(f.frais.value) || 0 });
        if (e) { toast(msgErreur(e), 'ko'); return; }
        toast('Retrait enregistré, le vendeur est prévenu'); ctx.router();
      });
    }));
    vue.querySelectorAll('[data-refuser-retrait]').forEach((b) => b.addEventListener('click', () => {
      const motif = prompt('Motif (le vendeur le verra) :');
      if (!motif) return;
      occupe(b, async () => { const { error: e } = await sb.rpc('refuser_retrait', { p_id: b.dataset.refuserRetrait, p_motif: motif }); if (e) toast(msgErreur(e), 'ko'); else ctx.router(); });
    }));
    vue.querySelectorAll('.form-verser, .form-encaisser').forEach((f) => f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const verser = f.classList.contains('form-verser');
      occupe(f.querySelector('button'), async () => {
        const { data: t, error: e } = await sb.rpc('regler_marchand', { p_marchand: f.dataset.id, p_sens: verser ? 'versement' : 'encaissement',
          p_operateur: f.op ? f.op.value : 'tmoney', p_reference: f.ref.value, p_numero: null, p_formule: null });
        if (e) { toast(msgErreur(e), 'ko'); return; }
        toast(`${fcfa(t)} enregistré, le marchand est prévenu`); ctx.router();
      });
    }));
  }

  // ==================================================================
  // Envois de colis
  // ==================================================================
  async function vueEnvois(id, params) {
    const { data: acces } = await sb.rpc('colis_equipe');
    if (!acces) { vue.innerHTML = '<div class="carte vide">L\'envoi de colis n\'est pas encore ouvert.</div>'; return; }
    if (id) return vueEnvoi(id);
    const onglet = params.get('vue') || 'deposer';
    const [{ data: envois }, { data: convois }] = await Promise.all([
      sb.from('envois').select('id,reference,origine,statut,ville_depart,ville_arrivee,taille,description,total,destinataire_nom,destinataire_tel,cree_le,convoi_id,livraison_domicile,frais_livraison, profils:expediteur_id(nom_complet,telephone)')
        .neq('statut', 'annule').order('cree_le', { ascending: false }).limit(300),
      sb.from('convois').select('*').neq('statut', 'arrive').order('cree_le', { ascending: false })]);
    const E = envois || [];
    const filtres = [['deposer', 'À déposer', E.filter((e) => e.statut === 'cree')], ['convoi', 'À mettre en convoi', E.filter((e) => e.statut === 'depose' && !e.convoi_id)],
      ['convois', 'Convois', convois || []], ['arrives', 'Arrivés', E.filter((e) => e.statut === 'arrive')], ['livraisons', 'Livraisons demandées', E.filter((e) => e.livraison_domicile && e.statut !== 'remis')],
      ['tous', 'Tous', E]];
    const ligne = (e, avecCase) => `<div class="carte ev-cmd">
      <div class="ev-cmd-tete"><b>${avecCase ? `<input type="checkbox" data-sel="${e.id}" data-trajet="${esc(e.ville_depart + '>' + e.ville_arrivee)}"> ` : ''}<a href="#/envois/${e.id}">${esc(e.reference)}</a> · ${esc(e.ville_depart)} → ${esc(e.ville_arrivee)}</b>
        <span class="badge badge-info">${esc(STATUTS_ENVOI[e.statut])}</span></div>
      <p class="discret">${e.origine === 'commande' ? '<b>Commande client</b> · ' : ''}${esc(e.taille)} · ${esc(e.description)} · ${fcfa(e.total)} · de ${esc((e.profils && e.profils.nom_complet) || '')} pour ${esc(e.destinataire_nom)} (${esc(e.destinataire_tel)})</p></div>`;
    const courant = filtres.find((f) => f[0] === onglet) || filtres[0];
    let corps;
    if (onglet === 'convois') {
      corps = (convois || []).map((c) => `<div class="carte ev-cmd"><div class="ev-cmd-tete"><b>${esc(c.reference)} · ${esc(c.ville_depart)} → ${esc(c.ville_arrivee)}</b>
          <span class="badge badge-info">${c.statut === 'prepare' ? 'En préparation' : 'En route'}</span></div>
        <p class="discret">${esc(c.compagnie || 'Compagnie non précisée')} · ${E.filter((e) => e.convoi_id === c.id).length} colis</p>
        <div class="boutons">${c.statut === 'prepare' ? `<button class="btn btn-petit" data-convoi="${c.id}" data-etape="en_route">Parti : prévenir les clients</button>`
          : `<button class="btn btn-ok btn-petit" data-convoi="${c.id}" data-etape="arrive">Arrivé : prévenir les clients</button>`}</div></div>`).join('') || '<div class="carte vide">Aucun convoi en cours.</div>';
    } else {
      corps = courant[2].map((e) => ligne(e, onglet === 'convoi')).join('') || '<div class="carte vide">Rien ici pour l\'instant.</div>';
      if (onglet === 'convoi' && courant[2].length) corps = `<form class="carte rangee" id="form-convoi" style="align-items:flex-end">
        <div><label>Compagnie de transport</label><input id="cv-comp" placeholder="Ex. : nom de la compagnie, heure du départ"></div>
        <div><button class="btn">Créer le convoi avec les colis cochés</button></div></form>` + corps;
    }
    vue.innerHTML = `<p><a href="#/reglages">← Réglages</a></p><h1>Envois de colis</h1>
      <div class="filtres">${filtres.map(([k, l, x]) => `<a class="${k === onglet ? 'actif' : ''}" href="#/envois?vue=${k}">${l}${x.length && k !== 'tous' ? ` <span class="pastille">${x.length}</span>` : ''}</a>`).join('')}</div>
      ${corps}`;
    const fc = document.getElementById('form-convoi');
    if (fc) fc.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const sel = [...vue.querySelectorAll('[data-sel]:checked')];
      if (!sel.length) { toast('Cochez les colis du convoi', 'ko'); return; }
      const trajets = new Set(sel.map((x) => x.dataset.trajet));
      if (trajets.size > 1) { toast('Un convoi = un seul trajet : cochez des colis qui vont au même endroit', 'ko'); return; }
      const [dep, arr] = [...trajets][0].split('>');
      occupe(fc.querySelector('button'), async () => {
        const { error } = await sb.rpc('creer_convoi', { p_depart: dep, p_arrivee: arr, p_compagnie: document.getElementById('cv-comp').value, p_envois: sel.map((x) => x.dataset.sel) });
        if (error) { toast(msgErreur(error), 'ko'); return; }
        toast('Convoi créé'); location.hash = '#/envois?vue=convois';
      });
    });
    vue.querySelectorAll('[data-convoi]').forEach((b) => b.addEventListener('click', () => occupe(b, async () => {
      const { data: n, error } = await sb.rpc('avancer_convoi', { p_convoi: b.dataset.convoi, p_statut: b.dataset.etape });
      if (error) { toast(msgErreur(error), 'ko'); return; }
      toast(`${n} colis mis à jour, expéditeurs prévenus. Pensez aux destinataires sans compte (alertes).`); ctx.router();
    })));
  }

  async function vueEnvoi(id) {
    const { data: e } = await sb.from('envois').select('*, profils:expediteur_id(nom_complet,telephone)').eq('id', id).maybeSingle();
    if (!e) { vue.innerHTML = '<div class="carte vide">Envoi introuvable.</div>'; return; }
    const [{ data: evts }, { data: txt }, photo] = await Promise.all([
      sb.from('evenements_envoi').select('*').eq('envoi_id', id).order('cree_le'),
      sb.rpc('texte_destinataire', { p_envoi: id }),
      e.photo_path ? sb.storage.from('envois').createSignedUrl(e.photo_path, 3600).then((r) => r.data && r.data.signedUrl) : null]);
    vue.innerHTML = `<p><a href="#/envois">← Envois</a></p>
      <h1>${esc(e.reference)} <span class="badge badge-info">${esc(STATUTS_ENVOI[e.statut])}</span></h1>
      <div class="deux-colonnes"><div class="colonne">
      <div class="carte"><dl class="fiche">
        <dt>Trajet</dt><dd>${esc(e.ville_depart)} → ${esc(e.ville_arrivee)}</dd>
        <dt>Colis</dt><dd>${esc(e.taille)} · ${esc(e.description)}${e.valeur_declaree ? ' · valeur ' + fcfa(e.valeur_declaree) : ''}</dd>
        <dt>Prix</dt><dd>${fcfa(e.total)}${e.prix_assurance ? ' (dont assurance ' + fcfa(e.prix_assurance) + ')' : ''} · ${e.paye ? 'payé' : 'à payer au dépôt'}</dd>
        <dt>Expéditeur</dt><dd>${esc((e.profils && e.profils.nom_complet) || '')} · ${esc((e.profils && e.profils.telephone) || '')}</dd>
        <dt>Destinataire</dt><dd>${esc(e.destinataire_nom)} · <a href="${esc(waLien(e.destinataire_tel, ''))}" target="_blank" rel="noopener">${esc(e.destinataire_tel)}</a>${e.destinataire_id ? ' · a un compte' : ' · sans compte'}</dd>
        <dt>Code de retrait</dt><dd><b>${esc(e.code_retrait)}</b></dd>
        ${e.livraison_domicile ? `<dt>Livraison</dt><dd>${esc(e.adresse_livraison || '')}${e.frais_livraison ? ' · ' + fcfa(e.frais_livraison) : ''}</dd>` : ''}
        ${e.frais_garde ? `<dt>Garde</dt><dd>${fcfa(e.frais_garde)}</dd>` : ''}
      </dl>${photo ? `<img src="${esc(photo)}" alt="" style="max-width:100%;border-radius:10px;margin-top:10px">` : ''}</div>
      <div class="carte"><h2>Historique</h2>${(evts || []).map((x) => `<p>${esc(STATUTS_ENVOI[x.statut] || x.statut)} · ${esc(date(x.cree_le, true))}${x.lieu ? ' · ' + esc(x.lieu) : ''}</p>`).join('')}</div>
      </div><div class="colonne">
      <div class="carte"><h2>Actions</h2><div class="boutons">
        ${e.statut === 'cree' ? `<select id="dep-taille">${TAILLES.map(([v, l]) => `<option value="${v}"${v === e.taille ? ' selected' : ''}>${l}</option>`).join('')}</select>
          <button class="btn btn-ok" id="deposer">Colis déposé et payé</button><button class="btn btn-lien" id="annuler">Annuler l'envoi</button>` : ''}
        ${e.statut === 'arrive' ? `<input id="code" inputmode="numeric" maxlength="6" placeholder="Code du destinataire"><button class="btn btn-ok" id="remettre">Remettre au destinataire</button>` : ''}
      </div></div>
      ${e.livraison_domicile && e.statut !== 'remis' ? `<form class="carte" id="form-frais"><h2>Frais de livraison</h2><input name="frais" type="number" min="0" step="100" value="${e.frais_livraison ?? ''}">
        <button class="btn btn-second" style="margin-top:8px">Enregistrer</button></form>` : ''}
      <div class="carte"><h2>Prévenir le destinataire</h2><p class="discret">${e.destinataire_id ? 'Il a un compte : il est prévenu automatiquement. Vous pouvez aussi lui écrire.' : 'Il n\'a pas de compte : envoyez-lui ce message sur WhatsApp.'}</p>
        <a class="btn btn-wa" href="${esc(waLien(e.destinataire_tel, txt || ''))}" target="_blank" rel="noopener">Envoyer sur WhatsApp</a></div>
      </div></div>`;
    const d = document.getElementById('deposer');
    if (d) d.addEventListener('click', () => occupe(d, async () => {
      const { error } = await sb.rpc('deposer_envoi', { p_envoi: id, p_taille: document.getElementById('dep-taille').value });
      if (error) { toast(msgErreur(error), 'ko'); return; }
      toast('Dépôt enregistré : l\'expéditeur est prévenu'); ctx.router();
    }));
    const a = document.getElementById('annuler');
    if (a) a.addEventListener('click', () => { if (confirm('Annuler cet envoi ?')) occupe(a, async () => {
      const { error } = await sb.rpc('annuler_envoi', { p_envoi: id }); if (error) toast(msgErreur(error), 'ko'); else ctx.router(); }); });
    const r = document.getElementById('remettre');
    if (r) r.addEventListener('click', () => occupe(r, async () => {
      const { data: garde, error } = await sb.rpc('remettre_envoi', { p_envoi: id, p_code: document.getElementById('code').value.trim() });
      if (error) { toast(msgErreur(error), 'ko'); return; }
      toast(garde ? `Remis. Frais de garde à encaisser : ${fcfa(garde)}` : 'Colis remis : l\'expéditeur est prévenu'); ctx.router();
    }));
    const ff = document.getElementById('form-frais');
    if (ff) ff.addEventListener('submit', (ev) => {
      ev.preventDefault();
      occupe(ff.querySelector('button'), async () => {
        const { error } = await sb.from('envois').update({ frais_livraison: Number(ff.frais.value) || null }).eq('id', id);
        if (error) toast(msgErreur(error), 'ko'); else { toast('Frais enregistrés : prévenez le destinataire'); ctx.router(); }
      });
    });
  }

  // Campagne proposée par un groupeur : qui, coût déclaré, marge, commission
  async function bandeauCampagne(c) {
    if (!c || !c.groupeur_id) return;
    const { data: g } = await sb.from('groupeurs').select('nom,type,taux_commission,whatsapp').eq('id', c.groupeur_id).maybeSingle();
    if (!g || g.type === 'plateforme') return;
    const marge = c.cout_unitaire != null ? c.prix_unitaire - c.cout_unitaire : null;
    const html = `<div class="alerte alerte-info bandeau-groupeur">Groupage proposé par <b>${esc(g.nom)}</b>${c.statut === 'brouillon' ? ' · <b>à vérifier et publier</b>' : ''} ·
      coût déclaré ${c.cout_unitaire != null ? fcfa(c.cout_unitaire) + '/pièce · marge ' + fcfa(marge) + '/pièce · votre commission ' + fcfa(Math.round(marge * Number(g.taux_commission || 10) / 100)) + '/pièce' : '<b>non renseigné</b>'}
      ${g.whatsapp ? ` · <a href="${esc(waLien(g.whatsapp, 'Bonjour, à propos de votre groupage « ' + c.titre + ' » : '))}" target="_blank" rel="noopener">écrire au groupeur</a>` : ''}</div>`;
    let essais = 0;
    const t = setInterval(() => {
      const h1 = vue.querySelector('h1');
      if (h1 && !vue.querySelector('.bandeau-groupeur')) { h1.insertAdjacentHTML('afterend', html); clearInterval(t); }
      if (++essais > 60) clearInterval(t);
    }, 50);
  }

  return {
    bandeauCampagne,
    routes: { candidatures: vueCandidatures, candidature: vueCandidature, marchands: vueMarchands, versements: vueVersements, envois: vueEnvois },
    sectionsReglages, cartesReglages
  };
};
