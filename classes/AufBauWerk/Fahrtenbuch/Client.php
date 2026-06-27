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

class Client
{
    private static bool $entraUserInitialized = false;
    private static ?EntraUser $entraUser = null;
    private static ?string $uuid = null;

    /**
     * Reads the UUID out of the cookie provided by the client.
     * @return string|null The UUID or `null` if the client didn't provide a valid cookie.
     */
    private static function getUuidFromCookie(): ?string
    {
        $uuid = $_COOKIE[Settings::CLIENT_UUID_COOKIE_NAME] ?? null;
        return \is_string($uuid) && \preg_match('/^[a-f\d]{8}(-[a-f\d]{4}){4}[a-f\d]{8}$/', $uuid) === 1 ? $uuid : null;
    }

    /**
     * Generates a new UUID and sets the client cookie.
     * @throws \Exception If the cookie could not be set.
     * @return string The new UUID.
     */
    private static function newUuidAndSetCookie(): string
    {
        $data = \random_bytes(16);
        $data[6] = \chr(\ord($data[6]) & 0x0f | 0x40);
        $data[8] = \chr(\ord($data[8]) & 0x3f | 0x80);
        $uuid = \vsprintf('%s%s-%s-%s-%s-%s%s%s', \str_split(\bin2hex($data), 4));
        if (\setcookie(Settings::CLIENT_UUID_COOKIE_NAME, $uuid, \time() + Settings::CLIENT_UUID_COOKIE_LIFETIME, '/') === false) {
            throw new \Exception('set UUID cookie failed');
        }
        return $uuid;
    }

    /**
     * Retrieves the verified Entra user of the client.
     * @return EntraUser|null
     */
    public static function getEntraUser(): ?EntraUser
    {
        if (!self::$entraUserInitialized) {
            $idToken = $_SERVER['HTTP_X_ID_TOKEN'] ?? null;
            self::$entraUser = \is_string($idToken)
                ? self::$entraUser = EntraUser::fromIdToken($idToken)
                : null;
            self::$entraUserInitialized = true;
        }
        return self::$entraUser;
    }

    /**
     * Returns the existing or newly assigned client UUID.
     * @return string The client's UUID.
     */
    public static function getUuid(): string
    {
        return self::$uuid ??= self::getUuidFromCookie() ?? self::newUuidAndSetCookie();
    }
}
