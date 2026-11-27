package org.ldv.lylybotproject.service

import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.web.client.RestClient
import java.net.URI

/**
 * Remplace les images demandées par l'IA par de vraies URL :
 * - ![légende](photo:mots_cles) → illustration générale : Pexels (si clé), puis image principale Wikipédia, puis Commons
 * - ![légende](wiki:mots_cles)  → sujet précis (monument, personnalité…) : image principale Wikipédia, puis Commons, puis Pexels
 * Wikipédia et Commons ne demandent pas de clé.
 * - ![légende](https://…)       → gardée seulement si l'URL répond
 * Une image introuvable est retirée de la réponse.
 */
@Service
class ImageService(
    restClientBuilder: RestClient.Builder,
    @Value("\${pexels.api.key:}") private val pexelsKey: String,
) {

    private val client = restClientBuilder.defaultHeader("User-Agent", "Lylybot/1.0 (projet etudiant BTS SIO)").build()
    private val regexImage = Regex("""!\[([^\]]*)]\(\s*<?([^)\s>]+(?:\([^)\s]*\)[^)\s>]*)*)>?\s*\)""")
    private val cache = mutableMapOf<String, Image?>()

    private data class Image(val url: String, val credit: String? = null)

    fun verifierImages(markdown: String): String =
        regexImage.replace(markdown) { m ->
            val legende = m.groupValues[1]
            val cible = m.groupValues[2]
            val image = when {
                cible.startsWith("photo:") -> cible.removePrefix("photo:").let {
                    rechercherPexels(it) ?: rechercherWikipedia(it) ?: rechercherCommons(it)
                }
                cible.startsWith("wiki:") -> cible.removePrefix("wiki:").let {
                    rechercherWikipedia(it) ?: rechercherCommons(it) ?: rechercherPexels(it)
                }
                else -> verifierUrl(cible)
            }
            when {
                image == null -> ""
                image.credit != null -> "![$legende](<${image.url}>)\n*${image.credit}*"
                else -> "![$legende](<${image.url}>)"
            }
        }

    /** Pexels : photos libres de qualité. Nécessite pexels.api.key (gratuit sur pexels.com/api). */
    private fun rechercherPexels(recherche: String): Image? {
        if (pexelsKey.isBlank()) return null
        return cache.getOrPut("pexels:$recherche") {
            try {
                val uri = URI("https", "api.pexels.com", "/v1/search",
                    "query=${recherche.replace('_', ' ')}&per_page=1&orientation=landscape", null)
                val reponse = client.get().uri(uri).header("Authorization", pexelsKey).retrieve().body(Map::class.java)
                val photo = (reponse?.get("photos") as? List<*>)?.firstOrNull() as? Map<*, *>
                val url = (photo?.get("src") as? Map<*, *>)?.get("large") as? String
                val auteur = photo?.get("photographer") as? String
                // Les conditions de Pexels demandent de créditer le photographe
                url?.let { Image(it, auteur?.let { a -> "Photo : $a sur Pexels" }) }
            } catch (e: Exception) {
                null
            }
        }
    }

    /** Image principale de l'article Wikipédia le plus pertinent : très fiable pour trouver le bon sujet. */
    private fun rechercherWikipedia(recherche: String): Image? = cache.getOrPut("wikipedia:$recherche") {
        try {
            val uri = URI("https", "en.wikipedia.org", "/w/api.php",
                "action=query&format=json&generator=search&gsrlimit=1" +
                    "&gsrsearch=${recherche.replace('_', ' ')}&prop=pageimages&piprop=thumbnail&pithumbsize=640",
                null)
            val reponse = client.get().uri(uri).retrieve().body(Map::class.java)
            val pages = (reponse?.get("query") as? Map<*, *>)?.get("pages") as? Map<*, *>
            val vignette = (pages?.values?.firstOrNull() as? Map<*, *>)?.get("thumbnail") as? Map<*, *>
            (vignette?.get("source") as? String)?.let { Image(it) }
        } catch (e: Exception) {
            null
        }
    }

    private fun rechercherCommons(recherche: String): Image? = cache.getOrPut("wiki:$recherche") {
        try {
            val uri = URI("https", "commons.wikimedia.org", "/w/api.php",
                "action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=1" +
                    "&gsrsearch=filetype:bitmap ${recherche.replace('_', ' ')}&prop=imageinfo&iiprop=url&iiurlwidth=640",
                null)
            val reponse = client.get().uri(uri).retrieve().body(Map::class.java)
            val pages = (reponse?.get("query") as? Map<*, *>)?.get("pages") as? Map<*, *>
            val info = (pages?.values?.firstOrNull() as? Map<*, *>)?.get("imageinfo") as? List<*>
            val premiere = info?.firstOrNull() as? Map<*, *>
            ((premiere?.get("thumburl") ?: premiere?.get("url")) as? String)?.let { Image(it) }
        } catch (e: Exception) {
            null
        }
    }

    private fun verifierUrl(url: String): Image? = cache.getOrPut(url) {
        if (!url.startsWith("https://")) return@getOrPut null
        try {
            val statut = client.get().uri(URI(url)).header("Range", "bytes=0-0")
                .retrieve().toBodilessEntity().statusCode
            if (statut.is2xxSuccessful) Image(url) else null
        } catch (e: Exception) {
            null
        }
    }
}
