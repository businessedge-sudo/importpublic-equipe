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
      sb.from('parametres').select('cle,valeur,libelle').like('cle', 'colis_%').order('cle'),
      sb.from('villes_colis').select('*').order('zone').order('nom'),
      sb.from('points_retrait').select('id,nom,ville,actif,collecte').order('ville')]);
    etat.etatsFonctions = Object.fromEntries((fonctions || []).map((f) => [f.code, f.etat]));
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
        ${(params || []).map((p) => `<label>${esc(p.libelle || p.cle)}</label><input type="number" min="0" step="any" data-param="${esc(p.cle)}" value="${Number(p.valeur)}">`).join('')}
        <button class="btn" style="margin-top:12px">Enregistrer les tarifs</button>
      </form>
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
      <a class="tuile vert" href="#/marchands"><span class="tuile-ico">${window.ICO.sac}</span><b>Marchands</b><span>Boutiques, badges, facturation</span></a>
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
    const nomPiece = { cni: 'Carte d\'identité', passeport: 'Passeport', electeur: 'Carte d\'électeur' }[c.piece_type] || 'Pièce d\'identité';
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
      </div><div class="colonne"><div class="carte"><h2>Pièces</h2><div class="cand-imgs">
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
  async function vueMarchands() {
    if (!estSupport()) return refuse();
    const { data, error } = await sb.rpc('stats_marchands');
    if (error) { vue.innerHTML = `<div class="carte vide">${esc(msgErreur(error))}</div>`; return; }
    const total = (data || []).reduce((t, m) => t + Number(m.a_facturer || 0), 0);
    vue.innerHTML = `<p><a href="#/reglages">← Réglages</a></p><h1>Marchands</h1>
      <p class="discret">Groupeurs : forfait par groupage publié. Vendeurs : commission en % des paiements validés. La période d'essai n'est pas facturée.</p>
      ${(data || []).length ? `<div class="carte"><b>Total à facturer : ${fcfa(total)}</b></div>` : ''}
      ${(data || []).map((m) => `<div class="carte ev-cmd">
        <div class="ev-cmd-tete"><b>${esc(m.nom)}</b><span>${m.verification === 'verifie' ? '<span class="badge badge-ok">✓ Vérifié</span>' : '<span class="badge badge-info">Identifié</span>'}
          ${m.statut === 'suspendu' ? '<span class="badge badge-ko">Suspendu</span>' : ''}</span></div>
        <p class="discret">${m.type === 'groupeur' ? 'Groupeur' : 'Vendeur'} · ${esc(m.ville || '')} · <a href="${esc(waLien(m.telephone || '', 'Bonjour, '))}" target="_blank" rel="noopener">${esc(m.telephone || '')}</a> · depuis le ${esc(date(m.cree_le))}</p>
        <div class="ls-chiffres">
          <div><b>${m.type === 'groupeur' ? m.campagnes_publiees : m.articles}</b><span>${m.type === 'groupeur' ? 'Groupages publiés' : 'Articles en vente'}</span></div>
          <div><b>${m.commandes}</b><span>Commandes</span></div><div><b>${fcfa(m.encaisse)}</b><span>Encaissé par lui</span></div>
          <div><b>${fcfa(m.a_facturer)}</b><span>À facturer</span></div></div>
        <form class="rangee form-marchand" data-id="${m.id}" style="align-items:flex-end">
          ${m.type === 'groupeur' ? `<div><label>Forfait par groupage (F)</label><input name="forfait" type="number" min="0" value="${m.forfait_campagne ?? ''}"></div>`
            : `<div><label>Commission (%)</label><input name="taux" type="number" min="0" max="50" step="0.5" value="${m.taux_commission ?? ''}"></div>`}
          <div><label>Essai gratuit jusqu'au</label><input name="essai" type="date" value="${m.essai_jusqu_au || ''}"></div>
          <div><button class="btn btn-second">Enregistrer</button></div></form>
        <div class="boutons">
          <a class="btn btn-second btn-petit" href="${esc(cfg.urlSite)}/#/boutique/${esc(m.slug)}" target="_blank" rel="noopener">Voir la boutique</a>
          <a class="btn btn-second btn-petit" href="${esc(cfg.urlSite)}/#/espace-vendeur/${m.id}" target="_blank" rel="noopener">Son espace</a>
          <button class="btn btn-second btn-petit" data-badge="${m.id}" data-v="${m.verification}">${m.verification === 'verifie' ? 'Retirer le badge vérifié' : 'Boutique visitée : badge vérifié'}</button>
          <button class="btn btn-lien btn-petit" data-statut="${m.id}" data-s="${m.statut}">${m.statut === 'actif' ? 'Suspendre' : 'Réactiver'}</button></div>
      </div>`).join('') || '<div class="carte vide">Aucun vendeur ni groupeur pour l\'instant.</div>'}`;
    const maj = (id, champs, msg) => sb.from('groupeurs').update(champs).eq('id', id).then(({ error }) => { if (error) toast(msgErreur(error), 'ko'); else { toast(msg); ctx.router(); } });
    vue.querySelectorAll('.form-marchand').forEach((f) => f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      occupe(f.querySelector('button'), async () => {
        const ch = { essai_jusqu_au: f.essai.value || null };
        if (f.forfait) ch.forfait_campagne = f.forfait.value === '' ? null : Number(f.forfait.value);
        if (f.taux) ch.taux_commission = f.taux.value === '' ? null : Number(f.taux.value);
        await maj(f.dataset.id, ch, 'Conditions enregistrées');
      });
    }));
    vue.querySelectorAll('[data-badge]').forEach((b) => b.addEventListener('click', () => occupe(b, () => maj(b.dataset.badge,
      b.dataset.v === 'verifie' ? { verification: 'identifie', verifie_le: null } : { verification: 'verifie', verifie_le: new Date().toISOString() }, 'Badge mis à jour'))));
    vue.querySelectorAll('[data-statut]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.s === 'actif' && !confirm('Suspendre ce marchand ? Sa boutique et son espace seront fermés.')) return;
      occupe(b, () => maj(b.dataset.statut, { statut: b.dataset.s === 'actif' ? 'suspendu' : 'actif' }, b.dataset.s === 'actif' ? 'Marchand suspendu' : 'Marchand réactivé'));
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
      sb.from('envois').select('id,reference,statut,ville_depart,ville_arrivee,taille,description,total,destinataire_nom,destinataire_tel,cree_le,convoi_id,livraison_domicile,frais_livraison, profils:expediteur_id(nom_complet,telephone)')
        .neq('statut', 'annule').order('cree_le', { ascending: false }).limit(300),
      sb.from('convois').select('*').neq('statut', 'arrive').order('cree_le', { ascending: false })]);
    const E = envois || [];
    const filtres = [['deposer', 'À déposer', E.filter((e) => e.statut === 'cree')], ['convoi', 'À mettre en convoi', E.filter((e) => e.statut === 'depose' && !e.convoi_id)],
      ['convois', 'Convois', convois || []], ['arrives', 'Arrivés', E.filter((e) => e.statut === 'arrive')], ['livraisons', 'Livraisons demandées', E.filter((e) => e.livraison_domicile && e.statut !== 'remis')],
      ['tous', 'Tous', E]];
    const ligne = (e, avecCase) => `<div class="carte ev-cmd">
      <div class="ev-cmd-tete"><b>${avecCase ? `<input type="checkbox" data-sel="${e.id}" data-trajet="${esc(e.ville_depart + '>' + e.ville_arrivee)}"> ` : ''}<a href="#/envois/${e.id}">${esc(e.reference)}</a> · ${esc(e.ville_depart)} → ${esc(e.ville_arrivee)}</b>
        <span class="badge badge-info">${esc(STATUTS_ENVOI[e.statut])}</span></div>
      <p class="discret">${esc(e.taille)} · ${esc(e.description)} · ${fcfa(e.total)} · de ${esc((e.profils && e.profils.nom_complet) || '')} pour ${esc(e.destinataire_nom)} (${esc(e.destinataire_tel)})</p></div>`;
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

  return {
    routes: { candidatures: vueCandidatures, candidature: vueCandidature, marchands: vueMarchands, envois: vueEnvois },
    sectionsReglages, cartesReglages
  };
};
