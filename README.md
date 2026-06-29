# AufBauWerk Fahrtenbuch

Einfache Web-App zur digitalen Erfassung von Fahrten als Ersatz für ein analoges Fahrtenbuch.

## ✨ Features

- 🔐 Anmeldung über Microsoft Entra ID
- 📱 Fahrterfassung per QR-Code (ohne Login, zeitlich begrenzt)
- ✍️ Digitale Unterschrift
- 🚗 Fahrzeugbasierte Berechtigungen
- 🏢 Unterstützung von Einrichtungen / Abteilungen
- 🗑️ Konfigurierbare Lösch- und Nachtragszeiträume

## 🚀 Setup

1. MySQL Datenbank einrichten mittels `./db.sql`.
2. Fahrzeuge in der Datenbanktabelle `vehicle` anlegen:
   - `uuid` Eindeutige UUID, verwendet für den QR-Code und sollte V4 also randomisiert sein.
   - `name` Anzeigename des Fahrzeugs, muss eindeutig sein.
   - `plate` Nummerntafel oder andere Identifikation des Fahrzeugs.
   - `type` Fahrzeugtyp, ein `enum` Feld, kann angepasst werden.
   - `department` Einrichtung oder sonstige Zuordnung des Fahrzeugs, berechtigungsrelevant.
   - `clientAccessPeriod` Gültigkeitsdauer des QR-Code-Scan, nach Ablauf können nur authentifizierte User Fahrten erstellen.
   - `hardDeletionPeriod` Dauer der vollständigen Löschmöglichkeit von Fahrten, sollte kurz sein und nur für unmittelbare Korrekturen verwendet werden.
   - `softDeletionPeriod` Dauer wie lange eine Fahrt als gelöscht _markiert_ werden kann. In manchen Ländern darf dies maximal eine Woche betragen.
   - `maxBacklogPeriod` Zeitspanne wie lange eine Fahrt in der Vergangenheit nachgetragen werden kann, In manchen Ländern darf dies maximal eine Woche betragen.
3. Entra Anwendung für SPA erstellen:
   - Redirect-URL muss auf die URL verweisen unter welcher `./auth.html` bereitgestellt wird.
   - Als Rollen müssen `Sign` (erlaubt dem User das Unterzeichnen mit seiner Entra-ID) und `Manage` (Fahrtenverwaltung) angelegt werden. Wenn die Berechtigung nur für eine Einrichtung erteilt werden soll, können die Rollen `Sign.<department>` und `Manage.<department>` verwendet werden, wobei `<department>` dem Wert der `department`-Spalte in der `vehicle`-Tabelle entspricht.
   - User hinzufügen und Rollen zuweisen.
4. Files auf einem Webserver mit aktueller PHP-Version hosten und die Einstellungen anpassen:
   - `./js/settings.mjs` nach [Beispiel](#Clientkonfiguration) anlegen und zumindest folgende Felder anpassen: `DEFAULT_REASONS`, `DEFAULT_ROUTES`, `ENTRA_CLIENT_ID`, `ENTRA_TENANT_ID`
   - `./classes/AufBauWerk/Fahrtenbuch/Settings.php` nach [Beispiel](#Serverkonfiguration) anlegen und zumindest folgende Felder anpassen: `BASE_URL`, `DATABASE_*`, `ENTRA_CLIENT_ID`, `ENTRA_TENANT_ID`

## 🛠️ Entwicklung

Änderungen am Quellcode können direkt vorgenommen werden, es ist kein Build-Step erforderlich.
[Deno](https://deno.com/) und [phpstan](https://phpstan.org/) sollten für Type-Checking installiert sein.

## 📜 Clientkonfiguration

Das folgende Code-Snippet kann als Basis für die eigene `./js/settings.mjs` verwendet werden:

```javascript
export const AUTOCOMPLETE_ITEMS = 5;
export const DEFAULT_REASONS = Object.freeze([
  "Einkauf",
  "Lieferung",
]);
export const DEFAULT_ROUTES = Object.freeze([
  "Firmenzentrale",
  "Büro Wien",
]);
export const ENTRA_CLIENT_ID = "12345678-90ab-cdef-1234-567890abcdef";
export const ENTRA_EXP_REFRESH = 60;
export const ENTRA_TENANT_ID = "12345678-90ab-cdef-1234-567890abcdef";
export const ENTRA_REDIRECT_URL = "/auth.html";
export const HOME_STATE = "Tirol";
export const HOME_COUNTRY = "AT";
export const PRIVATE_REASON = "Private Fahrt";
export const QRCODE_EXTENSION = "png";
export const QRCODE_MARGIN = 16;
export const QRCODE_SIZE = 300;
export const SIGNATURE_MIN_LENGTH = 30;
export const SIGNATURE_MAX_LENGTH = 1000;
export const TITLE = "Firmenfahrtenbuch";
export const TABLE_PAGE_LIST = Object.freeze([25, 50, 100, 250, 500, 1000]);
export const TABLE_PAGE_SIZE = 50;
export const VEHICLE_TYPES = Object.freeze({
  "car": "🚗",
  "bicycle": "🚲",
  "airplane": "✈️",
});
```

## 🗄️ Serverkonfiguration

Das folgende Code-Snippet kann als Basis für die eigene `./classes/AufBauWerk/Fahrtenbuch/Settings.php` verwendet werden:

```php
namespace AufBauWerk\Fahrtenbuch;

class Settings
{
    public const string BASE_URL = 'https://logbook.example.com';
    public const int CLIENT_UUID_COOKIE_LIFETIME = 99 * 356 * 24 * 60 * 60;
    public const string CLIENT_UUID_COOKIE_NAME = 'clientUuid';
    public const string DATABASE_DBNAME = 'fahrtenbuch';
    public const string DATABASE_HOSTNAME = 'localhost';
    public const string DATABASE_PASSWORD = 'swordfish';
    public const string DATABASE_USERNAME = 'phpuser';
    public const string ENTRA_CLIENT_ID = '12345678-90ab-cdef-1234-567890abcdef';
    public const int ENTRA_KEYSET_CACHE_LIFETIME = 60 * 60;
    public const string ENTRA_KEYSET_CACHE_FILE = '/var/cache/keyset.json';
    public const string ENTRA_TENANT_ID = '12345678-90ab-cdef-1234-567890abcdef';
    public const string ERROR_LOG_FILE = '/var/log/exceptions.log';
    public const int SIGNATURE_MIN_LENGTH = 30;
    public const int SIGNATURE_MAX_LENGTH = 1000;
}
```
