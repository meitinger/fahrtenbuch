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

class Database
{
    private static ?\mysqli $instance = null;

    /**
     * Ensures there are no more rows in the given `\mysqli_result`.
     * @param \mysqli_result $result The result set to check.
     * @throws \mysqli_sql_exception If a SQL function failed.
     * @throws \UnexpectedValueException If additional rows have been returned.
     * @return void
     */
    private static function ensureEndOfResult(\mysqli_result $result): void
    {
        $row = $result->fetch_row();
        self::ensureSuccess($row);
        if ($row !== null) {
            throw new \UnexpectedValueException('additional rows returned');
        }
    }

    /**
     * Ensures the return value of a SQL function is not an error.
     * @param mixed $value The return value of a SQL function
     * @phpstan-assert !false $value
     * @throws \mysqli_sql_exception If the SQL function returned `false`.
     * @return void
     */
    private static function ensureSuccess($value): void
    {
        if ($value === false) {
            throw new \mysqli_sql_exception(self::getInstance()->error, self::getInstance()->errno);
        }
    }

    /**
     * Returns the database.
     * @return \mysqli The database instance.
     */
    private static function getInstance(): \mysqli
    {
        return self::$instance ??= self::newInstance();
    }

    /**
     * Creates a new database session.
     * @throws \mysqli_sql_exception If initializing the session failed.
     * @return \mysqli The new database instance.
     */
    private static function newInstance(): \mysqli
    {
        $instance = new \mysqli(Settings::DATABASE_HOSTNAME, Settings::DATABASE_USERNAME, Settings::DATABASE_PASSWORD, Settings::DATABASE_DBNAME);
        if ($instance->execute_query('SET @clientUuid = ?, @clientEntraId = ?, @clientEntraName = ?', [Client::getUuid(), Client::getEntraUser()?->id, Client::getEntraUser()?->name]) !== true) {
            throw new \mysqli_sql_exception($instance->error, $instance->errno);
        }
        return $instance;
    }

    /**
     * Prepares, binds parameters, and executes a SQL statement that returns a single value.
     * @param string $query The query, as a `string`.
     * @param mixed[]|null $params An optional list `array` with as many elements as there are bound parameters in the SQL statement being executed.
     * @throws \mysqli_sql_exception If a SQL function failed.
     * @throws \UnexpectedValueException If multiple rows or columns have been returned.
     * @return mixed Returns the value or `null` if there are no rows in the result set.
     */
    private static function queryValue(string $query, ?array $params = null): mixed
    {
        $result = self::query($query, $params);
        $row = $result->fetch_array(MYSQLI_NUM);
        self::ensureSuccess($row);
        self::ensureEndOfResult($result);
        if ($row === null) {
            return null;
        }
        switch (\count($row)) {
            case 0:
                return null;
            case 1:
                return $row[0];
            default:
                throw new \UnexpectedValueException('multiple columns returned');
        }
    }

    /**
     * Prepares, binds parameters, and executes a SQL statement that returns a multiple single values.
     * @param string $query The query, as a `string`.
     * @param mixed[]|null $params An optional list `array` with as many elements as there are bound parameters in the SQL statement being executed.
     * @throws \mysqli_sql_exception If a SQL function failed.
     * @throws \UnexpectedValueException If columns have been returned.
     * @return mixed[] Returns the value as `list`.
     */
    private static function queryArray(string $query, ?array $params = null): array
    {
        $result = self::query($query, $params);
        $array = [];
        while (true) {
            $row = $result->fetch_array(MYSQLI_NUM);
            self::ensureSuccess($row);
            if ($row === null) {
                return $array;
            }
            switch (\count($row)) {
                case 0:
                    break;
                case 1:
                    $array[] = $row[0];
                    break;
                default:
                    throw new \UnexpectedValueException('multiple columns returned');
            }
        }
    }

    /**
     * Prepares, binds parameters, and executes non-query SQL statement.
     * @param string $query The query, as a `string`.
     * @param mixed[]|null $params An optional list `array` with as many elements as there are bound parameters in the SQL statement being executed.
     * @throws \mysqli_sql_exception If a SQL function failed.
     * @throws \UnexpectedValueException If the query was a SELECT.
     * @return int The number of affected rows.
     */
    public static function nonQuery(string $query, ?array $params = null): int
    {
        $result = self::getInstance()->execute_query($query, $params);
        self::ensureSuccess($result);
        if ($result !== true) {
            throw new \UnexpectedValueException('invalid query type');
        }
        return (int)self::getInstance()->affected_rows;
    }


