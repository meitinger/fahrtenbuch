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

class Helpers
{
    /**
     * Checks if the given value is an integer string.
     * @param string $value The `string` to check.
     * @return bool `true` if the `$value` is a `string` that can be cast to `int`, `false` otherwise.
     */
    public static function is_integer(string $value): bool
    {
        return \preg_match('/^-?\d+$/', $value) === 1;
    }

    /**
     * Checks if the given value is a string list.
     * @param mixed $value
     * @phpstan-assert-if-true string[] $value
     * @return bool `true` if the `$value` is an `array` of `string`, `false` otherwise.
     */
    public static function is_string_array(mixed $value): bool
    {
        return \is_array($value) && \array_is_list($value) && \array_all($value, fn($value) => \is_string($value));
    }

    /**
     * Checks if the given value is a signature.
     * @param mixed $value
     * @phpstan-assert-if-true array{float|int,float|int}[][] $value
     * @return bool `true` if the `$value` is a signature, `false` otherwise.
     */
    public static function is_signature(mixed $value): bool
    {
        return (
            \is_array($value) &&
            \array_is_list($value) &&
            \array_all(
                $value,
                fn($line) => (
                    \is_array($line) &&
                    \array_is_list($line) &&
                    0 < \count($line) &&
                    \array_all(
                        $line,
                        fn($point) => (
                            \is_array($point) &&
                            \array_is_list($point) &&
                            \count($point) === 2 &&
                            \array_all(
                                $point,
                                fn($coord) => (
                                    (\is_float($coord) || \is_int($coord)) &&
                                    0 <= $coord &&
                                    $coord <= 1
                                )
                            )
                        )
                    )
                )
            )
        );
    }
}
