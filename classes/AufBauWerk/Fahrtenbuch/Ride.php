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

class Ride
{
    use PersistedObject;

    // NOTE: The matching is not ideal, but a lot of people often use their private phone,
    //       without being signed in to Entra. To allow corrections later on their PC, we
    //       also match the full name, but only if the ride was logged on a private device.
    public const string IS_CLIENT_CONDITION = '((`ride`.`clientUuid` <=> @clientUuid AND @clientUuid IS NOT NULL) OR (`ride`.`clientEntraId` <=> @clientEntraId AND @clientEntraId IS NOT NULL) OR (`ride`.`clientEntraId` IS NULL AND `ride`.`driverName` <=> @clientEntraName AND @clientEntraName IS NOT NULL))';

    /**
     * Lists all rides for the given vehicle matching the given additional filter.
     * @param Vehicle $vehicle The `Vehicle` whose rides should be returned.
     * @param string|null $additionalFilter An optional parameterless WHERE clause `string`.
     * @return \stdClass The serializable output expected by Bootstrap table.
     */
    private static function internalGet(Vehicle $vehicle, ?string $additionalFilter = null): \stdClass
    {
        $class = new \ReflectionClass(self::class);
        $totalFilter = '`ride`.`vehicleId` = ?';
        if ($additionalFilter !== null) {
            $totalFilter .= " AND ({$additionalFilter})";
        }
        $filter = $totalFilter;
        $params = [$vehicle->id];
        $tableFilterString = Request::getOptionalString('filter');
        if ($tableFilterString !== null) {
            $tableFilter = \json_decode($tableFilterString, associative: true);
            if (\is_array($tableFilter)) {
                foreach ($tableFilter as $name => $value) {
                    if (!\is_string($name) || !\is_string($value)) {
                        continue;
                    }
                    try {
                        $property = $class->getProperty($name);
                    } catch (\ReflectionException) {
                        continue;
                    }
                    if (IgnoreAttribute::isSet($property)) {
                        continue;
                    }
                    $type = $property->getType();
                    if (!($type instanceof \ReflectionNamedType)) {
                        continue;
                    }
                    if (!$type->isBuiltin()) {
                        continue;
                    }
                    $propertySql = CustomSelectAttribute::useTableIfNotSet('ride', $property);
                    switch ($type->getName()) {
                        case 'string':
                            $filter .= " AND 0 < LOCATE(?,{$propertySql})";
                            $params[] = $value;
                            break;
                        case 'bool':
                            $filter .= " AND {$propertySql} = ?";
                            $params[] = \filter_var($value, \FILTER_VALIDATE_BOOL, ['flags' => \FILTER_NULL_ON_FAILURE])
                                ?? Response::badRequest("filter value for {$name} is not an boolean");
                            break;
                        case 'int': {
                                $isLower = LowerBoundAttribute::isSet($property);
                                $isUpper = UpperBoundAttribute::isSet($property);
                                if ($isLower && $isUpper) {
                                    throw new \RuntimeException("{$name} is upper and lower bound");
                                }
                                if ($isLower) {
                                    $operator = '>=';
                                } elseif ($isUpper) {
                                    $operator = '<=';
                                } else {
                                    $operator = '=';
                                }
                                if (DateTimeColumnAttribute::isSet($property)) {
                                    $date = Helpers::parseDateTime('Y-m-d', $value)
                                        ?? Response::badRequest("filter value for {$name} is not a date");
                                    $valueSql = 'FROM_UNIXTIME(?)';
                                    $timestamp = $date->getTimestamp() + Request::getTimeZoneOffset();
                                    if ($isLower || !$isUpper) {
                                        $params[] = $timestamp;
                                    }
                                    if (!$isLower && !$isUpper) {
                                        $operator = 'BETWEEN';
                                        $valueSql = "{$valueSql} AND {$valueSql}";
                                    }
                                    if ($isUpper || !$isLower) {
                                        $params[] = $timestamp + ((23 * 60) + 59) * 60 + 59;
                                    }
                                } else {
                                    $valueSql = '?';
                                    $params[] = \filter_var($value, \FILTER_VALIDATE_INT, ['flags' => \FILTER_NULL_ON_FAILURE])
                                        ?? Response::badRequest("filter value for {$name} is not an integer");
                                }
                                $filter .= " AND {$propertySql} {$operator} {$valueSql}";
                                break;
                            }
                        default:
                            break;
                    }
                }
            }
        }
        $sort = Request::getOptionalString('sort');
        if ($sort !== null) {
            try {
                $property = $class->getProperty($sort);
                $sort = IgnoreAttribute::isSet($property) ? null : CustomSelectAttribute::useTableIfNotSet('ride', $property);
            } catch (\ReflectionException) {
                $sort = null;
            }
        }
        $order = Request::getOptionalString('order');
        $desc = $order === null ? ($sort === null) : (\strcasecmp($order, 'desc') === 0);
        $limit = Request::getOptionalInt('limit', min: 1);
        $query = self::buildQuery(
            where: $filter,
            orderBy: ($sort ?? '`ride`.`id`') . ' ' . ($desc ? 'DESC' : 'ASC'),
            limit: $limit,
            offset: $limit === null ? null : (Request::getOptionalInt('offset', min: 0) ?? 0),
        );
        return (object) [
            'total' => Database::queryInt("SELECT COUNT(*) FROM `ride` WHERE {$filter}", $params),
            'totalNotFiltered' => Database::queryInt("SELECT COUNT(*) FROM `ride` WHERE {$totalFilter}", [$vehicle->id]),
            'rows' => Database::queryObjects(self::class, $query, $params, [$vehicle]),
        ];
    }

