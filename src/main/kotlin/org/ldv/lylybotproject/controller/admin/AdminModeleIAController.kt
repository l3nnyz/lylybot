package org.ldv.lylybotproject.controller.admin

import org.ldv.lylybotproject.model.dao.ConversationDAO
import org.ldv.lylybotproject.model.dao.FourniseurIADAO
import org.ldv.lylybotproject.model.dao.ModeleIADAO
import org.ldv.lylybotproject.model.entity.FourniseurIA
import org.ldv.lylybotproject.model.entity.ModeleIA
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Controller
import org.springframework.ui.Model
import org.springframework.web.bind.annotation.*
import org.springframework.web.server.ResponseStatusException
import org.springframework.web.servlet.mvc.support.RedirectAttributes

@Controller
@RequestMapping("/admin/modeles-ia")
class AdminModeleIAController(
    private val modeleIADAO: ModeleIADAO,
    private val fourniseurIADAO: FourniseurIADAO,
    private val conversationDAO: ConversationDAO,
) {
    @GetMapping
    fun index(model: Model): String {
        model.addAttribute("modelesIA", modeleIADAO.findAll())
        return "admin/modeleIA/index"
    }

    @GetMapping("/create")
    fun create(model: Model): String {
        model.addAttribute("fourniseursIA", fourniseurIADAO.findAll())
        return "admin/modeleIA/create"
    }

    @PostMapping
    fun store(
        @RequestParam nom: String,
        @RequestParam identifiantAPI: String,
        @RequestParam urlAPI: String,
        @RequestParam description: String,
        @RequestParam cheminLogo: String,
        @RequestParam fourniseurIAId: Long,
        redirectAttributes: RedirectAttributes,
    ): String {
        verifierChamps(nom, identifiantAPI, urlAPI)
        val fournisseur = fournisseurOu400(fourniseurIAId)
        if (!urlAutorisee(fournisseur, urlAPI.trim())) {
            redirectAttributes.addFlashAttribute("erreur", "URL API non autorisée pour le fournisseur ${fournisseur.nom}.")
            return "redirect:/admin/modeles-ia/create"
        }
        modeleIADAO.save(
            ModeleIA(
                nom = nom.trim(),
                identifiantAPI = identifiantAPI.trim(),
                urlAPI = urlAPI.trim(),
                description = description.trim().ifEmpty { null },
                cheminLogo = cheminLogo.trim().ifEmpty { null },
                fournisseur = fournisseur,
            )
        )
        redirectAttributes.addFlashAttribute("succes", "Le modèle IA a été créé avec succès.")
        return "redirect:/admin/modeles-ia"
    }

    @GetMapping("/{id}")
    fun show(@PathVariable id: Long, model: Model): String {
        model.addAttribute("modeleIA", modeleOu404(id))
        return "admin/modeleIA/show"
    }

    @GetMapping("/{id}/edit")
    fun edit(@PathVariable id: Long, model: Model): String {
        model.addAttribute("modeleIA", modeleOu404(id))
        model.addAttribute("fourniseursIA", fourniseurIADAO.findAll())
        return "admin/modeleIA/edit"
    }

    @PutMapping("/{id}")
    fun update(
        @PathVariable id: Long,
        @RequestParam nom: String,
        @RequestParam identifiantAPI: String,
        @RequestParam urlAPI: String,
        @RequestParam description: String,
        @RequestParam cheminLogo: String,
        @RequestParam fourniseurIAId: Long,
        redirectAttributes: RedirectAttributes,
    ): String {
        verifierChamps(nom, identifiantAPI, urlAPI)
        val modeleIA = modeleOu404(id)
        val fournisseur = fournisseurOu400(fourniseurIAId)
        val retourFormulaire = "redirect:/admin/modeles-ia/$id/edit"
        if (!urlAutorisee(fournisseur, urlAPI.trim())) {
            redirectAttributes.addFlashAttribute("erreur", "URL API non autorisée pour le fournisseur ${fournisseur.nom}.")
            return retourFormulaire
        }
        // Changer ces champs modifierait le comportement des conversations existantes
        val changementSensible = fournisseur.id != modeleIA.fournisseur?.id ||
            identifiantAPI.trim() != modeleIA.identifiantAPI || urlAPI.trim() != modeleIA.urlAPI
        if (changementSensible && conversationDAO.existsByModele(modeleIA)) {
            redirectAttributes.addFlashAttribute(
                "erreur", "Ce modèle est utilisé : fournisseur, identifiant et URL ne sont pas modifiables. Créez un nouveau modèle.")
            return retourFormulaire
        }
        modeleIA.nom = nom.trim()
        modeleIA.identifiantAPI = identifiantAPI.trim()
        modeleIA.urlAPI = urlAPI.trim()
        modeleIA.description = description.trim().ifEmpty { null }
        modeleIA.cheminLogo = cheminLogo.trim().ifEmpty { null }
        modeleIA.fournisseur = fournisseur
        modeleIADAO.save(modeleIA)
        redirectAttributes.addFlashAttribute("succes", "Le modèle IA a été modifié avec succès.")
        return "redirect:/admin/modeles-ia"
    }

    @DeleteMapping("/{id}")
    fun destroy(@PathVariable id: Long, redirectAttributes: RedirectAttributes): String {
        val modeleIA = modeleOu404(id)
        if (conversationDAO.existsByModele(modeleIA)) {
            redirectAttributes.addFlashAttribute("erreur", "Ce modèle IA est utilisé dans une conversation.")
        } else {
            try {
                modeleIADAO.delete(modeleIA)
                redirectAttributes.addFlashAttribute("succes", "Le modèle IA a été supprimé avec succès.")
            } catch (e: DataIntegrityViolationException) {
                redirectAttributes.addFlashAttribute("erreur", "Ce modèle IA ne peut pas être supprimé.")
            }
        }
        return "redirect:/admin/modeles-ia"
    }

    private fun modeleOu404(id: Long): ModeleIA = modeleIADAO.findById(id)
        .orElseThrow { ResponseStatusException(HttpStatus.NOT_FOUND, "Modèle IA introuvable") }

    private fun fournisseurOu400(id: Long): FourniseurIA = fourniseurIADAO.findById(id)
        .orElseThrow { ResponseStatusException(HttpStatus.BAD_REQUEST, "Fournisseur IA introuvable") }

    private fun verifierChamps(nom: String, identifiantAPI: String, urlAPI: String) {
        if (nom.isBlank() || identifiantAPI.isBlank() || urlAPI.isBlank()) {
            throw ResponseStatusException(HttpStatus.BAD_REQUEST, "Le nom, l'identifiant et l'URL sont obligatoires")
        }
    }

    // La clé API secrète est envoyée à cette URL : seuls les endpoints officiels sont acceptés
    private fun urlAutorisee(fournisseur: FourniseurIA, url: String): Boolean =
        ENDPOINTS[fournisseur.nom.lowercase()]?.matches(url) == true

    companion object {
        private val ENDPOINTS = mapOf(
            "mistral" to Regex("""https://api\.mistral\.ai/v1/chat/completions"""),
            "openrouter" to Regex("""https://openrouter\.ai/api/v1/chat/completions"""),
            "gemini" to Regex("""https://generativelanguage\.googleapis\.com/v1beta/models/[A-Za-z0-9._-]+:generateContent"""),
        )
    }
}
