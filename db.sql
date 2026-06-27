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

CREATE TABLE `vehicle` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `uuid` uuid NOT NULL,
  `name` varchar(100) NOT NULL,
  `plate` varchar(20) NOT NULL,
  `type` enum('car','bicycle','airplane') NOT NULL,
  `department` varchar(100) NOT NULL,
  `clientAccessPeriod` int(10) unsigned NOT NULL,
  `hardDeletionPeriod` int(10) unsigned NOT NULL,
  `softDeletionPeriod` int(10) unsigned NOT NULL,
  `maxBacklogPeriod` int(10) unsigned NOT NULL,
  `lastClientUuid` uuid DEFAULT NULL,
  `lastClientTime` datetime DEFAULT NULL,
  `created` datetime NOT NULL DEFAULT current_timestamp(),
  `updated` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  `deleted` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `name` (`name`)
);

CREATE TABLE `ride` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `vehicleId` int(10) unsigned NOT NULL,
  `driverName` varchar(200) NOT NULL,
  `startTime` datetime NOT NULL,
  `endTime` datetime NOT NULL,
  `startOdometer` int(10) unsigned NOT NULL,
  `endOdometer` int(10) unsigned NOT NULL,
  `wasCharged` tinyint(1) NOT NULL,
  `route` varchar(400) NOT NULL,
  `reason` varchar(100) NOT NULL,
  `note` text DEFAULT NULL,
  `signature` json DEFAULT NULL,
  `qrCodeScanTime` datetime DEFAULT NULL,
  `clientUuid` uuid NOT NULL,
  `clientEntraId` varchar(255) DEFAULT NULL,
  `clientEntraName` varchar(255) DEFAULT NULL,
  `remoteAddress` inet6 NOT NULL,
  `created` datetime NOT NULL DEFAULT current_timestamp(),
  `deleted` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `vehicleId` (`vehicleId`),
  CONSTRAINT `fk_ride_vehicle` FOREIGN KEY (`vehicleId`) REFERENCES `vehicle` (`id`),
  CONSTRAINT `check_ride` CHECK (`startOdometer` <= `endOdometer` and `startTime` <= `endTime` and (`signature` is not null or `clientEntraId` is not null) and (`clientEntraName` is null and `clientEntraId` is null or `clientEntraName` is not null and `clientEntraId` is not null))
);
