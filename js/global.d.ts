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

/// <reference types="npm:bootstrap-table@1.27.3" />
/// <reference types="npm:@azure/msal-browser@4.30.0" />
/// <reference types="npm:@types/jquery@3.5.34" />
/// <reference types="npm:@types/bootstrap@5.2.10" />
/// <reference types="npm:qr-code-styling@1.9.2" />

import { EntraActiveAccountChangedEvent, EntraButton } from "./entra.mjs";
import { MainApp } from "./main.mjs";
import { FormSignature, ImageSignature } from "./signature.mjs";
import {
  CustomTable,
  NoteButton,
  RidesTable,
  VehiclesTable,
} from "./tables.mjs";
import { RideToolbar, VehicleToolbar } from "./toolbars.mjs";

type IfEquals<X, Y, A, B> = (<T>() => T extends X ? 1 : 2) extends
  (<T>() => T extends Y ? 1 : 2) ? A : B;

type IfIndex<K, A, B> = IfEquals<
  K,
  string,
  A,
  IfEquals<K, number, A, IfEquals<K, symbol, A, B>>
>;

type ReadonlyProperties<T> = {
  [K in keyof T]-?: IfIndex<
    K,
    never,
    IfEquals<
      { [P in K]: T[K] },
      { -readonly [P in K]: T[K] },
      never,
      K
    >
  >;
}[keyof T];

type MethodProperties<T> = {
  [K in keyof T]-?: IfIndex<
    K,
    never,
    // deno-lint-ignore no-explicit-any
    Extract<T[K], (...args: any[]) => any> extends never ? never : K
  >;
}[keyof T];

type MethodWithoutEventProperties<T> = {
  [K in keyof T]-?: IfIndex<
    K,
    never,
    // deno-lint-ignore no-explicit-any
    Extract<T[K], (...args: any[]) => any> extends never ? never : (
      K extends `on${string}`
        // deno-lint-ignore no-explicit-any
        ? (Parameters<Extract<T[K], (...args: any[]) => any>> extends [infer A]
          ? (A extends Event ? never : K)
          : K)
        : K
    )
  >;
}[keyof T];

declare global {
  type HtmlPartial<T extends HTMLElement> =
    & Omit<
      Partial<Readonly<T>>,
      | "attributes"
      | "classList"
      | "dataset"
      | "style"
      | ReadonlyProperties<T>
      | MethodWithoutEventProperties<T>
    >
    & Readonly<{
      attributes?: Readonly<Record<string, string>>;
      classList?: ReadonlyArray<string>;
      dataset?: Readonly<Record<string, string>>;
      style?: Omit<
        Partial<Readonly<CSSStyleDeclaration>>,
        | ReadonlyProperties<CSSStyleDeclaration>
        | MethodProperties<CSSStyleDeclaration>
      >;
    }>;

  type BaseRow = Readonly<{ id: number }>;

  type GetRowType<T> = T extends CustomTable<infer R> ? R : never;

  type GetTagName<T> = {
    [K in keyof HTMLElementTagNameMap]: HTMLElementTagNameMap[K] extends T ? K
      : never;
  }[keyof HTMLElementTagNameMap];

  type InputData = Readonly<{
    reasons: ReadonlyArray<string>;
    routes: ReadonlyArray<string>;
  }>;

  type LocationData = Readonly<
    {
      [countryCode: string]: Readonly<
        { [stateName: string]: ReadonlyArray<string> }
      >;
    }
  >;

  type Ride = Readonly<{
    id: number;
    vehicleId: number;
    driverName: string;
    startTime: number;
    endTime: number;
    startOdometer: number;
    endOdometer: number;
    wasCharged: boolean;
    route: string;
    reason: string;
    note: string | null;
    signature: string | null;
    qrCodeScanTime: number | null;
    clientEntraName: string | null;
    remoteAddress: string | null;
    created: number;
    deleted: number | null;
    createdByClient: boolean | null;
    canDelete: boolean;
  }>;

  type Signature = ReadonlyArray<ReadonlyArray<[number, number]>>;

  type TableColumn = import("npm:bootstrap-table").BootstrapTableColumn & {
    filterControl?: "input" | "select" | "datepicker";
    filterData?: string;
  };

  type TableOptions =
    & Omit<
      import("npm:bootstrap-table").BootstrapTableOptions,
      "ajaxOptions" | "column"
    >
    & {
      ajaxOptions?: JQueryAjaxSettings;
      columns?: TableColumn[];
      exportTypes?: string[];
      filterControl?: boolean;
      showExport?: boolean;
    };

  type Vehicle = Readonly<{
    id: number;
    name: string;
    plate: string;
    type: string;
    department: string;
    maxBacklogPeriod: number;
    lastClientTime: number | null;
    hasRides: boolean;
    isLastClient: boolean;
    lastDriverName: string | null;
    lastRideTime: number | null;
    lastOdometer: number | null;
    lastNote: string | null;
    canCreateRide: boolean;
    canSignRides: boolean;
    canManageRides: boolean;
    qrCodeHref: string | null;
  }>;

  const msal: typeof import("npm:@azure/msal-browser");
  // @ts-expect-error: redeclare to avoid UMD warning
  const bootstrap: typeof import("npm:@types/bootstrap");
  const QRCodeStyling: typeof import("npm:qr-code-styling").default;
  interface GlobalEventHandlersEventMap {
    "entra-active-account-changed": EntraActiveAccountChangedEvent;
  }
  interface HTMLElementTagNameMap {
    "entra-button": EntraButton;
    "form-signature": FormSignature;
    "img-signature": ImageSignature;
    "main-app": MainApp;
    "note-button": NoteButton;
    "ride-toolbar": RideToolbar;
    "rides-table": RidesTable;
    "vehicle-toolbar": VehicleToolbar;
    "vehicles-table": VehiclesTable;
  }
}

export {};
