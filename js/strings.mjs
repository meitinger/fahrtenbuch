/*
 * AufBauWerk Fahrtenbuch
 * Copyright (C) 2026  Manuel Meitinger
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

export const locale = "de-DE";

export const constants = Object.freeze({
  true: "Ja",
  false: "Nein",
});

export const dialog = Object.freeze({
  cancel: "Abbrechen",
  close: "Schließen",
  error: Object.freeze({
    intro: "Es ist ein unbehandeltes Problem aufgetreten:",
    outro:
      "Sollte der Fehler wiederholt auftreten, erstellen Sie ein Ticket mit der obigen Meldung.",
  }),
  save: "Eintragen",
});

export const entra = Object.freeze({
  accounts: "Mit diesem Konto anmelden",
  authFailed: "Konnte die Anmeldung nicht durchführen.",
  initializing: "Initialisiere Cloud-Authentifizierung...",
  login: "Anmelden",
  logout: "abmelden",
  menu: "Anmeldeoptionen",
  selectAccount: "Mit anderem Konto anmelden...",
  working: "Cloud-Authentifizierung läuft...",
});

export const ride = Object.freeze({
  actions: Object.freeze({
    delete: "Löschen",
  }),
  columns: Object.freeze({
    action: "Aktion",
    created: "Erstellt am",
    deleted: "Gelöscht am",
    driverName: "Fahrer_in",
    endOdometer: "End-KM",
    endTime: "Ankunft",
    groupMetadata: "Metadaten",
    note: "Notiz",
    qrCodeScanTime: "QR-Scan",
    reason: "Zweck",
    remoteAddress: "IP-Addresse",
    route: "Fahrtziel",
    signature: "Unterschrift",
    startOdometer: "Start-KM",
    startTime: "Abfahrt",
    wasCharged: "Geladen",
  }),
  inputs: Object.freeze({
    driverName: "Name der fahrenden Person",
    endOdometer: "End-Kilometerstand",
    endTime: "Ankunftszeit",
    isBusiness: "Firmenfahrt",
    note: "Notiz/Bemerkungen (optional)",
    reason: "Zweck/Grund",
    route: "Route/Fahrtziel",
    signature: "Unterschrift",
    startOdometer: "Start-Kilometerstand",
    startTime: "Abfahrtszeit",
    wasCharged: "Geladen/Getankt (<b>nicht</b> am Standort)",
  }),
  messages: Object.freeze({
    confirmCancelNew: "Sollen alle Eingaben verworden werden?",
    confirmDelete: "Soll die Fahrt wirklich gelöscht werden?",
    creatingNew: "Neue Fahrt wird erstellt...",
    deleteFailed: "Konnte die Fahrt nicht löschen.",
    newFailed: "Konnte die Fahrt nicht eintragen.",
  }),
});

export const vehicle = Object.freeze({
  actions: Object.freeze({
    allRides: "Verwalten",
    myRides: "Mein Log",
    newRide: "Eintragen",
    qrCode: "QR-Code",
  }),
  columns: Object.freeze({
    action: "Aktion",
    department: "Standort",
    groupLastClient: "Letzter QR-Scan",
    groupLastRide: "Letzte Fahrt",
    isLastClient: "Selbstscan",
    lastClientTime: "Scanzeit",
    lastDriverName: "Fahrer_in",
    lastNote: "Notiz",
    lastOdometer: "KM-Stand",
    lastRideTime: "Uhrzeit",
    name: "Name",
    plate: "Nummertafel",
    type: "Typ",
  }),
  messages: Object.freeze({
    downloadingQrCode: "QR-Code wird erstellt...",
  }),
});
