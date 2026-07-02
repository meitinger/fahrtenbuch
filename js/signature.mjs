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

const ATTRIB_HEIGHT = "height";
const ATTRIB_NAME = "name";
const ATTRIB_MAX_LENGTH = "maxlength";
const ATTRIB_MESSAGE = "message";
const ATTRIB_MIN_LENGTH = "minlength";
const ATTRIB_REQUIRED = "required";
const ATTRIB_TABINDEX = "tabindex";
const ATTRIB_VALUE = "value";
const ATTRIB_WIDTH = "width";

/** @type {ReadonlyArray<{[K in keyof HTMLElementEventMap]: HTMLElementEventMap[K] extends MouseEvent ? K : never}[keyof HTMLElementEventMap]>} */
const MOUSE_EVENTS = Object.freeze([
  "mousedown",
  "mousemove",
  "mouseup",
  "mouseenter",
  "mouseleave",
]);

/** @type {ReadonlyArray<{[K in keyof HTMLElementEventMap]: HTMLElementEventMap[K] extends TouchEvent ? K : never}[keyof HTMLElementEventMap]>} */
const TOUCH_EVENTS = Object.freeze([
  "touchstart",
  "touchmove",
  "touchend",
]);

/**
 * Base class for the signature custom HTML element.
 */
class BaseSignature extends HTMLElement {
  /**
   * Returns the name of attributes that are watched for changes.
   * @returns {string[]}
   */
  static get observedAttributes() {
    return [ATTRIB_WIDTH, ATTRIB_HEIGHT];
  }

