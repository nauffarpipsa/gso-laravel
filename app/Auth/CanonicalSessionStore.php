<?php

namespace App\Auth;

final class CanonicalSessionStore
{
    public const SESSION_KEY = 'gso.canonical';

    public const LAST_ACTIVITY_KEY = 'gso.last_activity';

    public const COMPANY_KEY = 'gso.company_id';

    public function put(CanonicalSession $session, ?string $companyId = null): void
    {
        session()->regenerate(true);
        session()->put(self::SESSION_KEY, $session->toArray());
        session()->put(self::LAST_ACTIVITY_KEY, now()->getTimestamp());
        if ($companyId !== null && $companyId !== '') {
            session()->put(self::COMPANY_KEY, $companyId);
        }
    }

    public function get(): ?CanonicalSession
    {
        $raw = session()->get(self::SESSION_KEY);
        if (! is_array($raw) || ($raw['userName'] ?? '') === '') {
            return null;
        }

        return CanonicalSession::fromArray($raw);
    }

    public function forget(): void
    {
        session()->forget([self::SESSION_KEY, self::LAST_ACTIVITY_KEY, self::COMPANY_KEY]);
        session()->invalidate();
        session()->regenerateToken();
    }

    public function touch(): void
    {
        session()->put(self::LAST_ACTIVITY_KEY, now()->getTimestamp());
    }

    public function lastActivity(): ?int
    {
        $value = session()->get(self::LAST_ACTIVITY_KEY);
        if (is_int($value)) {
            return $value;
        }
        if (is_numeric($value)) {
            return (int) $value;
        }

        return null;
    }
}
