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

import { createElement } from "./common.mjs";
import { EntraButton } from "./entra.mjs";
import * as settings from "./settings.mjs";
import { FormSignature, ImageSignature } from "./signature.mjs";
import * as strings from "./strings.mjs";
import { NoteButton, RidesTable, VehiclesTable } from "./tables.mjs";
import { RideToolbar, VehicleToolbar } from "./toolbars.mjs";

/**
 * Shows an error message.
 * @param {unknown} reason
 * @returns {void}
 */
function handleError(reason) {
  console.error(reason);
  alert(
    `${strings.dialog.error.intro}\n\n${
      reason instanceof Error
        ? (reason.stack ?? (reason.name + ": " + reason.message))
        : typeof reason === "string"
        ? reason
        : reason instanceof String
        ? reason.valueOf()
        : reason === null
        ? "null"
        : reason === undefined
        ? "undefined"
        : typeof reason === "object"
        ? reason.constructor?.name ?? "object"
        : typeof reason
    }\n\n${strings.dialog.error.outro}`,
  );
}

/**
 * Main application entry-point.
 */
export class MainApp extends HTMLElement {
  /** @returns {MainApp} */
  static get instance() {
    const app = document.body.querySelector("main-app");
    if (app === null) {
      throw new Error("Main app not yet initialized.");
    }
    return app;
  }

  /**
   * @readonly
   * @type {EntraButton}
   */
  #entra;

  /**
   * @readonly
   * @type {VehiclesTable}
   */
  #vehiclesTable;

  /**
   * Gets the Entra interface.
   * @returns {EntraButton}
   */
  get entra() {
    return this.#entra;
  }

  /**
   * Gets the main vehicles table.
   * @return {VehiclesTable}
   */
  get vehiclesTable() {
    return this.#vehiclesTable;
  }

  constructor() {
    super();
    this.#entra = createElement("entra-button");
    this.#vehiclesTable = createElement("vehicles-table", {
      className: "flex-grow-1 allow-shrink m-3",
    });
  }

  /**
   * Called when the main app is inserted into the DOM tree.
   * @returns {void}
   */
  connectedCallback() {
    this.replaceChildren();
    this.append(
      createElement("div", { className: "vw-100 vh-100 d-flex flex-column" }, [
        createElement("nav", {
          className: "navbar bg-primary",
          dataset: { bsTheme: "dark" },
        }, [
          createElement("div", { className: "container-fluid" }, [
            createElement("a", {
              className: "navbar-brand",
              textContent: settings.TITLE,
            }),
            createElement("div", { className: "d-flex" }, [this.#entra]),
          ]),
        ]),
        this.#vehiclesTable,
      ]),
    );
  }
}

// register error handlers
self.addEventListener("error", (e) => {
  e.preventDefault();
  handleError(e.error ?? e.message);
});
self.addEventListener("unhandledrejection", (e) => {
  e.preventDefault();
  handleError(e.reason);
});

// indicate end of loading
document.title = settings.TITLE;

// register all custom elements
customElements.define("entra-button", EntraButton);
customElements.define("form-signature", FormSignature);
customElements.define("img-signature", ImageSignature);
customElements.define("main-app", MainApp);
customElements.define("note-button", NoteButton);
customElements.define("ride-toolbar", RideToolbar);
customElements.define("rides-table", RidesTable);
customElements.define("vehicle-toolbar", VehicleToolbar);
customElements.define("vehicles-table", VehiclesTable);
