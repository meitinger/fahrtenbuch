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

import * as strings from "./strings.mjs";

export const ID_TOKEN_HEADER_NAME = "X-ID-TOKEN";

/**
 * Alerts the user that an API call failed.
 * @param {Response} response
 * @param {string} message
 * @returns {Promise<void>}
 */
export async function alertFailedResponse(response, message) {
  let reason = response.statusText;
  if (!reason) {
    reason = response.status.toLocaleString(strings.locale);
  }
  if (response.status === 400) {
    try {
      const error = (await response.json()).error;
      if (typeof error === "string") {
        reason = error;
      }
    } catch {
      // stick to status
    }
  }
  alert(`${message} (${reason})`);
}

/**
 * Wraps the items in `HTMLLIElement` and adds them to given list.
 * @param {HTMLUListElement|HTMLOListElement} list
 * @param {HTMLElement[]} items
 * @returns {void}
 */
export function appendListItems(list, ...items) {
  list.append(...items.map((item) => createElement("li", undefined, [item])));
}

/**
 * Returns the full URL for the given API call.
 * @param {"allrides"|"myinputs"|"myrides"|"ride"|"vehicles"} action
 * @param {Readonly<Record<string,string>>} [params]
 * @returns {string}
 */
export function buildApiUrl(action, params) {
  const query = new URLSearchParams({
    ...params,
    action,
    timezoneOffset: (new Date().getTimezoneOffset() * 60).toString(),
  });
  return `/api.php?${query}`;
}

/**
 * Ensures the given `HTMLElement` is of a certain tag.
 * @template {keyof HTMLElementTagNameMap} T
 * @param {T} tagName
 * @param {unknown} value
 * @returns {HTMLElementTagNameMap[T]}
 */
export function castElement(tagName, value) {
  if (!(value instanceof HTMLElement)) {
    throw new TypeError("not a HTMLElement");
  }
  if (value.tagName.toUpperCase() !== tagName.toUpperCase()) {
    throw new TypeError(`element is a ${value.tagName}, expected ${tagName}`);
  }
  return /** @type {HTMLElementTagNameMap[T]} */ (value);
}

/**
 * Creates a spinner to be used within a button.
 * @param {string} message
 * @returns {HTMLElement}
 */
export function createButtonSpinner(message) {
  return createElement("div", {
    className: "spinner-grow spinner-grow-sm text-dark me-3",
    role: "status",
  }, [
    createElement("span", {
      className: "visually-hidden",
      textContent: message,
    }),
  ]);
}

/**
 * Creates a new `HTMLElement` and assigns properties.
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tagName
 * @param  {HtmlPartial<HTMLElementTagNameMap[K]>} [options]
 * @param {ReadonlyArray<string | Node>} [children]
 * @returns {HTMLElementTagNameMap[K]}
 */
export function createElement(tagName, options, children) {
  const element = document.createElement(tagName);
  if (options !== undefined) {
    const { attributes, classList, dataset, style, ...otherOptions } = options;
    Object.assign(element, otherOptions);
    if (attributes !== undefined) {
      for (const [name, value] of Object.entries(attributes)) {
        element.setAttribute(name, value);
      }
    }
    if (classList !== undefined) {
      element.classList.add(...classList);
    }
    if (dataset !== undefined) {
      Object.assign(element.dataset, dataset);
    }
    if (style !== undefined) {
      Object.assign(element.style, style);
    }
  }
  if (children !== undefined) {
    element.append(...children);
  }
  return element;
}

/**
 * Retrieves the integer value of the attribute with the given name.
 * @param {HTMLElement} element
 * @param {string} name
 * @returns {number?} Either the integer value or `null` if the attribute is missing or not an integer.
 */
export function getAttributeAsInt(element, name) {
  const value = element.getAttribute(name);
  if (value === null) return null;
  const result = Number(value);
  return Number.isInteger(result) ? result : null;
}

/**
 * Base class for elements that simply render once, or if an attribute changes.
 * @abstract
 */
export class CustomRenderElement extends HTMLElement {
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
      this.render();
    }
  }

  /**
   * Called when the element is inserted into the DOM tree.
   * @returns {void}
   */
  connectedCallback() {
    this.render();
  }

  /**
   * Renders the element.
   * @protected
   * @abstract
   * @returns {void}
   */
  render() {
    throw new Error("not implemented");
  }
}
