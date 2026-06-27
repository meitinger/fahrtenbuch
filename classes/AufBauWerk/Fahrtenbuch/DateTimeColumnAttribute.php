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

#[\Attribute(\Attribute::TARGET_PROPERTY)]
class DateTimeColumnAttribute
{
    use AttributeMixin;

    /**
     * Wraps the query with `FROM_UNIXTIME` if the attribute is set.
     * @param string $query The query `string`.
     * @param \ReflectionProperty $property The property to check.
     * @return string The wrapped or unmodified `$query`.
     */
    public static function fromTimestampIfSet(string $query, \ReflectionProperty $property): string
    {
        return self::isSet($property) ? "FROM_UNIXTIME({$query})" : $query;
    }

    /**
     * Wraps the query with `UNIX_TIMESTAMP` if the attribute is set.
     * @param string $query The query `string`.
     * @param \ReflectionProperty $property The property to check.
     * @return string The wrapped or unmodified `$query`.
     */
    public static function toTimestampIfSet(string $query, \ReflectionProperty $property): string
    {
        return self::isSet($property) ? "UNIX_TIMESTAMP({$query})" : $query;
    }
}
