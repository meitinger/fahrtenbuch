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
  buildApiUrl,
  createElement,
  CustomRenderElement,
  getAttributeAsInt,
  ID_TOKEN_HEADER_NAME,
} from "./common.js";
import { MainApp } from "./main.js";
import * as settings from "./settings.js";
import * as strings from "./strings.js";

const ATTRIB_PERSONAL = "personal";
const ATTRIB_TEXT = "text";
const ATTRIB_VEHICLEID = "vehicleid";

/** @type {Partial<TableColumn>} */
const booleanColumn = Object.freeze({
  formatter: (/** @type {boolean?} */ value) => {
    switch (value) {
      case true:
        return strings.constants.true;
      case false:
        return strings.constants.false;
      case null:
        return null;
    }
  },
  filterControl: "select",
  filterData: `json:${
    JSON.stringify({
      "1": strings.constants.true,
      "0": strings.constants.false,
    })
  }`,
  sortable: true,
});

/** @type {Partial<TableColumn>} */
const dateTimeColumn = Object.freeze({
  formatter: (/** @type {number?} */ value) =>
    value === null
      ? null
      : new Date(value * 1000).toLocaleString(strings.locale),
  filterControl: "datepicker",
  sortable: true,
});

/** @type {Partial<TableColumn>} */
const distanceColumn = Object.freeze({
  formatter: (/** @type {number?} */ value) =>
    value === null ? null : `${value} km`,
  escape: true,
  filterControl: "input",
  sortable: true,
  align: "right",
});

/** @type {Partial<TableColumn>} */
const noteColumn = Object.freeze({
  forceHide: true,
  formatter: (/** @type {string?} */ value) =>
    value === null ? null : createElement("note-button", { text: value }),
  filterControl: "input",
  align: "center",
});

/** @type {Partial<TableColumn>} */
const stringColumn = Object.freeze({
  filterControl: "input",
  sortable: true,
});

/** @type {Partial<TableColumn>} */
const typeColumn = Object.freeze({
  formatter: (/** @type {string?} */ value) =>
    value === null
      ? null
      : (/** @type {Readonly<Record<string,string>>} */ (settings
        .VEHICLE_TYPES)[
          value
        ] ?? value),
  filterControl: "select",
  filterData: `json:${JSON.stringify(settings.VEHICLE_TYPES)}`,
  halign: "center",
  cellStyle: () => ({ classes: "fs-2" }),
});

/**
 * Helper element to show a long note in a table column.
 */
export class NoteButton extends CustomRenderElement {
  /**
   * Get the note to display.
   * @returns {string?}
   */
  get text() {
    return this.getAttribute(ATTRIB_TEXT);
  }

  /**
   * Sets the note to display.
   * @param {string?} value
   * @returns {void}
   */
  set text(value) {
    if (value === null) this.removeAttribute(ATTRIB_TEXT);
    else this.setAttribute(ATTRIB_TEXT, value);
  }

  /**
   * @override
   * @protected
   * @returns {void}
   */
  render() {
    this.replaceChildren();
    if (this.text === null) return;
    bootstrap.Tooltip.getOrCreateInstance(
      this.appendChild(createElement("button", {
        type: "button",
        className: "btn btn-info",
        textContent: "🗒️",
      })),
      { title: this.text, placement: "left" },
    );
  }
}

/**
 * Base class for all table elements.
 * @template {BaseRow} T
 * @abstract
 */
export class CustomTable extends HTMLElement {
  /**
   * @readonly
   * @type {ResizeObserver}
   */
  #observer;

  /**
   * @readonly
   * @type {() => void}
   */
  #refresh;

  /**
   * @readonly
   * @protected
   * @type {HTMLTableElement}
   */
  table;

