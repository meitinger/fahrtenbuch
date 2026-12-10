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
  ID_TOKEN_HEADER_NAME,
} from "./common.js";
import { MainApp } from "./main.js";
import * as settings from "./settings.js";
import * as strings from "./strings.js";

/** @type {Promise<string[]>} */
const locationPromise = fetch("/json/location.json")
  .then((r) => r.json())
  .then((/** @type {LocationData} */ countries) =>
    Object.entries(countries)
      .flatMap(([country, states]) =>
        Object.entries(states)
          .flatMap(([state, places]) =>
            places.map((place) => {
              const parts = [place];
              if (state !== settings.HOME_STATE) parts.push(state);
              if (country !== settings.HOME_COUNTRY) parts.push(country);
              return parts;
            })
          )
      )
      .sort((a, b) =>
        a.length === b.length
          ? a[0].localeCompare(b[0], strings.locale, {
            sensitivity: "base",
          })
          : a.length - b.length
      )
      .map((parts) => parts.join(", "))
  )
  .catch((reason) => {
    console.error(reason);
    return [];
  });

/**
 * Creates the given Bootstrap control.
 * @template {(keyof HTMLElementTagNameMap) & ("input" | "textarea" | "form-signature")} K
 * @param {K} tagName
 * @param {Readonly<{containerClass?: string, icons: string, accessKey: string, label: string, labelClass?: string, autocomplete?: ReadonlyArray<string>, params: HtmlPartial<HTMLElementTagNameMap[K]>}>} options
 * @returns {HTMLElement}
 */
function createControl(tagName, options) {
  const id = crypto.randomUUID();
  const input = createElement(tagName, {
    id,
    placeholder: options.label,
    autocomplete: "off",
    ...options.params,
  });
  const container = createElement("div", {
    className: options.containerClass ?? "form-floating mb-3",
  }, [
    input,
    createLabel({
      accessKey: options.accessKey,
      htmlFor: id,
      textContent: `${options.icons}${options.label}`,
      className: options.labelClass ?? "",
    }),
  ]);
  if (options.autocomplete !== undefined) {
    const autocomplete = options.autocomplete;
    const list = container.appendChild(createElement("div", {
      className: "list-group",
      hidden: true,
      tabIndex: -1,
    }));
    const fillNextMatching = (/** @type {number} */ offset) => {
      for (let found = 0; offset < autocomplete.length; offset++) {
        const value = autocomplete[offset];
        if (
          !input.value ||
          value.toLowerCase().includes(input.value.toLowerCase())
        ) {
          list.append(createElement("a", {
            href: "#",
            className: "list-group-item list-group-item-action",
            textContent: value,
            tabIndex: -1,
            onmousedown: (event) => {
              event.preventDefault();
              input.value = value;
              input.blur();
            },
          }));
          found++;
          if (settings.AUTOCOMPLETE_ITEMS <= found) {
            const nextOffset = offset + 1;
            const loadMode = list.appendChild(createElement("a", {
              href: "#",
              className: "list-group-item list-group-item-action",
              textContent: "...",
              onmousedown: (event) => {
                event.preventDefault();
                loadMode.remove();
                fillNextMatching(nextOffset);
              },
            }));
            return;
          }
        }
      }
    };
    fillNextMatching(0);
    input.addEventListener("input", () => {
      list.replaceChildren();
      fillNextMatching(0);
    });
    input.addEventListener("focus", () => list.hidden = false);
    input.addEventListener("blur", () => list.hidden = true);
  }
  return container;
}

/**
 * Creates the given Bootstrap input.
 * @param {Readonly<{icons: string, accessKey: string, label: string, autocomplete?: ReadonlyArray<string>, params: HtmlPartial<HTMLInputElement> & Pick<HTMLInputElement, "type">}>} options
 * @returns {HTMLElement}
 */
function createInputControl(options) {
  const { params, ...otherOptions } = options;
  if (params.type !== "checkbox") {
    return createControl("input", {
      ...otherOptions,
      params: {
        className: "form-control",
        ...params,
      },
    });
  } else {
    return createElement("div", { className: "mb-3" }, [
      createControl("input", {
        containerClass: "form-check form-switch",
        labelClass: "form-check-label",
        ...otherOptions,
        params: {
          className: "form-check-input",
          attributes: {
            switch: "",
          },
          autocomplete: "off",
          ...params,
        },
      }),
    ]);
  }
}

/**
 * Creates a `HTMLLabelElement` from the given options.
 * @param {HtmlPartial<HTMLLabelElement>} options
 * @returns {HTMLLabelElement}
 */
