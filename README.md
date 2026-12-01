# Lylybot

> Toutes les IA. Une seule conversation.

Lylybot est une application web de chat qui permet de discuter avec plusieurs modèles d'IA (Mistral, Gemini, OpenRouter) depuis une seule interface.

## Fonctionnalités

- Connexion par e-mail et mot de passe, avec option « Se souvenir de moi »
- Choix du fournisseur d'IA au début d'une conversation
- Historique des conversations propre à chaque utilisateur, avec suppression
- Réponses mises en forme en Markdown, illustrées par des images (Pexels, Wikipédia, Wikimedia Commons)
- Espace d'administration : liste des utilisateurs et gestion (CRUD) des modèles d'IA

## Technologies

- Kotlin 2.3 et Java 25
- Spring Boot 4.1 (Web MVC, Data JPA, Security)
- Thymeleaf, Bootstrap et Three.js
- MariaDB
- Gradle

## Interfaces

### Accueil

![Page d'accueil](docs/captures/accueil.png)

### Connexion

![Page de connexion](docs/captures/connexion.png)

### Chat

Nouvelle conversation :

![Nouvelle conversation](docs/captures/chat-nouveau.png)

Conversation en cours (données de démonstration) :

![Conversation](docs/captures/chat-conversation.png)

### Administration

![Tableau de bord](docs/captures/admin.png)

### Gestion des modèles d'IA

Liste des modèles :

![Liste des modèles](docs/captures/admin-modeles.png)

Ajout d'un modèle :

![Ajout d'un modèle](docs/captures/admin-modele-creation.png)

Consultation d'un modèle :

![Détail d'un modèle](docs/captures/admin-modele-detail.png)

Modification d'un modèle :

![Modification d'un modèle](docs/captures/admin-modele-edition.png)

## Installation

### Prérequis

- JDK 25
- Un serveur MariaDB
- Une clé API pour les fournisseurs utilisés : [Mistral](https://console.mistral.ai/), [Gemini](https://aistudio.google.com/), [OpenRouter](https://openrouter.ai/)

### Configuration

```bash
git clone https://github.com/l3nnyz/lylybot.git
cd lylybot
cp src/main/resources/application-copy.properties src/main/resources/application.properties
```

Renseignez ensuite `application.properties` :

| Propriété | Rôle |
|---|---|
| `spring.datasource.url`, `username`, `password` | Accès à MariaDB (la base `dbChatBot` est créée si besoin) |
| `spring.jpa.hibernate.ddl-auto` | `update` pour conserver les données ; `create-drop` les efface à l'arrêt |
| `mistral.api.key`, `gemini.api.key`, `openrouter.api.key` | Clés des fournisseurs d'IA |
| `pexels.api.key` | Facultatif ; vide, les images viennent de Wikipédia et Wikimedia Commons |
| `ia.proxy` | Facultatif ; proxy HTTP pour joindre les API |

`application.properties` est ignoré par Git : ne versionnez jamais vos clés.

### Lancement

```bash
./gradlew bootRun
```

L'application est disponible sur <http://localhost:8080>.

## Comptes de démonstration

Des comptes de test (un administrateur et des utilisateurs) sont créés au démarrage. Ils sont définis dans [`DataInitializer.kt`](src/main/kotlin/org/ldv/lylybotproject/config/DataInitializer.kt), qui réinitialise leurs mots de passe à chaque lancement. À modifier ou retirer avant toute mise en ligne.

## Structure du projet

```
src/main/kotlin/org/ldv/lylybotproject/
├── config/       données initiales, client HTTP
├── controller/   pages, chat et administration
├── dto/          échanges avec les API d'IA
├── model/        entités et DAO
├── security/     authentification et autorisations
└── service/      fournisseurs d'IA et recherche d'images
src/main/resources/
├── templates/    vues Thymeleaf
└── static/       CSS, JavaScript, images
```