  constructor() {
    super();
    this.table = createElement("table");
    let lastHeight = 0;
    this.#observer = new ResizeObserver((entries) => {
      const height = entries.at(-1)?.contentRect.height ?? 0;
      if (height <= 0 || height === lastHeight) return;
      lastHeight = height;
      requestAnimationFrame(() => {
        if (this.isConnected) {
          $(this.table).bootstrapTable("resetView", { height });
        }
      });
    });
    this.#refresh = () => $(this.table).bootstrapTable("refresh");
  }

  /**
   * Merges common with subclass options.
   * @returns {TableOptions}
   */
  #buildAllOptions() {
    return {
      // @ts-expect-error: locale can also be a string
      locale: strings.locale,
      filterControl: true,
      uniqueId: "id",
      sortReset: true,
      showRefresh: true,
      showColumns: true,
      showSearchClearButton: true,
      showExport: true,
      exportTypes: ["json", "xml", "csv", "xlsx"],
      classes: "table table-sm table-bordered table-hover",
      ajax: (param) => {
        const notImplemented = () => {
          throw new Error("not implemented");
        };
        MainApp.instance.entra.acquireToken()
          .then(
            (token) => {
              $.ajax(
                token === null ? param : {
                  ...param,
                  headers: { [ID_TOKEN_HEADER_NAME]: token.idToken },
                },
              );
            },
          )
          .catch((reason) =>
            param.error({
              abort: notImplemented,
              always: notImplemented,
              catch: notImplemented,
              done: notImplemented,
              fail: notImplemented,
              getAllResponseHeaders: notImplemented,
              getResponseHeader: notImplemented,
              overrideMimeType: notImplemented,
              pipe: notImplemented,
              promise: notImplemented,
              progress: notImplemented,
              readyState: 0,
              responseText: String(reason),
              setRequestHeader: notImplemented,
              state: () => "rejected",
              status: 0,
              statusCode: notImplemented,
              statusText: String(reason),
              then: notImplemented,
            })
          );
      },
      ...this.buildOptions(),
    };
  }

  /**
   * Returns the table options.
   * @abstract
   * @protected
   * @returns {TableOptions}
   */
  buildOptions() {
    throw new Error("not implemented");
  }

  /**
   * Called whenever the value of an attribute changes.
   * @param {string} name
   * @returns {void}
   */
  attributeChangedCallback(name) {
    // @ts-expect-error: static property is not inferred
    const attributes = this.constructor.observedAttributes;
    console.assert(Array.isArray(attributes));
    if (attributes.includes(name) && this.isConnected) {
      $(this.table).bootstrapTable("refreshOptions", this.#buildAllOptions());
    }
  }

  /**
   * Called when the table is inserted into the DOM tree.
   * @returns {void}
   */
  connectedCallback() {
    this.append(this.table);
    $(this.table).bootstrapTable(this.#buildAllOptions());
    this.#observer.observe(this);
    MainApp.instance.entra.addEventListener(
      "entra-active-account-changed",
      this.#refresh,
    );
  }

  /**
   * Called when the table is removed from the DOM tree.
   * @returns {void}
   */
  disconnectedCallback() {
    MainApp.instance.entra.removeEventListener(
      "entra-active-account-changed",
      this.#refresh,
    );
    this.#observer.unobserve(this);
    $(this.table).bootstrapTable("destroy");
    this.table.remove();
  }

  /**
   * Returns the row with the given id.
   * @param {number} id
   * @returns {T?}
   */
  getRowFromId(id) {
    return Number.isNaN(id)
      ? null
      : /** @type {T?}*/ ($(this.table).bootstrapTable(
        "getRowByUniqueId",
        id,
      ) ?? null);
  }

  /**
   * Refreshes the table data.
   * @returns {void}
   */
  refresh() {
    this.#refresh();
  }
}

/**
 * Table listing either all or the current user's rides.
 * @extends {CustomTable<Ride>}
 */
export class RidesTable extends CustomTable {
  /** @returns {string[]} */
  static get observedAttributes() {
    return [ATTRIB_PERSONAL, ATTRIB_VEHICLEID];
  }

  /**
   * Indicates whether only the rides for the current user should be displayed.
   * @returns {boolean}
   */
  get personal() {
    return this.hasAttribute(ATTRIB_PERSONAL);
  }

  /**
   * Specifies whether only the rides for the current user should be displayed.
   * @param {boolean} value
   * @returns {void}
   */
  set personal(value) {
    if (value) this.setAttribute(ATTRIB_PERSONAL, "");
    else this.removeAttribute(ATTRIB_PERSONAL);
  }

  /**
   * Gets the id of `Vehicle` whose rides should be displayed.
   * @returns {number?}
   */
  get vehicleId() {
    return getAttributeAsInt(this, ATTRIB_VEHICLEID);
  }

  /**
   * Sets the id of `Vehicle` whose rides should be displayed.
   * @param {number?} value
   * @returns {void}
   */
  set vehicleId(value) {
    if (value === null) this.removeAttribute(ATTRIB_VEHICLEID);
    else this.setAttribute(ATTRIB_VEHICLEID, value.toString());
  }

  /**
   * @override
   * @protected
   * @returns {TableOptions}
   */
  buildOptions() {
    return this.vehicleId === null ? {} : {
      url: buildApiUrl(this.personal ? "myrides" : "allrides", {
        vehicleId: this.vehicleId?.toString(),
      }),
      showExtendedPagination: true,
      showPaginationSwitch: true,
      pagination: true,
      pageList: settings.TABLE_PAGE_LIST.slice(),
      pageSize: settings.TABLE_PAGE_SIZE,
      sidePagination: "server",
      rowStyle: (/** @type {Ride} */ row) => ({
        classes: `${row.deleted === null ? "" : "ride-deleted"} ${
          this.personal || !row.createdByClient ? "" : "table-active"
        }`,
      }),
      columns: [[
        {
          ...stringColumn,
          title: strings.ride.columns.driverName,
          field: "driverName",
          rowspan: 2,
        },
        {
          ...dateTimeColumn,
          title: strings.ride.columns.startTime,
          field: "startTime",
          rowspan: 2,
        },
        {
          ...dateTimeColumn,
          title: strings.ride.columns.endTime,
          field: "endTime",
          rowspan: 2,
        },
        {
          ...distanceColumn,
          title: strings.ride.columns.startOdometer,
          field: "startOdometer",
          rowspan: 2,
        },
        {
          ...distanceColumn,
          title: strings.ride.columns.endOdometer,
          field: "endOdometer",
          rowspan: 2,
        },
        {
          ...booleanColumn,
          title: strings.ride.columns.wasCharged,
          field: "wasCharged",
          rowspan: 2,
        },
        {
          ...stringColumn,
          title: strings.ride.columns.route,
          field: "route",
          rowspan: 2,
        },
        {
          ...stringColumn,
          title: strings.ride.columns.reason,
          field: "reason",
          rowspan: 2,
        },
        {
          ...noteColumn,
          title: strings.ride.columns.note,
          field: "note",
          rowspan: 2,
        },
        {
          formatter: (/** @type {string?} */ value, /** @type {Ride} */ row) =>
            row.signature === null
              ? (value === null ? null : document.createTextNode(value))
              : createElement("img-signature", {
                width: 150,
                height: 50,
                value: row.signature,
                message: "?",
              }),
          title: strings.ride.columns.signature,
          field: "clientEntraName",
          filterControl: "input",
          rowspan: 2,
        },
        {
          title: strings.ride.columns.groupMetadata,
          colspan: 4,
          align: "center",
        },
        {
          title: strings.ride.columns.action,
          forceHide: true,
          formatter: (
            /** @type {unknown} */ _,
            /** @type {Ride} */ row,
          ) => createElement("ride-toolbar", { rowId: row.id }),
          rowspan: 2,
        },
      ], [
        {
          ...stringColumn,
          title: strings.ride.columns.remoteAddress,
          field: "remoteAddress",
          visible: false,
        },
        {
          ...dateTimeColumn,
          title: strings.ride.columns.qrCodeScanTime,
          field: "qrCodeScanTime",
          visible: false,
        },
        {
          ...dateTimeColumn,
          title: strings.ride.columns.created,
          field: "created",
          visible: false,
        },
        {
          ...dateTimeColumn,
          title: strings.ride.columns.deleted,
          field: "deleted",
          visible: false,
        },
      ]],
    };
  }
}

/**
 * Table showing all accessible vehicles.
 * @extends {CustomTable<Vehicle>}
 */
export class VehiclesTable extends CustomTable {
  /**
   * @override
   * @protected
   * @returns {TableOptions}
   */
  buildOptions() {
    return {
      url: buildApiUrl("vehicles"),
      sortName: "isLastClient",
      sortOrder: "desc",
      columns: [[
        {
          ...typeColumn,
          title: strings.vehicle.columns.type,
          field: "type",
          rowspan: 2,
        },
        {
          ...stringColumn,
          title: strings.vehicle.columns.name,
          field: "name",
          rowspan: 2,
        },
        {
          ...stringColumn,
          title: strings.vehicle.columns.plate,
          field: "plate",
          rowspan: 2,
        },
        {
          ...stringColumn,
          title: strings.vehicle.columns.department,
          field: "department",
          filterControl: "select",
          rowspan: 2,
        },
        {
          title: strings.vehicle.columns.groupLastClient,
          colspan: 2,
          align: "center",
        },

        {
          title: strings.vehicle.columns.groupLastRide,
          colspan: 4,
          align: "center",
        },
        {
          title: strings.vehicle.columns.action,
          forceHide: true,
          formatter: (
            /** @type {unknown} */ _,
            /** @type {Vehicle} */ row,
          ) => createElement("vehicle-toolbar", { rowId: row.id }),
          rowspan: 2,
        },
      ], [
        {
          ...dateTimeColumn,
          title: strings.vehicle.columns.lastClientTime,
          field: "lastClientTime",
          visible: false,
        },
        {
          ...booleanColumn,
          title: strings.vehicle.columns.isLastClient,
          field: "isLastClient",
          visible: false,
        },
        {
          ...dateTimeColumn,
          title: strings.vehicle.columns.lastRideTime,
          filterControl: "input",
          field: "lastRideTime",
        },
        {
          ...stringColumn,
          title: strings.vehicle.columns.lastDriverName,
          field: "lastDriverName",
        },
        {
          ...distanceColumn,
          title: strings.vehicle.columns.lastOdometer,
          field: "lastOdometer",
        },
        {
          ...noteColumn,
          title: strings.vehicle.columns.lastNote,
          field: "lastNote",
        },
      ]],
    };
  }
}
