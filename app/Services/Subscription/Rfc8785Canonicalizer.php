<?php

namespace App\Services\Subscription;

use InvalidArgumentException;
use stdClass;

/**
 * Deterministic RFC 8785 (JSON Canonicalization Scheme — JCS) serializer.
 * Produces UTF-8 JSON byte-for-byte compatible with the Node.js `canonicalize` package.
 */
class Rfc8785Canonicalizer
{
    public function canonicalize(mixed $value): string
    {
        if ($value === null) {
            return 'null';
        }

        if (is_bool($value)) {
            return $value ? 'true' : 'false';
        }

        if (is_int($value)) {
            return (string) $value;
        }

        if (is_float($value)) {
            if (!is_finite($value)) {
                throw new InvalidArgumentException('Non-finite numbers are not allowed in RFC 8785 JCS.');
            }
            if ($value == 0.0) {
                return '0';
            }

            return json_encode($value, JSON_THROW_ON_ERROR);
        }

        if (is_string($value)) {
            return json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        }

        if ($value instanceof stdClass) {
            return $this->canonicalizeObject(get_object_vars($value));
        }

        if (is_array($value)) {
            if (array_is_list($value)) {
                $items = array_map(fn (mixed $item) => $this->canonicalize($item), $value);

                return '[' . implode(',', $items) . ']';
            }

            return $this->canonicalizeObject($value);
        }

        if (is_object($value)) {
            return $this->canonicalizeObject(get_object_vars($value));
        }

        throw new InvalidArgumentException('Unsupported value type for RFC 8785 JCS canonicalization.');
    }

    /**
     * @param  array<string|int, mixed>  $properties
     */
    private function canonicalizeObject(array $properties): string
    {
        $keys = array_map(static fn (string|int $key): string => (string) $key, array_keys($properties));

        // RFC 8785 Section 3.2.3: Sort property names by UTF-16 code units
        usort($keys, static function (string $a, string $b): int {
            $aUtf16 = mb_convert_encoding($a, 'UTF-16BE', 'UTF-8');
            $bUtf16 = mb_convert_encoding($b, 'UTF-16BE', 'UTF-8');

            return strcmp($aUtf16, $bUtf16);
        });

        $pairs = [];
        foreach ($keys as $key) {
            $encodedKey = json_encode($key, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
            $pairs[] = $encodedKey . ':' . $this->canonicalize($properties[$key]);
        }

        return '{' . implode(',', $pairs) . '}';
    }
}