  /**
   * Decodes and checks the given JSON value.
   * @param {string} value
   * @returns {Signature}
   */
  static #parseValue(value) {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      throw new TypeError("value is not an array");
    }
    return parsed.map((line) => {
      if (!Array.isArray(line)) {
        throw new TypeError("line is not an array");
      }
      if (line.length === 0) {
        throw new RangeError("line is empty");
      }
      return line.map((point) => {
        if (!Array.isArray(point)) {
          throw new TypeError("point is not an array");
        }
        if (point.length !== 2) {
          throw new TypeError("point is not of length 2");
        }
        const [x, y] = point;
        if (typeof x !== "number") {
          throw new TypeError("x is not a number");
        }
        if (x < 0 || 1 < x) {
          throw new RangeError("x is out of range");
        }
        if (typeof y !== "number") {
          throw new TypeError("y is not a number");
        }
        if (y < 0 || 1 < y) {
          throw new RangeError("y is out of range");
        }
        return [x, y];
      });
    });
  }

  /**
   * @readonly
   * @type {HTMLCanvasElement}
   */
  #canvas;

  /**
   * @readonly
   * @type {CanvasRenderingContext2D?}
   */
  #ctx;

  /**
   * @type {Signature}
   */
  #lines;

  /**
   * @type {boolean}
   */
  #hasError;

  constructor() {
    super();
    const shadowRoot = this.attachShadow({ mode: "open" });
    shadowRoot.appendChild(
      shadowRoot.ownerDocument.createElement("style"),
    )
      .textContent = `
        :host {
            display: inline-block;
            vertical-align: middle;
            box-sizing: border-box;
        }

        :host canvas {
            box-sizing: border-box;
            display: block;
        }
      `;
    this.#canvas = shadowRoot.ownerDocument.createElement("canvas");
    this.#ctx = this.#canvas.getContext("2d");
    if (this.#ctx === null) {
      shadowRoot.textContent = "Drawing is not supported.";
    } else {
      shadowRoot.appendChild(this.#canvas);
    }
    this.#lines = [];
    this.#hasError = false;
  }

  /**
   * Resizes and redraws the canvas.
   * @returns {void}
   */
  #resizeCanvas() {
    this.#canvas.width = this.width;
    this.#canvas.height = this.height;
    this.redraw();
  }

  /**
   * Gets the underlying canvas.
   * @returns {HTMLCanvasElement}
   */
  get canvas() {
    return this.#canvas;
  }

  /**
   * Indicates whether there is an error with the signature.
   * @returns {boolean}
   */
  get hasError() {
    return this.#hasError;
  }

  /**
   * Gets the desired height of the signature in pixels.
   * @returns {number}
   */
  get height() {
    return this.getAttributeAsInt(ATTRIB_HEIGHT) ?? 100;
  }

  /**
   * Sets the desired height of the signature in pixels.
   * @param {number} value
   * @returns {void}
   */
  set height(value) {
    this.setAttribute(ATTRIB_HEIGHT, value.toString());
  }

  /**
   * Gets the total length of all signature strokes.
   * @returns {number}
   */
  get length() {
    return this.#lines.reduce((sum, line) => sum + line.length, 0);
  }

  /**
   * Gets a copy of the signature strokes.
   * @returns {Signature}
   */
  get lines() {
    return this.#lines.slice();
  }

  /**
   * Gets the current signature serialized to as JSON `string`.
   * @returns {string?}
   */
  get value() {
    return this.#lines.length === 0 ? null : JSON.stringify(this.#lines);
  }

  /**
   * Sets the current signature to the given JSON-serialized `value`.
   * @param {string?} value
   * @returns {void}
   */
  set value(value) {
    if (value === null || value.length === 0) {
      this.setState([], false);
    } else {
      try {
        this.setState(BaseSignature.#parseValue(value), false);
      } catch (e) {
        this.setState([], true);
        console.error(e);
      }
    }
  }

  /**
   * Gets the desired width of the signature in pixels.
   * @returns {number}
   */
  get width() {
    return this.getAttributeAsInt(ATTRIB_WIDTH) ?? 300;
  }

  /**
   * Sets the desired width of the signature in pixels.
   * @param {number} value
   * @returns {void}
   */
  set width(value) {
    this.setAttribute(ATTRIB_WIDTH, value.toString());
  }

  /**
   * Called whenever an attribute of the DOM element changes.
   * @param {string} name
   * @returns {void}
   */
  attributeChangedCallback(name) {
    switch (name) {
      case ATTRIB_WIDTH:
      case ATTRIB_HEIGHT:
        this.#resizeCanvas();
        break;
    }
  }

  /**
   * Called when the element gets inserted into the DOM tree.
   * @returns {void}
   */
  connectedCallback() {
    this.#resizeCanvas();
    this.value ??= this.getAttribute(ATTRIB_VALUE);
  }

  /**
   * Retrieves the integer value of the attribute with the given name.
   * @param {string} name
   * @returns {number?} Either the integer value or `null` if the attribute is missing or not an integer.
   */
  getAttributeAsInt(name) {
    const value = this.getAttribute(name);
    if (value === null) return null;
    const result = Number(value);
    return Number.isInteger(result) ? result : null;
  }

  /**
   * Draws all lines onto the canvas.
   * @returns {void}
   */
  redraw() {
    if (this.#ctx === null) return;
    this.#ctx.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    for (const line of this.#lines) {
      if (line.length === 1) {
        const [x, y] = line[0];
        this.#ctx.beginPath();
        this.#ctx.ellipse(
          x * this.#canvas.width,
          y * this.#canvas.height,
          1,
          1,
          0,
          0,
          2 * Math.PI,
        );
        this.#ctx.fill();
      } else {
        this.#ctx.beginPath();
        let first = true;
        for (const [x, y] of line) {
          if (first) {
            first = false;
            this.#ctx.moveTo(
              x * this.#canvas.width,
              y * this.#canvas.height,
            );
          } else {
            this.#ctx.lineTo(
              x * this.#canvas.width,
              y * this.#canvas.height,
            );
          }
        }
        this.#ctx.stroke();
      }
    }
  }

  /**
   * Updates the internal state and redraws the canvas.
   * @param {Signature} lines
   * @param {boolean} hasError
   * @returns {void}
   */
  setState(lines, hasError) {
    this.#lines = lines;
    this.#hasError = hasError;
    this.redraw();
  }

  /**
   * Executes the given callback with the drawing context, if it is available.
   * @template T
   * @param {(ctx: CanvasRenderingContext2D) => T} callback
   * @returns {T | undefined} Either the result of the callback or `undefined` if the drawing context is not available.
   */
  withCtx(callback) {
    if (this.#ctx === null) {
      return undefined;
    }
    return callback(this.#ctx);
  }
}

