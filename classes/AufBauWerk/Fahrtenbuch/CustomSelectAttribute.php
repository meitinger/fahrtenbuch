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
class CustomSelectAttribute
{
    use AttributeMixin;

    /**
     * Returns either the custom query or the table column with the same name as the given property.
     * @param string $tableName The name of `property`'s table.
     * @param \ReflectionProperty $property The property to query.
     * @return string The query `string` for the column.
     */
    public static function useTableIfNotSet(string $tableName, \ReflectionProperty $property): string
    {
        $attributes = $property->getAttributes(self::class);
        return 0 < \count($attributes)
            ? $attributes[0]->newInstance()->query
            : "`{$tableName}`.`{$property->getName()}`";
    }

    /**
     * Creates a new custom `SELECT` query attribute.
     * @param string $query The query `string`.
     */
    public function __construct(public readonly string $query) {}
}
