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

require_once __DIR__ . '/common.php';

use AufBauWerk\Fahrtenbuch\Database;
use AufBauWerk\Fahrtenbuch\Request;
use AufBauWerk\Fahrtenbuch\Response;
use AufBauWerk\Fahrtenbuch\Ride;
use AufBauWerk\Fahrtenbuch\Vehicle;

switch (Request::getString('action')) {
    case 'allrides': {
            Request::ensureMethodIsGet();
            $vehicle = Request::getVehicle();
            return $vehicle->canManageRides
                ? Response::ok(Ride::getAll($vehicle))
                : Response::forbiddenOrUnauthorized();
        }
    case 'myinputs': {
            Request::ensureMethodIsGet();
            $vehicle = Request::getVehicle();
            return Response::ok([
                'routes' => Database::queryStrings('SELECT DISTINCT `route` FROM `ride` WHERE 0 < LENGTH(`route`) AND `vehicleId` = ? AND ' . Ride::IS_CLIENT_CONDITION, [$vehicle->id]),
                'reasons' => Database::queryStrings('SELECT DISTINCT `reason` FROM `ride` WHERE 0 < LENGTH(`reason`) AND `vehicleId` = ? AND ' . Ride::IS_CLIENT_CONDITION, [$vehicle->id])
            ]);
        }
    case 'myrides': {
            Request::ensureMethodIsGet();
            return Response::ok(Ride::getCreatedByClient(Request::getVehicle()));
        }
    case 'ride': {
            switch ($_SERVER['REQUEST_METHOD']) {
                case 'POST': {
                        $vehicle = Request::getVehicle();
                        if (!$vehicle->canCreateRide) {
                            return Response::forbiddenOrUnauthorized();
                        }
                        Ride::fromPost($vehicle)->insert();
                        return Response::ok();
                    }
                case 'DELETE': {
                        $ride = Ride::getById(Request::getInt('id')) ?? Response::notFound();
                        if (!$ride->getVehicle()->canDeleteRide($ride, $hard)) {
                            return Response::forbiddenOrUnauthorized();
                        }
                        $ride->delete($hard);
                        return Response::ok();
                    }
                default:
                    return Response::methodNotAllowed();
            }
        }
    case 'vehicles': {
            Request::ensureMethodIsGet();
            return Response::ok(array_values(array_filter(
                Vehicle::getAllActive(),
                fn($vehicle) => $vehicle->isAccessible()
            )));
        }
    default:
        return Response::badRequest('unknown action');
}