/**
 * Readonly signature custom HTML element.
 */
export class ImageSignature extends BaseSignature {
  /**
   * @override
   * @returns {string[]}
   */
  static get observedAttributes() {
    return [...super.observedAttributes, ATTRIB_MESSAGE, ATTRIB_VALUE];
  }

  /**
   * Writes the user defined message onto the canvas.
   * @returns {void}
   */
  #writeMessage() {
    const message = this.message;
    this.withCtx((ctx) => {
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      if (message !== null) {
        ctx.strokeText(message, 0, 0, ctx.canvas.width);
      }
    });
  }

  /**
   * Gets the message that should be displayed in case the signature contains errors.
   * @returns {string?}
   */
  get message() {
    return this.getAttribute(ATTRIB_MESSAGE);
  }

  /**
   * Sets the message that should be displayed in case the signature contains errors.
   * @param {string?} value
   * @returns {void}
   */
  set message(value) {
    if (value === null) this.removeAttribute(ATTRIB_MESSAGE);
    else this.setAttribute(ATTRIB_MESSAGE, value);
  }

  /**
   * @override
   * @param {string} name
   * @returns {void}
   */
  attributeChangedCallback(name) {
    super.attributeChangedCallback(name);
    switch (name) {
      case ATTRIB_VALUE:
        this.value = this.getAttribute(ATTRIB_VALUE);
        break;
      case ATTRIB_MESSAGE:
        if (this.hasError) {
          this.#writeMessage();
        }
        break;
    }
  }

  /**
   * @override
   * @param {Signature} lines
   * @param {boolean} hasError
   * @returns {void}
   */
  setState(lines, hasError) {
    super.setState(lines, hasError);
    if (hasError) {
      this.#writeMessage();
    }
  }
}

/**
 * Editable signature custom HTML form element.
 */
export class FormSignature extends BaseSignature {
  /**
   * Indicates that the custom element is a form control.
   * @returns {true}
   */
  static get formAssociated() {
    return true;
  }

  /**
   * @override
   * @returns {string[]}
   */
  static get observedAttributes() {
    return [
      ...super.observedAttributes,
      ATTRIB_REQUIRED,
      ATTRIB_MAX_LENGTH,
      ATTRIB_MIN_LENGTH,
    ];
  }

