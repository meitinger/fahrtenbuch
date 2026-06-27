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
  appendListItems,
  createButtonSpinner,
  createElement,
} from "./common.mjs";
import * as settings from "./settings.mjs";
import * as strings from "./strings.mjs";

const LAST_KNOWN_USER_NAME = "lastKnownUserName";
const SCOPES = ["openid", "email", "profile"];

/**
 * Event raised when the user selects a different Entra account.
 */
export class EntraActiveAccountChangedEvent extends Event {
  constructor() {
    super("entra-active-account-changed", {
      bubbles: true,
      cancelable: true,
      composed: true,
    });
  }
}

/**
 * Custom sign-in button for Entra authentication.
 */
export class EntraButton extends HTMLElement {
  /**
   * @readonly
   * @type {import('npm:@azure/msal-browser').PublicClientApplication}
   */
  #app;

  /** @type {boolean} */
  #isInitialized;

  /** @type {Promise<any>?} */
  #work;

  constructor() {
    super();
    this.#app = new msal.PublicClientApplication({
      auth: {
        clientId: settings.ENTRA_CLIENT_ID,
        authority: "https://login.microsoftonline.com/" +
          settings.ENTRA_TENANT_ID,
        redirectUri: settings.ENTRA_REDIRECT_URL,
      },
      cache: {
        cacheLocation: msal.BrowserCacheLocation.LocalStorage,
      },
      system: {
        allowPlatformBroker: true,
      },
    });
    this.#isInitialized = false;
    this.#work = null;
    this.#singleSignOn();
  }

  /**
   * Performs the given action after all other work has finished and handles UI.
   * @template T
   * @param {() => Promise<T>} callback
   * @returns {Promise<T | void>}
   */
  #doWork(callback) {
    const newWork = (this.#work ?? Promise.resolve())
      .then(callback)
      .catch((error) => {
        if (error instanceof msal.BrowserAuthError) {
          switch (error.errorCode) {
            case msal.BrowserAuthErrorCodes.userCancelled:
              return Promise.resolve();
            default:
              alert(`${strings.entra.authFailed}\n${error.errorMessage}`);
              return Promise.resolve();
          }
        } else {
          return Promise.reject(error);
        }
      })
      .finally(() => {
        if (this.#work === newWork) {
          this.#work = null;
        }
        this.#render();
      });
    this.#work = newWork;
    this.#render();
    return newWork;
  }

  /**
   * Ensures the MSAL library as been initializes.
   * @returns {Promise<void>}
   */
  async #ensureInitialized() {
    if (!this.#isInitialized) {
      await this.#app.initialize();
      this.#isInitialized = true;
    }
  }

  /**
   * Tries to sign-on the last logged-on user or the first system-associated user.
   * @returns {Promise<void>}
   */
  #singleSignOn() {
    return this.#doWork(async () => {
      await this.#ensureInitialized();
      const activeAccount = this.getActiveAccount();
      if (activeAccount !== null) return;
      const loginHint = self.localStorage.getItem(LAST_KNOWN_USER_NAME);
      const filter = loginHint !== null ? { loginHint } : {};
      let account = this.#app.getAccount(filter);
      try {
        account = (await this.#app.ssoSilent({
          scopes: SCOPES,
          ...account === null ? filter : { account },
        })).account;
      } catch (error) {
        console.warn(error);
        if (account === null) return;
      }
      this.setActiveAccount(account);
      this.dispatchEvent(new EntraActiveAccountChangedEvent());
    });
  }

  /**
   * Logs off the given account.
   * @param {import('npm:@azure/msal-browser').AccountInfo} account
   * @returns {Promise<void>}
   */
  #logoutAccount(account) {
    return this.#doWork(async () => {
      await this.#ensureInitialized();
      const activeAccount = this.getActiveAccount();
      await this.#app.logoutPopup({
        account,
      });
      if (activeAccount?.homeAccountId === account.homeAccountId) {
        this.setActiveAccount(null);
        this.dispatchEvent(new EntraActiveAccountChangedEvent());
      }
    });
  }

  /**
   * Renders the button control.
   * @returns {void}
   */
  #render() {
    if (!this.isConnected) return;
    this.replaceChildren();
    if (!this.#isInitialized) {
      this.append(createElement("div", {
        className: "spinner-border text-dark",
        role: "status",
      }, [
        createElement("span", {
          className: "visually-hidden",
          textContent: strings.entra.initializing,
        }),
      ]));
    } else {
      const activeAccount = this.getActiveAccount();
      const otherAccounts = this.#app.getAllAccounts().filter((account) =>
        account.homeAccountId !== activeAccount?.homeAccountId
      );
      const isWorking = this.#work !== null;
      const btnGroup = this.appendChild(
        createElement("div", { className: "btn-group" }),
      );
      const btnType = activeAccount === null ? "warning" : "success";
      const btnMain = btnGroup.appendChild(createElement("button", {
        type: "button",
        className: `btn btn-${btnType}`,
        disabled: isWorking,
        textContent: activeAccount === null
          ? strings.entra.login
          : (activeAccount.name ?? activeAccount.username),
        onclick: () => {
          if (activeAccount === null) {
            this.#selectAccount();
          } else {
            this.dispatchEvent(new EntraActiveAccountChangedEvent());
          }
        },
      }));
      if (isWorking) {
        btnMain.prepend(createButtonSpinner(strings.entra.working));
      }
      if (activeAccount !== null || 0 < otherAccounts.length) {
        btnGroup.append(createElement("button", {
          className: `btn btn-${btnType} dropdown-toggle dropdown-toggle-split`,
          disabled: isWorking,
          dataset: { bsToggle: "dropdown" },
        }, [
          createElement("span", {
            className: "visually-hidden",
            textContent: strings.entra.menu,
          }),
        ]));
        const list = btnGroup.appendChild(createElement("ul", {
          className: "dropdown-menu dropdown-menu-end",
        }));
        if (0 < otherAccounts.length) {
          appendListItems(
            list,
            createElement("h6", {
              className: "dropdown-header",
              textContent: strings.entra.accounts,
            }),
            ...otherAccounts.map((account) =>
              createElement("a", {
                className: "dropdown-item",
                href: "#",
                textContent: account.name ?? account.username,
                onclick: (e) => {
                  e.preventDefault();
                  this.setActiveAccount(account);
                  this.dispatchEvent(new EntraActiveAccountChangedEvent());
                },
              })
            ),
            createElement("hr", { className: "dropdown-divider" }),
          );
        }
        appendListItems(
          list,
          createElement("a", {
            className: "dropdown-item",
            href: "#",
            textContent: strings.entra.selectAccount,
            onclick: (e) => {
              e.preventDefault();
              this.#selectAccount();
            },
          }),
        );
        if (activeAccount !== null) {
          appendListItems(
            list,
            createElement("hr", { className: "dropdown-divider" }),
            createElement("a", {
              className: "dropdown-item",
              href: "#",
              textContent: `${
                activeAccount.name ?? activeAccount.username
              } ${strings.entra.logout}`,
              onclick: (e) => {
                e.preventDefault();
                this.#logoutAccount(activeAccount);
              },
            }),
          );
        }
      }
    }
  }

  /**
   * Prompts for a new account and marks it as active.
   * @returns {Promise<void>}
   */
  #selectAccount() {
    return this.#doWork(async () => {
      await this.#ensureInitialized();
      this.setActiveAccount(
        (await this.#app.acquireTokenPopup({
          scopes: SCOPES,
          prompt: "select_account",
        })).account,
      );
      this.dispatchEvent(new EntraActiveAccountChangedEvent());
    });
  }

  /**
   * Retrieves the token of currently selected account.
   * @returns {Promise<import('npm:@azure/msal-browser').AuthenticationResult?>}
   */
  async acquireToken() {
    return (await this.#doWork(async () => {
      await this.#ensureInitialized();
      const account = this.getActiveAccount();
      if (account === null) {
        return;
      }
      try {
        return await this.#app.acquireTokenSilent({
          scopes: SCOPES,
          account,
          forceRefresh:
            ((account.idTokenClaims?.exp ?? 0) - settings.ENTRA_EXP_REFRESH) *
                1000 < Date.now(),
        });
      } catch (error) {
        if (
          error instanceof msal.InteractionRequiredAuthError
        ) {
          return await this.#app.acquireTokenPopup({
            scopes: SCOPES,
            account,
          });
        } else {
          throw error;
        }
      }
    })) ?? null;
  }

  /**
   * Called when the button is inserted into the DOM tree.
   * @returns {void}
   */
  connectedCallback() {
    this.#render();
  }

  /**
   * Retrieves the currently selected account.
   * @returns {import('npm:@azure/msal-browser').AccountInfo?}
   */
  getActiveAccount() {
    return this.#app.getActiveAccount();
  }

  /**
   * Sets the given account and stores the user name.
   * @param {import('npm:@azure/msal-browser').AccountInfo?} account
   * @returns {void}
   */
  setActiveAccount(account) {
    this.#app.setActiveAccount(account);
    if (account === null) {
      self.localStorage.removeItem(LAST_KNOWN_USER_NAME);
    } else {
      self.localStorage.setItem(LAST_KNOWN_USER_NAME, account.username);
    }
  }
}
