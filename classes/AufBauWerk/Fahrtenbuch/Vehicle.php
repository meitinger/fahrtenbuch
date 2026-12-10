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

class Vehicle
{
    use PersistedObject;

    protected static function getJoinQuery(): string
    {
        // NOTE: We purposely take the last inserted ride as the last ride.
        //       MAX(...) might otherwise always return one erroneous ride.
        return
            ' LEFT JOIN (
                SELECT *, ROW_NUMBER() OVER (PARTITION BY `vehicleId` ORDER BY `id` DESC) as `rowNumber`
                FROM `ride`
                WHERE `deleted` IS NULL
            ) AS `lastRide` ON `vehicle`.`id` = `lastRide`.`vehicleId` AND `lastRide`.`rowNumber` = 1';
    }

    protected static function getTableName(): string
    {
        return 'vehicle';
    }

    /**
     * Fetches the vehicle with the given ID.
     * @return self|null The matching `Vehicle` or `null` if no vehicle with the given ID exists or the vehicle was deleted.
     */
    public static function getActiveById(int $id): ?self
    {
        return Database::queryObject(self::class, self::buildQuery(where: '`vehicle`.`id` = ? AND `vehicle`.`deleted` IS NULL'), [$id]);
    }

    /**
     * Queries all vehicles that are not deleted.
     * @return Vehicle[] An `array` of `Vehicle`.
     */
    public static function getAllActive(): array
    {
        return Database::queryObjects(self::class, self::buildQuery(where: '`vehicle`.`deleted` IS NULL', orderBy: '`vehicle`.`name`'));
    }

    /**
     * Updates the database after a QR code was scanned.
     * @param string $uuid The UUID of a `Vehicle`.
     * @return bool `true` on success, `false` if the `Vehicle` does not exist.
     */
    public static function scanQRCode(string $uuid): bool
    {
        $vehicleId = Database::queryInt('SELECT `id` FROM `vehicle` WHERE `uuid` = ? AND `deleted` IS NULL', [$uuid]);
        if ($vehicleId === null) {
            return false;
        }
        Database::nonQuery('UPDATE `vehicle` SET `lastClientUuid` = NULL, `lastClientTime` = NULL WHERE `lastClientUuid` = @clientUuid AND `deleted` IS NULL');
        Database::nonQuery('UPDATE `vehicle` SET `lastClientUuid` = @clientUuid, `lastClientTime` = NOW() WHERE `id` = ? AND `deleted` IS NULL', [$vehicleId]);
        return true;
    }

    protected string $uuid;

    public string $name;

    public string $plate;

    public string $type;

    public string $department;

    protected int $clientAccessPeriod;

    protected int $hardDeletionPeriod;

    protected int $softDeletionPeriod;

    public int $maxBacklogPeriod;

    #[DateTimeColumnAttribute]
    public ?int $lastClientTime;

    // NOTE: (Soft) deleted rides also count.
    #[CustomSelectAttribute('EXISTS (SELECT * FROM `ride` WHERE `ride`.`vehicleId` = `vehicle`.`id` AND ' . Ride::IS_CLIENT_CONDITION . ')')]
    public bool $hasRides;

    #[CustomSelectAttribute('(`vehicle`.`lastClientUuid` <=> @clientUuid AND @clientUuid IS NOT NULL)')]
    public bool $isLastClient;

    #[CustomSelectAttribute('`lastRide`.`driverName`')]
    public ?string $lastDriverName;

    #[CustomSelectAttribute('`lastRide`.`endTime`')]
    #[DateTimeColumnAttribute]
    public ?int $lastRideTime;

    #[CustomSelectAttribute('`lastRide`.`endOdometer`')]
    public ?int $lastOdometer;

    #[CustomSelectAttribute('`lastRide`.`note`')]
    public ?string $lastNote;

    #[IgnoreAttribute]
    public bool $canCreateRide {
        get => ($this->isLastClient && \time() <= ($this->lastClientTime + $this->clientAccessPeriod))
            || $this->canSignRides
            || $this->canManageRides;
    }

    #[IgnoreAttribute]
    public bool $canSignRides {
        get => Client::getEntraUser()?->isInRole('Sign', $this->department) ?? false;
    }

    #[IgnoreAttribute]
    public bool $canManageRides {
        get => Client::getEntraUser()?->isInRole('Manage', $this->department) ?? false;
    }

    #[IgnoreAttribute]
    public ?string $qrCodeHref {
        get => $this->canManageRides ? (Settings::BASE_URL . "/qrcode.php?vehicle={$this->uuid}") : null;
    }

    /**
     * Indicates whether the client can delete the given `Ride`.
     * @param Ride $ride The `Ride` to check.
     * @param-out bool $hard Returns `true` if the `Ride` can be deleted entirely, `false` otherwise.
     * @return bool `true` if the `Ride` can be deleted, `false` otherwise.
     */
    public function canDeleteRide(Ride $ride, mixed &$hard = null): bool
    {
        if ($ride->created !== null && \time() <= $ride->created + $this->softDeletionPeriod) {
            if ($ride->createdByClient) {
                $hard = \time() <= $ride->created + $this->hardDeletionPeriod;
                return true;
            }
            if ($this->canManageRides) {
                $hard = false;
                return true;
            }
        }
        $hard = false;
        return false;
    }

    /**
     * Indicates whether the vehicle is accessible to the current client.
     * @return bool `true` if the `Vehicle` is accessible, `false` otherwise.
     */
    public function isAccessible(): bool
    {
        return $this->hasRides || $this->canCreateRide;
    }
}