    /**
     * Checks if the given signature is valid.
     * @param string $signature The serialized JSON `string` to check.
     * @param-out string|null $error Returns the error `string` if the result is `null`.
     * @phpstan-assert-if-false !null $error
     * @phpstan-assert-if-true null $error
     * @return bool `true` if the signature is valid, `false` otherwise.
     */
    private static function validateSignature(string &$signature, ?string &$error): bool
    {
        $lines = \json_decode($signature, associative: false);
        if (!Helpers::isSignature($lines)) {
            $error = 'signature is invalid';
            return false;
        }
        $length = \array_reduce($lines, fn($sum, $line) => $sum + \count($line), 0);
        if ($length < Settings::SIGNATURE_MIN_LENGTH) {
            $error = 'signature is too simple';
            return false;
        }
        if (Settings::SIGNATURE_MAX_LENGTH < $length) {
            $error = 'signature is too complex';
            return false;
        }
        $signature = \json_encode($lines, flags: \JSON_THROW_ON_ERROR);
        $error = null;
        return true;
    }

    protected static function getTableName(): string
    {
        return 'ride';
    }

    /**
     * Reads a new ride from POST input data.
     * @param Vehicle $vehicle The `Vehicle` that was driven.
     * @return Ride The new `Ride`.
     * @throws \UnexpectedValueException If the remote address is invalid.
     */
    public static function fromPost(Vehicle $vehicle): Ride
    {
        $ride = new Ride($vehicle);
        $class = new \ReflectionClass(self::class);
        foreach ($class->getProperties() as $property) {
            if (!DeserializeAttribute::isSet($property)) {
                continue;
            }
            $propertyName = $property->getName();
            $type = $property->getSettableType();
            if ($type === null) {
                throw new \RuntimeException("{$propertyName} has no type");
            }
            $value = $_POST[$propertyName] ?? null;
            switch (($type instanceof \ReflectionNamedType && $type->isBuiltin()) ? $type->getName() : null) {
                case 'string':
                case '?string':
                    if ($value === null) {
                        if (!$type->allowsNull()) {
                            return Response::badRequest("{$propertyName} is missing");
                        }
                    } else {
                        if (!\is_string($value)) {
                            return Response::badRequest("{$propertyName} is not a string");
                        }
                        $value = \trim($value);
                        if ($value === '') {
                            if (!$type->allowsNull()) {
                                return Response::badRequest("{$propertyName} is empty");
                            }
                            $value = null;
                        }
                    }
                    break;
                case 'int':
                    if (DateTimeColumnAttribute::isSet($property)) {
                        if (!\is_string($value) || ($date = Helpers::parseDateTime('Y-m-d\TH:i', $value)) === null) {
                            return Response::badRequest("{$propertyName} is not a datetime string");
                        }
                        $value = $date->getTimestamp() + Request::getTimeZoneOffset();
                    } else {
                        $value = \filter_var($value, \FILTER_VALIDATE_INT, ['flags' => \FILTER_NULL_ON_FAILURE])
                            ?? Response::badRequest("{$propertyName} is not an integer");
                    }
                    break;
                case 'bool':
                    $value = $value !== null;
                    break;
                default:
                    throw new \RuntimeException("unsupported type {$type} of {$propertyName}");
            }
            $property->setValue($ride, $value);
        }
        $ride->qrCodeScanTime = $vehicle->isLastClient ? $vehicle->lastClientTime : null;
        $ride->clientUuid = Client::getUuid();
        $ride->clientEntraId = Client::getEntraUser()?->id;
        $ride->clientEntraName = Client::getEntraUser()?->name;
        if (
            !\is_string($ipString = $_SERVER['REMOTE_ADDR'] ?? null) ||
            ($ipAddress = \inet_pton($ipString)) === false
        ) {
            throw new \UnexpectedValueException('invalid remote address');
        }
        if (($ipv6Address = \inet_ntop(\str_pad($ipAddress, 16, "\0", \STR_PAD_LEFT))) === false) {
            throw new \RuntimeException('failed to extend remote address to IPv6');
        }
        $ride->remoteAddress = $ipv6Address;
        $ride->created = \time();
        $ride->deleted = null;
        $ride->createdByClient = true;
        return $ride->validate($error) ? $ride : Response::badRequest($error);
    }