    /**
     * Prepares, binds parameters, and executes SQL statement that returns something.
     * @param string $query The query, as a `string`.
     * @param mixed[]|null $params An optional list `array` with as many elements as there are bound parameters in the SQL statement being executed.
     * @throws \mysqli_sql_exception If the SQL function returned `false`.
     * @throws \UnexpectedValueException If the query was not a SELECT.
     * @return \mysqli_result The result set.
     */
    public static function query(string $query, ?array $params = null): \mysqli_result
    {
        $result = self::getInstance()->execute_query($query, $params);
        self::ensureSuccess($result);
        if ($result === true) {
            throw new \UnexpectedValueException('invalid query type');
        }
        return $result;
    }

    /**
     * Prepares, binds parameters, and executes a SQL statement that returns a single `int` value.
     * @param string $query The query, as a `string`.
     * @param mixed[]|null $params An optional list `array` with as many elements as there are bound parameters in the SQL statement being executed.
     * @throws \mysqli_sql_exception If a SQL function failed.
     * @throws \UnexpectedValueException If multiple rows or columns have been returned or the value is not an `int`.
     * @return int|null Returns the `int` value, `null` if there are no rows in the result set.
     */
    public static function queryInt(string $query, ?array $params = null): ?int
    {
        $value = self::queryValue($query, $params);
        if ($value === null || \is_int($value)) {
            return $value;
        }
        if (!\is_string($value) || !Helpers::is_integer($value)) {
            throw new \UnexpectedValueException('int expected');
        }
        return (int)$value;
    }

    /**
     * Prepares, binds parameters, and executes a SQL statement and deserializes the result into an object.
     * @template T of object
     * @param class-string<T> $className The name of the class to instantiate, set the properties of and return.
     * @param string $query The query, as a `string`.
     * @param mixed[]|null $params An optional list `array` with as many elements as there are bound parameters in the SQL statement being executed.
     * @param mixed[]|null $constructorArgs An optional `array` of parameters to pass to the constructor for `class` objects.
     * @throws \mysqli_sql_exception If a SQL function failed.
     * @throws \UnexpectedValueException If multiple objects have been returned.
     * @return T|null Returns an object representing the fetched row, where each property represents the name of the result set's column, `null` if there are no more rows in the result set.
     */
    public static function queryObject(string $className, string $query, ?array $params = null, ?array $constructorArgs = null): ?object
    {
        $result = self::query($query, $params);
        $obj = $result->fetch_object($className, $constructorArgs ?? []);
        self::ensureSuccess($obj);
        self::ensureEndOfResult($result);
        return $obj;
    }

    /**
     * Prepares, binds parameters, and executes a SQL statement and deserializes the result into an objects.
     * @template T of object
     * @param class-string<T> $className The name of the class to instantiate, set the properties of and return.
     * @param string $query The query, as a `string`.
     * @param mixed[]|null $params An optional list `array` with as many elements as there are bound parameters in the SQL statement being executed.
     * @param mixed[]|null $constructorArgs An optional `array` of parameters to pass to the constructor for `class` objects.
     * @throws \mysqli_sql_exception If a SQL function failed.
     * @return T[] Returns an `array` of objects representing the fetched rows, where each property represents the name of the result set's column.
     */
    public static function queryObjects(string $className, string $query, ?array $params = null, ?array $constructorArgs = null): array
    {
        $result = self::query($query, $params);
        /** @var T[] */
        $objs = [];
        while (true) {
            $obj = $result->fetch_object($className, $constructorArgs ?? []);
            self::ensureSuccess($obj);
            if ($obj === null) {
                return $objs;
            }
            $objs[] = $obj;
        }
    }

    /**
     * Prepares, binds parameters, and executes a SQL statement that returns a single `string` value.
     * @param string $query The query, as a `string`.
     * @param mixed[]|null $params An optional list `array` with as many elements as there are bound parameters in the SQL statement being executed.
     * @throws \mysqli_sql_exception If a SQL function failed.
     * @throws \UnexpectedValueException If multiple rows or columns have been returned or the value is not a `string`.
     * @return string|null Returns the `string` value, `null` if there are no rows in the result set.
     */
    public static function queryString(string $query, ?array $params = null): ?string
    {
        $value = self::queryValue($query, $params);
        if ($value !== null && !\is_string($value)) {
            throw new \UnexpectedValueException('string expected');
        }
        return $value;
    }

    /**
     * Prepares, binds parameters, and executes a SQL statement that returns a list of `string` values.
     * @param string $query The query, as a `string`.
     * @param mixed[]|null $params An optional list `array` with as many elements as there are bound parameters in the SQL statement being executed.
     * @throws \mysqli_sql_exception If a SQL function failed.
     * @throws \UnexpectedValueException If multiple columns have been returned or the value is not a `string`.
     * @return string[] Returns the `array` of `string`.
     */
    public static function queryStrings(string $query, ?array $params = null): array
    {
        $array = self::queryArray($query, $params);
        if (!Helpers::is_string_array($array)) {
            throw new \UnexpectedValueException('string expected');
        }
        return $array;
    }
}
