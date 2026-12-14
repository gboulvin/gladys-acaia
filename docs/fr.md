# Acaia

Balance café Acaia connectée : poids, minuteur, batterie

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Acaia** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

La balance est jointe en **Bluetooth** depuis la machine qui exécute Gladys (accès local, sans cloud ni compte). Allumez la balance et vérifiez qu'aucun téléphone n'y est connecté : une balance ne parle qu'à un appareil à la fois.

- **Adresse Bluetooth** : facultative. Laissez vide pour utiliser la première balance Acaia trouvée.
- **Seuil de batterie faible (%)** : niveau auquel part le déclencheur _Batterie faible_ (15 par défaut).

## Appareils

Un appareil **Balance Acaia** avec : _Poids (g)_, _Minuteur_ (secondes), _Batterie_ (%) et un bouton _Tare_.

## Scènes et tableaux de bord

- **Déclencheurs** : _Balance connectée_, _Balance déconnectée_, _Batterie faible_ (variable `battery`, émis une fois par décharge).
- **Actions** : _Tarer la balance_, _Lancer le minuteur_, _Arrêter le minuteur_, _Remettre le minuteur à zéro_. Chacune renvoie `sent`, faux si la balance n'est pas connectée.
- **Widget** _Balance café_ : poids, minuteur et batterie en direct, état du Bluetooth, boutons tare et minuteur.

## Limites

Le protocole Bluetooth suit la bibliothèque libre utilisée par Home Assistant et n'a pas été vérifié sur tous les modèles. Le conteneur a besoin d'une pile Bluetooth et de l'accès à l'adaptateur de l'hôte ; sans eux l'intégration reste _déconnectée_ et en donne la raison dans ses logs.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-acaia/issues).
