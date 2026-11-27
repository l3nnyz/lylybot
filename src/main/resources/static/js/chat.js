(() => {
    const $ = (id) => document.getElementById(id);
    const app = $("app");
    const saisie = $("saisie");
    const envoyer = $("btn-envoyer");
    const fil = $("fil");
    const historique = $("historique");
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stocke = {
        lire: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
        ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
    };

    const btnMenu = $("btn-menu");
    function regleMenu(ferme) {
        app.classList.toggle("menu-ferme", ferme);
        btnMenu.setAttribute("aria-expanded", String(!ferme));
        stocke.ecrire("lylybot.menu", ferme ? "ferme" : "ouvert");
    }
    regleMenu(stocke.lire("lylybot.menu") === "ferme");
    btnMenu.addEventListener("click", () => regleMenu(!app.classList.contains("menu-ferme")));

    historique.addEventListener("click", (e) => {
        const g = e.target.closest(".app-groupe");
        if (!g) return;
        g.classList.toggle("replie");
        let n = g.nextElementSibling;
        while (n && n.classList.contains("app-conv")) { n.classList.toggle("cache", g.classList.contains("replie")); n = n.nextElementSibling; }
    });

    function ajuste() {
        saisie.style.height = "auto";
        saisie.style.height = Math.min(saisie.scrollHeight, 200) + "px";
        envoyer.disabled = saisie.value.trim() === "";
    }
    saisie.addEventListener("input", ajuste);
    saisie.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("formulaire").requestSubmit(); }
    });
    saisie.focus();

    $("suggestions").addEventListener("click", (e) => {
        const b = e.target.closest("[data-texte]");
        if (!b) return;
        saisie.value = b.dataset.texte;
        ajuste();
        saisie.focus();
        saisie.setSelectionRange(saisie.value.length, saisie.value.length);
    });

    const exemples = ["Demandez n'importe quoi", "Expliquez-moi la photosynthèse simplement", "Aidez-moi à écrire un e-mail", "Donnez-moi des idées de recettes"];
    let ex = 0;
    if (!reduit) {
        setInterval(() => {
            if (saisie.value || document.activeElement === saisie || app.classList.contains("en-cours")) return;
            ex = (ex + 1) % exemples.length;
            saisie.placeholder = exemples[ex];
        }, 3500);
    }

    let titreAjoute = Boolean(app.dataset.conv);
    const iconeCopier = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
    const iconeOk = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>';
    function boutonCopier() {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "msg-copier";
        b.title = "Copier la réponse";
        b.setAttribute("aria-label", "Copier la réponse");
        return b;
    }
    function garnirCopier(b) { b.innerHTML = iconeCopier; }
    fil.querySelectorAll(".msg-copier").forEach(garnirCopier);
    fil.addEventListener("click", async (e) => {
        const b = e.target.closest(".msg-copier");
        if (!b) return;
        const prec = b.closest(".msg-groupe")?.querySelector(".msg-ia");
        const texte = prec?.dataset.brut ?? prec?.textContent ?? "";
        try { await navigator.clipboard.writeText(texte); }
        catch {
            const t = document.createElement("textarea");
            t.value = texte; document.body.appendChild(t); t.select();
            document.execCommand("copy"); t.remove();
        }
        b.innerHTML = iconeOk; b.classList.add("ok");
        setTimeout(() => { b.innerHTML = iconeCopier; b.classList.remove("ok"); }, 1500);
    });
    function rendMarkdown(el) {
        const brut = el.textContent;
        el.dataset.brut = brut;
        if (window.marked && window.DOMPurify) {
            el.innerHTML = DOMPurify.sanitize(marked.parse(brut));
            el.querySelectorAll("a").forEach((a) => { a.target = "_blank"; a.rel = "noopener noreferrer"; });
            el.classList.add("md");
        }
    }
    fil.querySelectorAll(".msg-ia").forEach(rendMarkdown);
    fil.scrollTop = fil.scrollHeight;

    // Lecture vocale (Web Speech API) : option globale, mémorisée dans le navigateur
    const tts = {
        dispo: "speechSynthesis" in window,
        actif: false,
        bouton: $("btn-tts"),
        voix() {
            const v = speechSynthesis.getVoices();
            return v.find((x) => x.lang === "fr-FR" && /Google|Microsoft|Natural/i.test(x.name))
                ?? v.find((x) => x.lang.startsWith("fr")) ?? null;
        },
        texte(el) {
            const c = el.cloneNode(true);
            c.querySelectorAll("pre").forEach((p) => p.replaceWith(" (bloc de code) "));
            // Images (et leurs légendes / liens qui ne contiennent qu'une image)
            c.querySelectorAll("img, picture, figure, svg, video").forEach((x) => x.remove());
            c.querySelectorAll("a").forEach((a) => { if (!a.textContent.trim()) a.remove(); });
            // Crédit photo sous les images (« Photo : … sur Pexels ») : affiché mais pas lu
            c.querySelectorAll("em").forEach((x) => { if (/^Photo\s*:.*sur Pexels$/i.test(x.textContent.trim())) x.remove(); });
            return c.textContent
                .replace(/!\[[^\]]*]\([^)]*\)/g, " ")                // image Markdown non convertie
                .replace(/\bhttps?:\/\/\S+/g, " ")                    // URL nues
                .replace(/\p{Regional_Indicator}{2}/gu, " ")          // drapeaux
                .replace(/[#*0-9]️?⃣/g, " ")                // touches 1️⃣ #️⃣
                .replace(/\p{Extended_Pictographic}(\p{Emoji_Modifier}|️|‍\p{Extended_Pictographic})*/gu, " ")
                .replace(/[️‍⃣]|\p{Emoji_Modifier}/gu, "")   // restes invisibles
                .replace(/\s+/g, " ")
                .trim();
        },
        courant: null,
        lire(el, force = false) {
            if (!this.dispo || (!this.actif && !force) || !el) return;
            speechSynthesis.cancel();
            this.courant = el;
            // Découpage par phrases : Chrome coupe les énoncés trop longs
            const phrases = this.texte(el).match(/[^.!?…]+[.!?…]*/g) ?? [];
            const voix = this.voix();
            phrases.forEach((p, i) => {
                const u = new SpeechSynthesisUtterance(p.trim());
                u.lang = "fr-FR";
                u.voice = voix;
                // Navigateur qui refuse la lecture sans interaction : on relance au premier geste
                if (i === 0) u.onerror = (e) => {
                    if (e.error !== "not-allowed") return;
                    const relance = () => {
                        document.removeEventListener("pointerdown", relance);
                        document.removeEventListener("keydown", relance);
                        this.lire(el);
                    };
                    document.addEventListener("pointerdown", relance);
                    document.addEventListener("keydown", relance);
                };
                speechSynthesis.speak(u);
            });
        },
        regle(actif) {
            this.actif = actif;
            this.bouton.setAttribute("aria-pressed", String(actif));
            this.bouton.title = "Lecture vocale : " + (actif ? "activée" : "désactivée");
            stocke.ecrire("lylybot.tts", actif ? "1" : "0");
            app.classList.toggle("tts-actif", actif);
            if (!actif) speechSynthesis.cancel();
        },
    };
    // Le robot bouge la bouche tant que le navigateur parle (plus fiable que onend, qui saute parfois après cancel())
    const robot = $("robot");
    // Écoute : il regarde la saisie pendant que l'utilisateur tape
    let delaiEcoute;
    // Erreur de la requête : yeux en croix, et on ne relit rien
    const erreurAffichee = Boolean(fil.querySelector(".msg-erreur"));
    robot.classList.toggle("erreur", erreurAffichee);
    saisie.addEventListener("input", () => {
        robot.classList.remove("erreur");
        robot.classList.add("ecoute");
        clearTimeout(delaiEcoute);
        delaiEcoute = setTimeout(() => robot.classList.remove("ecoute"), 1200);
    });
    saisie.addEventListener("blur", () => robot.classList.remove("ecoute"));
    if (tts.dispo) setInterval(() => {
        const parle = speechSynthesis.speaking && !speechSynthesis.paused;
        if (!parle) tts.courant = null;
        robot.classList.toggle("parle", parle);
        fil.querySelectorAll(".msg-groupe").forEach((g) => {
            g.querySelector(".msg-lire")?.classList.toggle("actif", parle && g.contains(tts.courant));
        });
    }, 120);

    // Bouton "lire à voix haute" à côté de "copier", sur chaque réponse
    const iconeLire = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
    function ajouteLire(g) {
        if (!tts.dispo || g.querySelector(".msg-lire")) return;
        // Copier + lire sur une même ligne sous la bulle
        let actions = g.querySelector(".msg-actions");
        if (!actions) {
            actions = document.createElement("div");
            actions.className = "msg-actions";
            const copier = g.querySelector(".msg-copier");
            if (copier) actions.appendChild(copier);
            g.appendChild(actions);
        }
        const b = document.createElement("button");
        b.type = "button";
        b.className = "msg-lire";
        b.title = "Lire à voix haute";
        b.setAttribute("aria-label", "Lire à voix haute");
        b.innerHTML = iconeLire;
        actions.appendChild(b);
    }
    fil.querySelectorAll(".msg-groupe").forEach(ajouteLire);
    fil.addEventListener("click", (e) => {
        const b = e.target.closest(".msg-lire");
        if (!b) return;
        const el = b.closest(".msg-groupe").querySelector(".msg-ia");
        if (speechSynthesis.speaking && tts.courant === el) { speechSynthesis.cancel(); tts.courant = null; return; }
        tts.lire(el, true);
    });
    if (tts.dispo) {
        tts.bouton.hidden = false;
        tts.regle(stocke.lire("lylybot.tts") === "1");
        tts.bouton.addEventListener("click", () => tts.regle(!tts.actif));
        // La réponse arrive après rechargement de la page : on lit la dernière si on vient d'envoyer
        let attente = null;
        try { attente = sessionStorage.getItem("lylybot.tts.attente"); sessionStorage.removeItem("lylybot.tts.attente"); } catch {}
        // On ne lit que si une nouvelle réponse est arrivée (plus de réponses qu'à l'envoi) et sans erreur
        const reponses = fil.querySelectorAll(".msg-ia");
        if (attente !== null && !erreurAffichee && reponses.length > Number(attente)) {
            const derniere = reponses[reponses.length - 1];
            let fait = false;
            const go = () => { if (!fait) { fait = true; tts.lire(derniere); } };
            if (speechSynthesis.getVoices().length) go();
            else {
                speechSynthesis.addEventListener("voiceschanged", go, { once: true });
                setTimeout(go, 800);
            }
        }
        window.addEventListener("pagehide", () => speechSynthesis.cancel());
    }

    function bulle(role, texte) {
        const d = document.createElement("div");
        d.className = "msg msg-" + role;
        d.textContent = texte;
        if (role === "ia") {
            const g = document.createElement("div");
            g.className = "msg-groupe";
            const bc = boutonCopier(); garnirCopier(bc);
            g.append(d, bc);
            ajouteLire(g);
            fil.appendChild(g);
        } else fil.appendChild(d);
        fil.scrollTo({ top: fil.scrollHeight, behavior: reduit ? "auto" : "smooth" });
        return d;
    }
    function ajouteHistorique(titre) {
        const a = document.createElement("div");
        a.className = "app-conv nouvelle";
        const lien = document.createElement("span");
        lien.className = "app-conv-lien";
        lien.textContent = titre.length > 40 ? titre.slice(0, 40) + "…" : titre;
        a.appendChild(lien);
        const groupe = $("groupe-aujourdhui");
        if (groupe) groupe.after(a); else historique.prepend(a);
        historique.querySelector(".app-vide")?.remove();
    }

    const fournisseur = $("fournisseur");
    function verrouilleFournisseur(verrou) {
        fournisseur.classList.toggle("verrouille", verrou);
        fournisseur.title = verrou ? "Le fournisseur est fixé pour cette conversation" : "";
    }

    let envoiEnCours = false;
    const formulaire = $("formulaire");
    const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

    // Transition accueil → chat : le robot court vers la gauche, rentre son corps, puis se pose à gauche du champ.
    // basculeChat() fait passer la page en mode chat au bon moment (après la mesure des positions de départ).
    async function lancerConversation(basculeChat) {
        saisie.blur();
        const debut = robot.querySelector("svg").getBoundingClientRect();
        const formDebut = formulaire.getBoundingClientRect();

        // Un clone fait l'animation, le vrai robot attend caché à sa place finale
        const acteur = robot.cloneNode(true);
        acteur.removeAttribute("id");
        acteur.classList.remove("ecoute", "parle", "reflechit");
        acteur.classList.add("acteur", "corps", "court");
        acteur.style.left = debut.left + "px";
        acteur.style.top = debut.top + "px";
        acteur.style.width = debut.width + "px";
        acteur.style.setProperty("--taille", debut.width + "px");
        document.body.appendChild(acteur);

        robot.classList.remove("corps");
        robot.style.visibility = "hidden";
        basculeChat();

        const fin = robot.querySelector("svg").getBoundingClientRect();
        const formFin = formulaire.getBoundingClientRect();
        formulaire.animate(
            [{ transform: `translate(${formDebut.left - formFin.left}px, ${formDebut.top - formFin.top}px)` }, { transform: "none" }],
            { duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" }
        );
        const dx = fin.left - debut.left;
        const dy = fin.top - debut.top;
        const echelle = fin.width / debut.width;

        // 1. Court vers la gauche
        await acteur.animate(
            [{ transform: "translate(0, 0)" }, { transform: `translate(${dx}px, 0)` }],
            { duration: Math.max(900, Math.abs(dx) * 3.5), easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" }
        ).finished;

        // 2. Rentre le corps dans la tête
        acteur.classList.replace("court", "rentre");
        await attendre(780);
        acteur.querySelector("svg").animate(
            [{ transform: "scale(1)" }, { transform: "scale(1.1, 0.9)" }, { transform: "scale(0.96, 1.05)" }, { transform: "scale(1)" }],
            { duration: 320, easing: "ease-out" }
        );
        await attendre(200);

        // 3. La tête se pose à gauche du champ
        await acteur.animate(
            [{ transform: `translate(${dx}px, 0) scale(1)` }, { transform: `translate(${dx}px, ${dy}px) scale(${echelle})` }],
            { duration: 480, easing: "cubic-bezier(.34,1.3,.64,1)", fill: "forwards" }
        ).finished;

        robot.style.visibility = "";
        acteur.remove();
    }

    function basculeChat(texte) {
        app.classList.add("en-cours");
        bulle("moi", texte);
        if (!titreAjoute) { ajouteHistorique(texte); titreAjoute = true; }
        fil.querySelector(".msg-erreur")?.remove();
        saisie.readOnly = true;
        envoyer.disabled = true;
        fournisseur.classList.add("verrouille");
        fil.appendChild($("modele-frappe").content.cloneNode(true));
        fil.scrollTo({ top: fil.scrollHeight, behavior: "smooth" });
    }

    formulaire.addEventListener("submit", async (e) => {
        e.preventDefault();
        const texte = saisie.value.trim();
        if (!texte || envoiEnCours) return;
        envoiEnCours = true;
        if (tts.dispo) {
            speechSynthesis.cancel();
            if (tts.actif) { try { sessionStorage.setItem("lylybot.tts.attente", String(fil.querySelectorAll(".msg-ia").length)); } catch {} }
        }
        robot.classList.remove("ecoute", "erreur");
        // Premier message depuis l'accueil avec le robot visible : on joue la transition avant d'envoyer
        if (!app.classList.contains("en-cours")) {
            try { await lancerConversation(() => basculeChat(texte)); }
            catch { robot.style.visibility = ""; document.querySelectorAll(".robot.acteur").forEach((a) => a.remove()); }
        }
        if (!app.classList.contains("en-cours")) basculeChat(texte);
        // Réflexion : l'ancienne page reste affichée tant que le serveur attend la réponse de l'IA
        robot.classList.add("reflechit");
        requestAnimationFrame(() => setTimeout(() => formulaire.submit(), 60));
    });

    historique.addEventListener("submit", (e) => {
        const msg = e.target.dataset.confirme;
        if (msg && !confirm(msg)) e.preventDefault();
    });

    $("btn-nouvelle").addEventListener("click", (e) => {
        if (app.dataset.conv) return;
        e.preventDefault();
        app.classList.remove("en-cours");
        robot.classList.remove("reflechit", "parle", "ecoute");
        robot.classList.add("corps");
        verrouilleFournisseur(false);
        fil.replaceChildren();
        titreAjoute = false;
        saisie.value = "";
        ajuste();
        saisie.focus();
    });
})();