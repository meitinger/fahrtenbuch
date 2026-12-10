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

class EntraUser
{
    /** @var array<string,\Firebase\JWT\Key>|null */
    private static ?array $keySet = null;

    /**
     * Retrieves the tenant key set either from cache or Microsoft.
     * @return array<string,\Firebase\JWT\Key>
     */
    private static function getKeySet(): array
    {
        return self::$keySet ??= self::readKeySetFromCache() ?? self::fetchKeySetFromMicrosoftAndWriteCache();
    }

    /**
     * Retrieves the tenant key set from Microsoft and updates the cache.
     * @return array<string,\Firebase\JWT\Key> The key set.
     */
    private static function fetchKeySetFromMicrosoftAndWriteCache(): array
    {
        $content = \file_get_contents('https://login.microsoftonline.com/' . Settings::ENTRA_TENANT_ID . '/discovery/v2.0/keys');
        if ($content === false) {
            throw new \RuntimeException('failed to get the key set file');
        }
        $jwks = \json_decode($content, associative: true, flags: \JSON_THROW_ON_ERROR);
        if (!\is_array($jwks)) {
            throw new \RuntimeException('key set file does not contain array');
        }
        $result = \Firebase\JWT\JWK::parseKeySet($jwks, 'RS256');
        try {
            \file_put_contents(Settings::ENTRA_KEYSET_CACHE_FILE, $content);
        } catch (\Throwable $ex) {
            Error::logException($ex);
        }
        return $result;
    }

    /**
     * Retrieves the tenant key set from the cache.
     * @return array<string,\Firebase\JWT\Key>|null The key set or `null` on failure or cache timeout.
     */
    private static function readKeySetFromCache(): ?array
    {
        try {
            if (!\file_exists(Settings::ENTRA_KEYSET_CACHE_FILE)) {
                return null;
            }
            $ctime = \filectime(Settings::ENTRA_KEYSET_CACHE_FILE);
            if ($ctime === false) {
                throw new \RuntimeException('failed to get cache time');
            }
            if (($ctime + Settings::ENTRA_KEYSET_CACHE_LIFETIME) < \time()) {
                return null;
            }
            $content = \file_get_contents(Settings::ENTRA_KEYSET_CACHE_FILE);
            if ($content === false) {
                throw new \RuntimeException('failed to get cache content');
            }
            $jwks = \json_decode($content, associative: true, flags: \JSON_THROW_ON_ERROR);
            if (!\is_array($jwks)) {
                throw new \UnexpectedValueException('cache contains invalid data');
            }
            return \Firebase\JWT\JWK::parseKeySet($jwks, 'RS256');
        } catch (\Throwable $ex) {
            Error::logException($ex);
            return null;
        }
    }

    /**
     * Parses the given ID token and returns the contained user information.
     * @param string $idToken The user's ID token `string`.
     * @return EntraUser|null The user information or `null` if the token is invalid.
     */
    public static function fromIdToken(string $idToken): ?EntraUser
    {
        $keySet = self::getKeySet();
        try {
            $token = \Firebase\JWT\JWT::decode($idToken, $keySet);
        } catch (\UnexpectedValueException) {
            return null;
        }
        if ($token->iss !== 'https://login.microsoftonline.com/' . Settings::ENTRA_TENANT_ID . '/v2.0') {
            return null;
        }
        if ($token->aud !== Settings::ENTRA_CLIENT_ID) {
            return null;
        }
        $id = $token->oid ?? null;
        if (!\is_string($id) || $id === '') {
            return null;
        }
        $name = $token->name ?? null;
        if (!\is_string($name) || $name === '') {
            return null;
        }
        $roles = $token->roles ?? [];
        if (!Helpers::isStringArray($roles)) {
            return null;
        }
        return new EntraUser($id, $name, $roles);
    }

    /**
     * Creates a new Entra user object.
     * @param string $id The user Entra ID.
     * @param string $name The user's display name.
     * @param string[] $roles The roles the user belongs to.
     */
    private function __construct(public readonly string $id, public readonly string $name, private readonly array $roles) {}

    /**
     * Indicates whether the user is in the given role.
     * @param string $name The name of the role.
     * @param string $department The optional department.
     * @return bool `true` if the user is in the given role, `false` otherwise.
     */
    public function isInRole(string $name, ?string $department = null): bool
    {
        return \in_array($name, $this->roles, strict: true) || ($department !== null && \in_array("{$name}.{$department}", haystack: $this->roles, strict: true));
    }
}
