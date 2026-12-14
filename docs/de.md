# Acaia

Vernetzte Acaia-Kaffeewaage: Gewicht, Timer, Batterie

## Installation

1. Öffnen Sie in Gladys **Integrationen** und den Store für externe Integrationen.
2. Suchen Sie **Acaia** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Die Waage wird per **Bluetooth** vom Rechner aus erreicht, auf dem Gladys läuft (lokal, ohne Cloud und ohne Konto). Schalten Sie die Waage ein und stellen Sie sicher, dass kein Smartphone verbunden ist: Eine Waage spricht nur mit einem Gerät gleichzeitig.

- **Bluetooth-Adresse**: optional. Leer lassen, um die erste gefundene Acaia-Waage zu nutzen.
- **Schwelle für schwache Batterie (%)**: Wert, bei dem der Auslöser _Batterie schwach_ greift (Standard 15).

## Geräte

Ein Gerät **Acaia-Waage** mit: _Gewicht (g)_, _Timer_ (Sekunden), _Batterie_ (%) und einer Taste _Tara_.

## Szenen und Dashboards

- **Auslöser**: _Waage verbunden_, _Waage getrennt_, _Batterie schwach_ (Variable `battery`, einmal pro Entladung).
- **Aktionen**: _Waage tarieren_, _Timer starten_, _Timer stoppen_, _Timer zurücksetzen_. Jede liefert `sent`, falsch bei nicht verbundener Waage.
- **Widget** _Kaffeewaage_: Gewicht, Timer und Batterie live, Bluetooth-Status sowie Tara- und Timer-Tasten.

## Einschränkungen

Das Bluetooth-Protokoll folgt der freien Bibliothek von Home Assistant und wurde nicht an allen Modellen geprüft. Der Container braucht einen Bluetooth-Stack und Zugriff auf den Adapter des Hosts; ohne sie bleibt die Integration _getrennt_ und nennt den Grund in ihren Logs.

## Hilfe

Fragen oder Probleme? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-acaia/issues).