function createLabel(options) {
  const { textContent, ...otherOptions } = options;
  if (textContent !== undefined) {
    const accessKey = options.accessKey;
    const innerHTML = (accessKey === undefined
      ? textContent
      : textContent.replace(new RegExp(`(${accessKey})`, "i"), "<u>$1</u>"))
      .replaceAll(/[*]([^*]+)[*]/g, "<b>$1</b>")
      .replaceAll(/[_]([^_]+)[_]/g, "<i>$1</i>");
    if (innerHTML !== textContent) {
      options = {
        ...otherOptions,
        innerHTML,
      };
    }
  }
  return createElement("label", options);
}

/**
 * Returns the given date in the format used by the datetime-local input control.
 * @param {number} value
 * @returns {string}
 */
function toDateTimeLocalString(value) {
  const date = new Date(value);
  return new Date(date.valueOf() - date.getTimezoneOffset() * 60 * 1000)
    .toISOString().substring(0, 16);
}

/**
 * Formats the `Vehicle` into a `string`.
 * @param {Vehicle} vehicle
 * @returns {string}
 */
function vehicleToString(vehicle) {
  return `${
    /** @type {Readonly<Record<string,string>>} */ (settings.VEHICLE_TYPES)[
      vehicle.type
    ] ?? vehicle.type
  } ${vehicle.name} (${vehicle.plate})`;
}

/**
 * Base class for all modal dialogs.
 * @abstract
 */
class Dialog {
  /**
   * @readonly
   * @type {boolean}
   */
  #canClose;

  /**
   * @readonly
   * @type {HTMLDivElement}
   */
  #modal;

  /**
   * @readonly
   * @protected
   * @type {HTMLDivElement}
   */
  header;

  /**
   * @readonly
   * @protected
   * @type {HTMLDivElement}
   */
  body;

  /**
   * @readonly
   * @protected
   * @type {HTMLDivElement}
   */
  footer;

  /**
   * @param {string} title
   * @param {Readonly<{fullScreen?: boolean, canClose?: boolean}>} options
   */
  constructor(title, options) {
    this.header = createElement("div", { className: "modal-header" }, [
      createElement("h5", {
        className: "modal-title",
        textContent: title,
      }),
    ]);
    this.body = createElement("div", { className: "modal-body" });
    this.footer = createElement("div", { className: "modal-footer" });
    this.#canClose = options.canClose ?? false;
    if (this.#canClose) {
      this.header.append(
        createElement("button", {
          type: "button",
          className: "btn-close",
          ariaLabel: strings.dialog.close,
          onclick: () => this.close(),
        }),
      );
      this.footer.append(
        createElement("button", {
          type: "button",
          className: "btn btn-secondary",
          textContent: strings.dialog.close,
          onclick: () => this.close(),
        }),
      );
    }
    this.#modal = createElement("div", {
      className: "modal fade",
      tabIndex: -1,
    }, [
      createElement("div", {
        className: `modal-dialog ${
          options.fullScreen ? "modal-fullscreen" : "modal-fullscreen-sm-down"
        }`,
      }, [
        createElement("div", { className: "modal-content" }, [
          this.header,
          this.body,
          this.footer,
        ]),
      ]),
    ]);
  }

  /**
   * Closes the shown modal dialog.
   * @returns {boolean}
   */
  close() {
    const instance = bootstrap.Modal.getInstance(this.#modal);
    if (instance === null) {
      return false;
    }
    instance.hide();
    return true;
  }

  /**
   * Shows the dialog and returns once it's complete closed.
   * @returns {Promise<void>}
   */
  showModal() {
    if (this.#modal.isConnected) {
      return Promise.reject("dialog already showing");
    }
    MainApp.instance.append(this.#modal);
    const instance = new bootstrap.Modal(this.#modal, {
      backdrop: this.#canClose ? true : "static",
      keyboard: this.#canClose,
    });
    instance.show();
    return new Promise((resolved) => {
      const listener = () => {
        this.#modal.removeEventListener("hidden.bs.modal", listener);
        instance.dispose();
        this.#modal.remove();
        resolved();
      };
      this.#modal.addEventListener("hidden.bs.modal", listener);
    });
  }
}

/**
 * Dialog that is used for adding new rides for a given vehicle.
 */