  /**
   * Draws a line between two points on the canvas.
   * @param {CanvasRenderingContext2D} ctx
   * @param {[number, number]} from
   * @param {[number, number]} to
   * @returns {void}
   */
  static #drawLine(ctx, from, to) {
    const [x1, y1] = from;
    const [x2, y2] = to;
    ctx.beginPath();
    ctx.moveTo(x1 * ctx.canvas.width, y1 * ctx.canvas.height);
    ctx.lineTo(x2 * ctx.canvas.width, y2 * ctx.canvas.height);
    ctx.stroke();
  }

  /**
   * @readonly
   * @type {ElementInternals}
   */
  #internals;

  /** @type {boolean} */
  #isDisabled;

  /** @type {[number,number][]?} */
  #newLine;

  constructor() {
    super();
    const shadowRoot = this.shadowRoot;
    if (shadowRoot === null) {
      throw new TypeError("shadowRoot is null");
    }
    shadowRoot.appendChild(shadowRoot.ownerDocument.createElement("style"))
      .textContent = `
        :host canvas {
            cursor: crosshair;
            touch-action: none;
            background-color: ButtonFace;
            border: 1px solid ButtonBorder;
            color: ButtonText;
            border-radius: 2px;
        }

        :host([disabled]) canvas {
            cursor: not-allowed;
        }
      `;
    this.#internals = this.attachInternals();
    this.#isDisabled = false;
    this.#newLine = null;
    this.withCtx((ctx) => {
      ctx.strokeStyle = "ButtonFace";
      ctx.fillStyle = "ButtonFace";
    });
    for (const event of MOUSE_EVENTS) {
      this.canvas.addEventListener(event, (ev) => this.#onMouseEvent(ev));
    }
    for (const event of TOUCH_EVENTS) {
      this.canvas.addEventListener(event, (ev) => this.#onTouchEvent(ev));
    }
  }

  /**
   * Gets the associated `HTMLFormElement`.
   * @returns {HTMLFormElement?}
   */
  get form() {
    return this.#internals.form;
  }

  /**
   * Gets the desired maximum total length of all signature strokes.
   * @returns {number?}
   */
  get maxLength() {
    return this.getAttributeAsInt(ATTRIB_MAX_LENGTH);
  }

  /**
   * Sets the desired maximum total length of all signature strokes.
   * @param {number?} value
   * @returns {void}
   */
  set maxLength(value) {
    if (value === null) this.removeAttribute(ATTRIB_MAX_LENGTH);
    else this.setAttribute(ATTRIB_MAX_LENGTH, value.toString());
  }

  /**
   * Gets the desired minimum total length of all signature strokes.
   * @returns {number?}
   */
  get minLength() {
    return this.getAttributeAsInt(ATTRIB_MIN_LENGTH);
  }

  /**
   * Sets the desired minimum total length of all signature strokes.
   * @param {number?} value
   * @returns {void}
   */
  set minLength(value) {
    if (value === null) this.removeAttribute(ATTRIB_MIN_LENGTH);
    else this.setAttribute(ATTRIB_MIN_LENGTH, value.toString());
  }

  /**
   * Gets the name of the element used in the associated form.
   * @returns {string?}
   */
  get name() {
    return this.getAttribute(ATTRIB_NAME);
  }

  /**
   * Sets the name of the element used in the associated form.
   * @param {string?} value
   * @returns {void}
   */
  set name(value) {
    if (value === null) this.removeAttribute(ATTRIB_NAME);
    else this.setAttribute(ATTRIB_NAME, value);
  }

  /**
   * Indicates whether a signature is required.
   * @returns {boolean}
   */
  get required() {
    return this.hasAttribute(ATTRIB_REQUIRED);
  }

  /**
   * Sets whether a signature is required.
   * @param {boolean} value
   * @returns {void}
   */
  set required(value) {
    if (value) this.setAttribute(ATTRIB_REQUIRED, "");
    else this.removeAttribute(ATTRIB_REQUIRED);
  }

  /**
   * Called whenever a mouse event occurs regarding the canvas.
   * @param {MouseEvent} event
   * @returns {void}
   */
  #onMouseEvent(event) {
    if (
      this.#isDisabled ||
      (event.buttons & 0x1) === 0 ||
      event.offsetX < 0 || this.canvas.width < event.offsetX ||
      event.offsetY < 0 || this.canvas.height < event.offsetY
    ) {
      this.#stopDrawing();
    } else {
      this.#startOrResumeDrawing(event.offsetX, event.offsetY);
    }
  }

  /**
   * Called whenever a touch event occurs regarding the canvas.
   * @param {TouchEvent} event
   * @returns {void}
   */
  #onTouchEvent(event) {
    const touch = event.targetTouches.item(0);
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.getClientRects();
    if (
      this.#isDisabled ||
      touch === null ||
      touch.clientX < rect.left || rect.right < touch.clientX ||
      touch.clientY < rect.top || rect.bottom < touch.clientY
    ) {
      this.#stopDrawing();
    } else {
      this.#startOrResumeDrawing(
        touch.clientX - rect.left,
        touch.clientY - rect.top,
      );
    }
  }

  /**
   * Adds the given offset to the drawing cache and draws the current stroke.
   * @param {number} offsetX
   * @param {number} offsetY
   * @returns {void}
   */
  #startOrResumeDrawing(offsetX, offsetY) {
    this.#internals.states.add("drawing");
    const clip = (/** @type {number} */ value) =>
      Math.max(0, Math.min(1, value));
    const [x, y] = [
      clip(offsetX / this.canvas.width),
      clip(offsetY / this.canvas.height),
    ];
    if (this.#newLine === null) {
      this.#newLine = [[x, y]];
    } else {
      const last = this.#newLine[this.#newLine.length - 1];
      const [lastX, lastY] = last;
      if (x === lastX && y === lastY) {
        return;
      }
      /** @type {[number,number]} */
      const current = [x, y];
      this.#newLine.push(current);
      this.withCtx((ctx) => FormSignature.#drawLine(ctx, last, current));
    }
  }

  /**
   * Finalizes any pending drawing and updates the state.
   * @returns {void}
   */
  #stopDrawing() {
    this.#internals.states.delete("drawing");
    const newLine = this.#newLine;
    if (newLine !== null) {
      this.#newLine = null;
      this.setState([...this.lines, newLine], /*hasError*/ false);
    }
  }

  /**
   * Communicates value and validity changes to the associated form.
   * @returns {void}
   */
  #updateFormValue() {
    const value = this.value;
    if (this.hasError) {
      this.#internals.setValidity(
        { badInput: true },
        "signature is invalid",
      );
    } else if (this.required && value === null) {
      this.#internals.setValidity(
        { valueMissing: true },
        "signature is required",
      );
    } else {
      const length = this.length;
      if (this.maxLength !== null && this.maxLength < length) {
        this.#internals.setValidity(
          { tooLong: true },
          "signature is too complex",
        );
      } else if (this.minLength !== null && length < this.minLength) {
        this.#internals.setValidity(
          { tooShort: true },
          "signature is too simple",
        );
      } else {
        this.#internals.setValidity({});
      }
    }
    this.#internals.setFormValue(value, value);
  }

  /**
   * @override
   * @param {string} name
   * @returns {void}
   */
  attributeChangedCallback(name) {
    super.attributeChangedCallback(name);
    switch (name) {
      case ATTRIB_REQUIRED:
      case ATTRIB_MAX_LENGTH:
      case ATTRIB_MIN_LENGTH:
        this.#updateFormValue();
        break;
    }
  }

  /**
   * @override
   * @returns {void}
   */
  connectedCallback() {
    super.connectedCallback();
    this.tabIndex = this.getAttributeAsInt(ATTRIB_TABINDEX) ?? 0;
  }

  /**
   * Called when the disabled state of the parent form or fieldset changes.
   * @param {boolean} isDisabled
   * @returns {void}
   */
  formDisabledCallback(isDisabled) {
    this.#isDisabled = isDisabled;
    if (isDisabled) {
      this.#stopDrawing();
    }
  }

  /**
   * Called when the form is reset.
   * @returns {void}
   */
  formResetCallback() {
    this.value = null;
  }

  /**
   * Called whenever the form state is restored, for example by using autocomplete.
   * @param {File | string | FormData | null} state
   * @param {"restore" | "autocomplete"} _reason
   * @returns {void}
   */
  formStateRestoreCallback(state, _reason) {
    this.value = typeof state === "string" ? state : null;
  }

  /**
   * @override
   * @returns {void}
   */
  redraw() {
    super.redraw();
    const newLine = this.#newLine;
    if (newLine !== null) {
      this.withCtx((ctx) => {
        for (let i = 1; i < newLine.length; i++) {
          FormSignature.#drawLine(ctx, newLine[i - 1], newLine[i]);
        }
      });
    }
  }

  /**
   * @override
   * @param {Signature} lines
   * @param {boolean} hasError
   * @returns {void}
   */
  setState(lines, hasError) {
    super.setState(lines, hasError);
    this.#updateFormValue();
  }
}
