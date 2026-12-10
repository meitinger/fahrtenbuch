<?php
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

declare(strict_types=1);

namespace AufBauWerk\Fahrtenbuch;

class Request
{
    /**
     * Ensures the request method is GET, otherwise returns code 405.
     * @return void
     */
    public static function ensureMethodIsGet(): void
    {
        if (($_SERVER['REQUEST_METHOD'] ?? null) !== 'GET') {
            Response::methodNotAllowed();
        }
    }

    /**
     * Retrieves the integer value of the URL param with the given name.
     * @param string $name The name of the parameter.
     * @param int|null $min The minimum allowed value.
     * @param int|null $max The maximum allowed value.
     * @return int The `int` value.
     */
    public static function getInt(string $name, ?int $min = null, ?int $max = null): int
    {
        return self::getOptionalInt($name, $min, $max)
            ?? Response::badRequest("parameter '{$name}' is missing");
    }

    /**
     * Retrieves the string value of the URL param with the given name.
     * @param string $name The name of the parameter.
     * @return string The `string` value.
     */
    public static function getString(string $name): string
    {
        return self::getOptionalString($name)
            ?? Response::badRequest("parameter '{$name}' is missing");
    }

    /**
     * Returns the client time zone offset.
     * @return int The client's time zone offset in seconds.
     */
    public static function getTimeZoneOffset(): int
    {
        return self::getInt('timezoneOffset', min: -50400, max: 43200);
    }

    /**
     * Retrieves the UUID value of the URL param with the given name.
     * @param string $name The name of the parameter.
     * @return string The UUID.
     */
    public static function getUuid(string $name): string
    {
        return self::getOptionalUuid($name) ?? Response::badRequest("parameter '{$name}' is missing");
    }

    /**
     * Retrieves the integer value of the optional URL param with the given name.
     * @param string $name The name of the parameter.
     * @param int|null $min The minimum allowed value.
     * @param int|null $max The maximum allowed value.
     * @return int|null The `int` value or `null` if the parameter is missing.
     */
    public static function getOptionalInt(string $name, ?int $min = null, ?int $max = null): ?int
    {
        $value = self::getOptionalString($name);
        if ($value === null) {
            return null;
        }
        $value = \filter_var($value, \FILTER_VALIDATE_INT, ['flags' => \FILTER_NULL_ON_FAILURE])
            ?? Response::badRequest("parameter '{$name}' must be an integer");
        if ($min !== null && $value < $min) {
            return Response::badRequest("parameter '{$name}' must be at least {$min}");
        }
        if ($max !== null && $max < $value) {
            return Response::badRequest("parameter '{$name}' must be at most {$max}");
        }
        return $value;
    }

    /**
     * Retrieves the value of the optional URL param with the given name.
     * @param string $name The name of the parameter.
     * @return string|null The `string` or `null` if the parameter is missing.
     */
    public static function getOptionalString(string $name): ?string
    {
        $value = $_GET[$name] ?? null;
        if ($value === null || $value === '') {
            return null;
        }
        return \is_string($value) ? $value : Response::badRequest("parameter '{$name}' must be a string");
    }

    /**
     * Retrieves the UUID value of the optional URL param with the given name.
     * @param string $name The name of the parameter.
     * @return string|null The UUID or `null` if the value is missing.
     */
    public static function getOptionalUuid(string $name): ?string
    {
        $value = self::getOptionalString($name);
        if ($value === null) {
            return null;
        }
        return \preg_match('/^[a-f\d]{8}(-[a-f\d]{4}){4}[a-f\d]{8}$/i', $value) === 1
            ? $value
            : Response::badRequest("parameter '{$name}' must be an UUID");
    }

    /**
     * Retrieves the vehicle specified in query and ensures it is accessible.
     * @return Vehicle The `Vehicle` with the corresponding ID.
     */
    public static function getVehicle(): Vehicle
    {
        $vehicle = Vehicle::getActiveById(self::getInt('vehicleId')) ?? Response::notFound();
        return $vehicle->isAccessible() ? $vehicle : Response::forbiddenOrUnauthorized();
    }
}