export class RideDialog extends Dialog {
  /**
   * @param {Vehicle} vehicle
   * @param {import('npm:@azure/msal-browser').AccountInfo} [account]
   */
  constructor(vehicle, account) {
    super(`${vehicleToString(vehicle)} - ${strings.vehicle.actions.newRide}`, {
      fullScreen: true,
    });

    // data lists
    const dateDataList = this.body.appendChild(
      createElement(
        "datalist",
        { id: crypto.randomUUID() },
        [
          (vehicle.lastRideTime ?? 0) * 1000,
          (vehicle.lastClientTime ?? 0) * 1000,
          Date.now(),
        ].filter((value) => value !== 0).map(toDateTimeLocalString).map((
          value,
        ) => createElement("option", { value })),
      ),
    );
    const distanceAutocomplete = [(vehicle.lastOdometer ?? 0).toString()];
    const routeAutocomplete = settings.DEFAULT_ROUTES.slice();
    locationPromise.then((locations) => routeAutocomplete.push(...locations));
    const reasonAutocomplete = settings.DEFAULT_REASONS.slice();

    // incorporate user data
    fetch(buildApiUrl("myinputs", { vehicleId: vehicle.id.toString() }), {
      headers: account?.idToken === undefined
        ? {}
        : { [ID_TOKEN_HEADER_NAME]: account.idToken },
    })
      .then((r) => /** @type {Promise<InputData>} */ (r.json()))
      .then((inputData) => {
        reasonAutocomplete.unshift(...inputData.reasons);
        routeAutocomplete.unshift(...inputData.routes);
      })
      .catch(console.error);

    // helpers
    const getDateValueOr = (
      /** @type {Date?} */ date,
      /** @type {number} */ alt,
    ) => {
      if (date === null) return alt;
      const value = date.valueOf();
      return Number.isNaN(value) ? alt : value;
    };
    const getDateTimeLocalMin = (/** @type {Date?} */ limit = null) =>
      toDateTimeLocalString(
        Math.max(
          Date.now() -
            (vehicle.maxBacklogPeriod - 60) * 1000,
          getDateValueOr(limit, Number.MIN_SAFE_INTEGER),
        ),
      );
    const getDateTimeLocalMax = (/** @type {Date?} */ limit = null) =>
      toDateTimeLocalString(
        Math.min(Date.now(), getDateValueOr(limit, Number.MAX_SAFE_INTEGER)),
      );
    const trimHandler = (/** @type {Event} */ e) => {
      const input = castElement("input", e.currentTarget);
      const oldValue = input.value;
      const newValue = oldValue.trim();
      if (oldValue.length !== newValue.length) {
        input.value = newValue;
      }
    };

    const form = this.body.appendChild(createElement("form", {
      id: crypto.randomUUID(),
      className: "was-validated",
      onsubmit: async (e) => {
        e.preventDefault();
        startTimeInput.min = getDateTimeLocalMin();
        startTimeInput.max = getDateTimeLocalMax(new Date(endTimeInput.value));
        endTimeInput.min = getDateTimeLocalMin(new Date(startTimeInput.value));
        endTimeInput.max = getDateTimeLocalMax();
        if (!form.reportValidity()) {
          return;
        }
        // NB: needs to be done before disabling the fieldset
        const body = new FormData(form);
        fieldset.disabled = true;
        okButton.disabled = true;
        cancelButton.disabled = true;
        const spinner = createButtonSpinner(strings.ride.messages.creatingNew);
        okButton.prepend(spinner);
        try {
          const token = await MainApp.instance.entra.acquireToken();
          const response = await fetch(
            buildApiUrl("ride", { vehicleId: vehicle.id.toString() }),
            {
              method: "POST",
              headers: token === null ? {} : {
                [ID_TOKEN_HEADER_NAME]: token.idToken,
              },
              body,
            },
          );
          if (response.ok) {
            this.close();
            MainApp.instance.vehiclesTable.refresh();
          } else {
            await alertFailedResponse(
              response,
              strings.ride.messages.newFailed,
            );
          }
        } finally {
          fieldset.disabled = false;
          okButton.disabled = false;
          cancelButton.disabled = false;
          spinner.remove();
        }
      },
      onreset: (e) => {
        e.preventDefault();
        if (confirm(strings.ride.messages.confirmCancelNew)) {
          this.close();
        }
      },
    }));
    const fieldset = form.appendChild(
      createElement("fieldset", undefined, [
        createInputControl({
          icons: "⏱️🚩",
          label: strings.ride.inputs.startTime,
          accessKey: "a",
          params: {
            name: "startTime",
            type: "datetime-local",
            min: getDateTimeLocalMin(),
            max: getDateTimeLocalMax(),
            attributes: {
              list: dateDataList.id,
            },
            required: true,
            onchange: (e) =>
              endTimeInput.min = getDateTimeLocalMin(
                new Date(castElement("input", e.currentTarget).value),
              ),
          },
        }),
        createInputControl({
          icons: "⏱️🏁",
          label: strings.ride.inputs.endTime,
          accessKey: "n",
          params: {
            name: "endTime",
            type: "datetime-local",
            min: getDateTimeLocalMin(),
            max: getDateTimeLocalMax(),
            attributes: {
              list: dateDataList.id,
            },
            required: true,
            onchange: (e) =>
              startTimeInput.max = getDateTimeLocalMax(
                new Date(castElement("input", e.currentTarget).value),
              ),
          },
        }),
        createInputControl({
          icons: "📏🚩",
          label: strings.ride.inputs.startOdometer,
          accessKey: "s",
          autocomplete: distanceAutocomplete,
          params: {
            name: "startOdometer",
            type: "number",
            step: "1",
            min: "0",
            required: true,
            onchange: (e) =>
              castElement("input", form.elements.namedItem("endOdometer"))
                .min = castElement("input", e.currentTarget).value,
          },
        }),
        createInputControl({
          icons: "📏🏁",
          label: strings.ride.inputs.endOdometer,
          accessKey: "k",
          autocomplete: distanceAutocomplete,
          params: {
            name: "endOdometer",
            type: "number",
            step: "1",
            min: "0",
            required: true,
            onchange: (e) =>
              castElement("input", form.elements.namedItem("startOdometer"))
                .max = castElement("input", e.currentTarget).value,
          },
        }),
        createInputControl({
          icons: "🗺️/📍",
          label: strings.ride.inputs.route,
          accessKey: "r",
          autocomplete: routeAutocomplete,
          params: {
            name: "route",
            type: "text",
            maxLength: 400,
            required: true,
            onchange: trimHandler,
          },
        }),
        createInputControl({
          icons: "🔌/⛽",
          label: strings.ride.inputs.wasCharged,
          accessKey: "g",
          params: { name: "wasCharged", type: "checkbox" },
        }),
        createInputControl({
          icons: "💼",
          label: strings.ride.inputs.isBusiness,
          accessKey: "i",
          params: {
            type: "checkbox",
            checked: true,
            onchange: (e) => {
              const reason = castElement(
                "input",
                form.elements.namedItem("reason"),
              );
              const isBusiness = castElement("input", e.currentTarget).checked;
              reason.readOnly = !isBusiness;
              reason.value = isBusiness ? "" : settings.PRIVATE_REASON;
            },
          },
        }),
        createInputControl({
          icons: "🤔",
          label: strings.ride.inputs.reason,
          accessKey: "z",
          autocomplete: reasonAutocomplete,
          params: {
            name: "reason",
            type: "text",
            maxLength: 100,
            required: true,
            onchange: trimHandler,
          },
        }),
        createControl("textarea", {
          icons: "🗒️",
          label: strings.ride.inputs.note,
          accessKey: "o",
          params: {
            name: "note",
            maxLength: 60000,
            className: "form-control large-input",
          },
        }),
        createInputControl({
          icons: "🙋",
          label: strings.ride.inputs.driverName,
          accessKey: "m",
          params: {
            name: "driverName",
            type: "text",
            value: account?.name ?? "",
            readOnly: vehicle.canSignRides && !vehicle.canManageRides,
            maxLength: 200,
            required: true,
            autocomplete: "name",
            onchange: trimHandler,
          },
        }),
      ]),
    );
    const startTimeInput = castElement(
      "input",
      form.elements.namedItem("startTime"),
    );
    const endTimeInput = castElement(
      "input",
      form.elements.namedItem("endTime"),
    );
    if (!vehicle.canSignRides && !vehicle.canManageRides) {
      fieldset.append(createControl("form-signature", {
        icons: "✍️",
        label: strings.ride.inputs.signature,
        accessKey: "u",
        params: {
          name: "signature",
          minLength: settings.SIGNATURE_MIN_LENGTH,
          maxLength: settings.SIGNATURE_MAX_LENGTH,
          width: 330,
          height: 110,
          required: true,
          className: "form-control inherit-height",
        },
      }));
    }
    const okButton = this.footer.appendChild(
      createElement("button", {
        attributes: {
          form: form.id,
        },
        type: "submit",
        className: "btn btn-primary",
        textContent: `💾 ${strings.dialog.save}`,
      }),
    );
    const cancelButton = this.footer.appendChild(createElement("button", {
      attributes: {
        form: form.id,
      },
      type: "reset",
      className: "btn btn-danger",
      textContent: `🗑️ ${strings.dialog.cancel}`,
    }));
  }
}

/**
 * Dialog that displays either all or personal rides for a given vehicle.
 */
export class LogDialog extends Dialog {
  /**
   * @param {Vehicle} vehicle
   * @param {boolean} personal
   */
  constructor(vehicle, personal) {
    super(
      `${vehicleToString(vehicle)} - ${
        personal
          ? strings.vehicle.actions.myRides
          : strings.vehicle.actions.allRides
      }`,
      {
        fullScreen: true,
        canClose: true,
      },
    );
    this.body.append(createElement("rides-table", {
      vehicleId: vehicle.id,
      personal,
      className: "w-100 h-100 d-block overflow-auto",
    }));
  }
}
