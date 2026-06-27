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

import {
  alertFailedResponse,
  buildApiUrl,
  castElement,
  createButtonSpinner,
  createElement,
  CustomRenderElement,
  getAttributeAsInt,
  ID_TOKEN_HEADER_NAME,
} from "./common.mjs";
import { LogDialog, RideDialog } from "./dialogs.mjs";
import { MainApp } from "./main.mjs";
import * as settings from "./settings.mjs";
import * as strings from "./strings.mjs";

const ATTRIB_ROWID = "rowid";

/**
 * Base class for all toolbars.
 * @abstract
 * @template {BaseRow} TRow
 * @template {import("./tables.mjs").CustomTable<TRow>} TTable
 */
class CustomToolbar extends CustomRenderElement {
  /** @returns {string[]} */
  static get observedAttributes() {
    return [ATTRIB_ROWID];
  }

  /**
   * @readonly
   * @type {GetTagName<TTable>}
   */
  #tagName;

  /**
   * @param {GetTagName<TTable>} tagName
   */
  constructor(tagName) {
    super();
    this.#tagName = tagName;
  }

  /**
   * Gets the ID of the underlying table row.
   * @returns {number?}
   */
  get rowId() {
    return getAttributeAsInt(this, ATTRIB_ROWID);
  }

  /**
   * Sets the ID of the underlying table row.
   * @param {number?} value
   * @returns {void}
   */
  set rowId(value) {
    if (value === null) this.removeAttribute(ATTRIB_ROWID);
    else this.setAttribute(ATTRIB_ROWID, value.toString());
  }

  /**
   * Gets the underlying table.
   * @returns {TTable}
   */
  get table() {
    const table = /** @type {TTable?} */ (this.closest(this.#tagName));
    if (table === null) {
      throw new Error(`table ${this.#tagName} not found`);
    }
    return table;
  }

  /**
   * @override
   * @protected
   * @returns {void}
   */
  render() {
    this.replaceChildren();
    const rowId = this.rowId;
    if (rowId === null) return;
    const row = this.table.getRowFromId(rowId);
    if (row === null) {
      console.error(`row #${rowId} not found`);
      return;
    }
    this.append(
      createElement("div", { className: "btn-group", role: "group" }, [
        ...this.buildButtons(row),
      ]),
    );
  }

  /**
   * Builds all buttons in the toolbar.
   * @abstract
   * @protected
   * @param {TRow} _row
   * @returns {Iterable<HTMLElement>}
   */
  buildButtons(_row) {
    throw new Error("not implemented");
  }
}

/**
 * Toolbar for one partical ride.
 * @extends {CustomToolbar<Ride, import("./tables.mjs").RidesTable>}
 */
export class RideToolbar extends CustomToolbar {
  constructor() {
    super("rides-table");
  }

  /**
   * @override
   * @protected
   * @param {Ride} ride
   * @returns {Iterable<HTMLElement>}
   */
  *buildButtons(ride) {
    yield createElement("button", {
      className: "btn btn-danger btn-sm",
      disabled: !ride.canDelete,
      textContent: `🗑️ ${strings.ride.actions.delete}`,
      onclick: async () => {
        if (confirm(strings.ride.messages.confirmDelete)) {
          const token = await MainApp.instance.entra.acquireToken();
          const response = await fetch(
            buildApiUrl("ride", { id: ride.id.toString() }),
            {
              method: "DELETE",
              headers: token === null ? {} : {
                [ID_TOKEN_HEADER_NAME]: token.idToken,
              },
            },
          );
          if (response.ok) {
            this.table.refresh();
            MainApp.instance.vehiclesTable.refresh();
          } else {
            await alertFailedResponse(
              response,
              strings.ride.messages.deleteFailed,
            );
          }
        }
      },
    });
  }
}

/**
 * Toolbar for one partical vehicle.
 * @extends {CustomToolbar<Vehicle, import("./tables.mjs").VehiclesTable>}
 */
export class VehicleToolbar extends CustomToolbar {
  constructor() {
    super("vehicles-table");
  }

  /**
   * @override
   * @protected
   * @param {Vehicle} vehicle
   * @returns {Iterable<HTMLElement>}
   */
  *buildButtons(vehicle) {
    if (vehicle.canCreateRide) {
      yield createElement("button", {
        className: `text-nowrap btn btn-${
          vehicle.isLastClient ? "primary" : "outline-secondary"
        } btn-sm`,
        innerHTML: `➕<br>${strings.vehicle.actions.newRide}`,
        onclick: this.#buildEventHandler(async () => {
          const token = await MainApp.instance.entra.acquireToken();
          await new RideDialog(vehicle, token?.account).showModal();
        }),
      });
    }
    if (vehicle.hasRides) {
      yield createElement("button", {
        className: "text-nowrap btn btn-outline-secondary btn-sm",
        innerHTML: `🙋<br>${strings.vehicle.actions.myRides}`,
        onclick: this.#buildEventHandler(() =>
          new LogDialog(vehicle, /*personal:*/ true).showModal()
        ),
      });
    }
    if (vehicle.canManageRides) {
      yield createElement("button", {
        className: "text-nowrap btn btn-outline-secondary btn-sm",
        innerHTML: `🧑‍💼<br>${strings.vehicle.actions.allRides}`,
        onclick: this.#buildEventHandler(() =>
          new LogDialog(vehicle, /*personal:*/ false).showModal()
        ),
      });
    }
    const qrCodeHref = vehicle.qrCodeHref;
    if (qrCodeHref !== null) {
      const downloadButton = createElement("button", {
        className: "text-nowrap btn btn-outline-secondary btn-sm",
        innerHTML: `⬇️<br>${strings.vehicle.actions.qrCode}`,
        onclick: this.#buildEventHandler(async () => {
          const qrCode = new QRCodeStyling({
            width: settings.QRCODE_SIZE,
            height: settings.QRCODE_SIZE,
            data: qrCodeHref,
            image: "/favicon.png",
            imageOptions: {
              margin: settings.QRCODE_MARGIN,
            },
          });
          const canvas = document.body.appendChild(createElement("canvas"));
          const spinner = createButtonSpinner(
            strings.vehicle.messages.downloadingQrCode,
          );
          try {
            downloadButton.prepend(spinner);
            qrCode.append(canvas);
            await qrCode.download({
              name: vehicle.name,
              extension: settings.QRCODE_EXTENSION,
            });
          } finally {
            canvas.remove();
            spinner.remove();
          }
        }),
      });
      yield downloadButton;
    }
  }

  /**
   * Creates an event handler that will disable the button as long as the action is pending.
   * @param {() => Promise<any>} callback
   * @returns {(this: GlobalEventHandlers, ev: PointerEvent) => any}
   */
  #buildEventHandler(callback) {
    return async (e) => {
      const button = castElement("button", e.target);
      button.disabled = true;
      try {
        await callback();
      } finally {
        button.disabled = false;
      }
    };
  }
}