    /**
     * Lists all rides for the given vehicle.
     * @param Vehicle $vehicle The `Vehicle` whose rides should be returned.
     * @return \stdClass The serializable output expected by Bootstrap Table.
     */
    public static function getAll(Vehicle $vehicle): \stdClass
    {
        return self::internalGet($vehicle);
    }

    /**
     * Lists all rides of the given vehicle that where created by the current client.
     * @param Vehicle $vehicle The `Vehicle` whose rides should be returned.
     * @return \stdClass The serializable output expected by Bootstrap Table.
     */
    public static function getCreatedByClient(Vehicle $vehicle): \stdClass
    {
        return self::internalGet($vehicle, Ride::IS_CLIENT_CONDITION);
    }

    /**
     * Creates a new `Ride`.
     * @param Vehicle|null $vehicle The driven `Vehicle` if already known.
     * @throws \LogicException If the given `$vehicle` has not yet been stored to database.
     */
    public function __construct(#[IgnoreAttribute] private ?Vehicle $vehicle = null)
    {
        if ($vehicle !== null) {
            $this->vehicleId = $vehicle->id ?? throw new \LogicException('vehicle not persisted');
        }
    }

    public int $vehicleId;

    #[DeserializeAttribute]
    public string $driverName;

    #[DeserializeAttribute]
    #[DateTimeColumnAttribute]
    #[LowerBoundAttribute]
    public int $startTime;

    #[DeserializeAttribute]
    #[DateTimeColumnAttribute]
    #[UpperBoundAttribute]
    public int $endTime;

    #[DeserializeAttribute]
    #[LowerBoundAttribute]
    public int $startOdometer;

    #[DeserializeAttribute]
    #[UpperBoundAttribute]
    public int $endOdometer;

    #[DeserializeAttribute]
    public bool $wasCharged;

    #[DeserializeAttribute]
    public string $route;

    #[DeserializeAttribute]
    public string $reason;

    #[DeserializeAttribute]
    public ?string $note;

    #[DeserializeAttribute]
    public ?string $signature;

    #[DateTimeColumnAttribute]
    public ?int $qrCodeScanTime;

    protected string $clientUuid;

    protected ?string $clientEntraId;

    public ?string $clientEntraName;

    public string $remoteAddress;

    #[DateTimeColumnAttribute]
    #[LowerBoundAttribute]
    public ?int $created;

    #[DateTimeColumnAttribute]
    #[UpperBoundAttribute]
    public ?int $deleted;

    #[CustomSelectAttribute(Ride::IS_CLIENT_CONDITION)]
    public bool $createdByClient;

    #[IgnoreAttribute]
    public bool $canDelete {
        get => $this->deleted === null && $this->getVehicle()->canDeleteRide($this);
    }

    /**
     * Retrieves the driven `Vehicle`.
     * @return Vehicle The driven `Vehicle`.
     * @throws \UnexpectedValueException If no `Vehicle` with the specified ID was found.
     */
    public function getVehicle(): Vehicle
    {
        return $this->vehicle ??= Vehicle::getById($this->vehicleId) ?? throw new \UnexpectedValueException("vehicle {$this->vehicleId} not found");
    }

    /**
     * Checks the ride for semantic errors.
     * @param-out string|null $error Returns the error `string` if the result is `false`.
     * @phpstan-assert-if-true null $error
     * @phpstan-assert-if-false !null $error
     * @return bool `true` if the `Ride` is valid, `false` otherwise.
     */
    public function validate(?string &$error): bool
    {
        if ($this->endTime < $this->startTime) {
            $error = 'time span invalid';
            return false;
        }
        if ($this->startTime + $this->getVehicle()->maxBacklogPeriod < \time()) {
            $error = 'startTime is out of backlog period';
            return false;
        }
        if (\time() < $this->endTime) {
            $error = 'endTime is in future';
            return false;
        }
        if ($this->endOdometer < $this->startOdometer) {
            $error = 'odometer span invalid';
            return false;
        }
        // NOTE: Signature are only allowed iff the user is on a private phone.
        //       Otherwise an Entra sign-in is required.
        if ($this->getVehicle()->canSignRides || $this->getVehicle()->canManageRides) {
            if ($this->signature !== null) {
                $error = 'signature not allowed';
                return false;
            }
        } else {
            if ($this->signature === null) {
                $error = 'signature is missing';
                return false;
            }
            if (!self::validateSignature($this->signature, $error)) {
                return false;
            }
        }
        if ($this->clientEntraId !== null && !$this->getVehicle()->canManageRides && $this->clientEntraName !== $this->driverName) {
            $error = "driverName is not '{$this->clientEntraName}'";
            return false;
        }
        $error = null;
        return true;
    }
}
