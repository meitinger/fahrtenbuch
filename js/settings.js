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

export const AUTOCOMPLETE_ITEMS = 5;
export const DEFAULT_REASONS = Object.freeze([
  "Arbeitserprobung",
  "Einkauf",
  "Exkursion/Ausflug",
  "Fortbildung",
  "Jugendcoaching",
  "Lieferung",
  "Post",
  "Reifenwechsel",
  "Reinigung",
  "Reparatur/Wartung",
  "Service",
  "Termin",
  "Traineetransport",
]);
export const DEFAULT_ROUTES = Object.freeze([
  "Job Training Bad Häring",
  "Job Training Imst",
  "Job Training Innsbruck",
  "Job Training Nikolsdorf",
  "Job Training Volders",
  "Jugendcoaching Lienz",
  "Jugendcoaching Wörgl",
  "LernWerk",
]);
export const ENTRA_CLIENT_ID = "460304d0-8cdd-4880-bd03-9fb40881a4e6";
export const ENTRA_EXP_REFRESH = 60;
export const ENTRA_TENANT_ID = "c3317bff-905f-482f-a44b-ddcceed99cf1";
export const ENTRA_REDIRECT_URL = "/auth.html";
export const HOME_STATE = "Tirol";
export const HOME_COUNTRY = "AT";
export const PRIVATE_REASON = "Private Fahrt";
export const QRCODE_EXTENSION = "png";
export const QRCODE_MARGIN = 16;
export const QRCODE_SIZE = 300;
export const SIGNATURE_MIN_LENGTH = 30;
export const SIGNATURE_MAX_LENGTH = 1000;
export const TITLE = "AufBauWerk Fahrtenbuch";
export const TABLE_PAGE_LIST = Object.freeze([25, 50, 100, 250, 500, 1000]);
export const TABLE_PAGE_SIZE = 50;
export const VEHICLE_TYPES = Object.freeze({
  "car": "🚗",
  "bicycle": "🚲",
  "airplane": "✈️",
});
