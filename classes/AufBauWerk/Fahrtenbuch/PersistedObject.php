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

trait PersistedObject
{
    /**
     * Returns an additional `JOIN` clause.
     * @return string SQL `JOIN` query or an empty `string`.
     */
    protected static function getJoinQuery(): string
    {
        return '';
    }

    /**
     * Returns the name of SQL table storing the underlying object data.
     * @return string The table name.
     */
    abstract protected static function getTableName(): string;

    /**
     * Builds a SELECT query based on the properties of the class with the given name.
     * @param string|null $where An optional WHERE clause to append to the query.
     * @param string|null $orderBy An optional ORDER BY clause to append to the query.
     * @param int|null $limit An optional LIMIT value to append to the query.
     * @param int|null $offset An optional OFFSET value to append to the query.
     * @return string The SELECT query.
     */
    protected static function buildQuery(?string $where = null, ?string $orderBy = null, ?int $limit = null, ?int $offset = null): string
    {
        $tableName = self::getTableName();
        $class = new \ReflectionClass(self::class);
        /** @var string[] */
        $columns = [];
        foreach ($class->getProperties() as $property) {
            if (IgnoreAttribute::isSet($property)) {
                continue;
            }
            $columns[] = DateTimeColumnAttribute::toTimestampIfSet(
                CustomSelectAttribute::useTableIfNotSet($tableName, $property),
                $property
            ) . " AS `{$property->getName()}`";
        }
        $query = 'SELECT ' . \implode(', ', $columns) . " FROM `{$tableName}` " . self::getJoinQuery();
        if ($where !== null) {
            $query .= " WHERE {$where}";
        }
        if ($orderBy !== null) {
            $query .= " ORDER BY {$orderBy}";
        }
        if ($limit !== null || $offset !== null) {
            if ($limit === null || $offset === null) {
                throw new \InvalidArgumentException('limit and offset must both be set');
            }
            if ($limit < 1) {
                throw new \InvalidArgumentException('limit out of range');
            }
            if ($offset < 0) {
                throw new \InvalidArgumentException('offset out of range');
            }
            $query .= " LIMIT {$limit} OFFSET {$offset}";
        }
        return $query;
    }

    /**
     * Fetches the object with the given ID.
     * @return self|null The matching object or `null` if no object with the given ID exists.
     */
    public static function getById(int $id): ?self
    {
        return Database::queryObject(self::class, self::buildQuery('`' . self::getTableName() . '`.`id` = ?'), [$id]);
    }

    public ?int $id = null;

    /**
     * Deletes the object, either entirely from the database or sets the deleted time.
     * @param bool $hard `true` if the object should be deleted entirely, `false` to set the deleted time.
     * @throws \LogicException If the object has not been inserted into the database yet.
     * @return bool `true` on success, `false` if the object has already been deleted.
     */
    public function delete(bool $hard): bool
    {
        if ($this->id === null) {
            throw new \LogicException('object not persisted');
        }
        $tableName = self::getTableName();
        return 0 < Database::nonQuery(
            $hard
                ? "DELETE FROM `{$tableName}` WHERE `id` = ? AND `deleted` IS NULL"
                : "UPDATE `{$tableName}` SET `deleted` = NOW() WHERE `id` = ? AND `deleted` IS NULL",
            [$this->id]
        );
    }

    /**
     * Inserts the object into the database.
     * @throws \LogicException If the object has already been persisted
     * @throws \UnexpectedValueException The response from the database was invalid.
     * @return int The ID of the inserted object.
     */
    public function insert(): int
    {
        if ($this->id !== null) {
            throw new \LogicException('object already persisted');
        }
        /** @var string[] */
        $columns = [];
        /** @var mixed[] */
        $values = [];
        $class = new \ReflectionClass(self::class);
        foreach ($class->getProperties() as $property) {
            if (IgnoreAttribute::isSet($property) || CustomSelectAttribute::isSet($property)) {
                continue;
            }
            $propertyName = $property->getName();
            if ($propertyName === 'id') {
                continue;
            }
            $columns[] = "`{$propertyName}` = " . DateTimeColumnAttribute::fromTimestampIfSet('?', $property);
            $values[] = $property->getValue($this);
        }
        $query = \implode(', ', $columns);
        $tableName = self::getTableName();
        $query = "INSERT INTO `{$tableName}` SET {$query}";
        if (Database::nonQuery($query, $values) === 0) {
            throw new \UnexpectedValueException('no rows have been inserted');
        }
        return $this->id = Database::queryInt('SELECT LAST_INSERT_ID()') ?? throw new \UnexpectedValueException('LAST_INSERT_ID not returned');
    }
}
