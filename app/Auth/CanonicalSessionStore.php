<?php

namespace App\Auth;

use Symfony\Component\HttpFoundation\Cookie;

final class CanonicalSessionStore
{
    public const SESSION_KEY = 'gso.canonical';

    public const LAST_ACTIVITY_KEY = 'gso.last_activity';

    public const COMPANY_KEY = 'gso.company_id';

    public const IDLE_SECONDS_KEY = 'gso.idle_seconds';

    public const IDLE_COOKIE = 'gso_idle_seconds';

    private const IDLE_COOKIE_MINUTES = 525_600;

    private const IDLE_MIN_SECONDS = 60;

    private const IDLE_MAX_SECONDS = 3_600;

    public function put(CanonicalSession $session, ?string $companyId = null): void
    {
        $idle = $this->idleFromCookie();
        session()->regenerate(true);
        session()->put(self::SESSION_KEY, $session->toArray());
        session()->put(self::LAST_ACTIVITY_KEY, now()->getTimestamp());
        if ($companyId !== null && $companyId !== '') {
            session()->put(self::COMPANY_KEY, $companyId);
        }
        if ($idle !== null) {
            session()->put(self::IDLE_SECONDS_KEY, $idle);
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

    public function replace(CanonicalSession $session): void
    {
        session()->put(self::SESSION_KEY, $session->toArray());
    }

    public function forget(): void
    {
        session()->forget([self::SESSION_KEY, self::LAST_ACTIVITY_KEY, self::COMPANY_KEY, self::IDLE_SECONDS_KEY]);
        session()->invalidate();
        session()->regenerateToken();
    }

    public function touch(): void
    {
        session()->put(self::LAST_ACTIVITY_KEY, now()->getTimestamp());
    }

    public function putIdleSeconds(int $seconds): void
    {
        session()->put(self::IDLE_SECONDS_KEY, $seconds);
    }

    public function idleCookie(int $seconds): Cookie
    {
        $sameSite = config('session.same_site', 'lax');

        return cookie(
            self::IDLE_COOKIE,
            (string) $seconds,
            self::IDLE_COOKIE_MINUTES,
            '/',
            null,
            (bool) config('session.secure'),
            true,
            false,
            is_string($sameSite) ? $sameSite : 'lax',
        );
    }

    public function idleSeconds(): int
    {
        return $this->normalizedIdle(session()->get(self::IDLE_SECONDS_KEY))
            ?? $this->idleFromCookie()
            ?? (int) config('gso.idle_seconds', 1200);
    }

    private function idleFromCookie(): ?int
    {
        return $this->normalizedIdle(request()->cookie(self::IDLE_COOKIE));
    }

    private function normalizedIdle(mixed $value): ?int
    {
        if (! is_numeric($value)) {
            return null;
        }

        $seconds = (int) $value;
        if ($seconds < self::IDLE_MIN_SECONDS || $seconds > self::IDLE_MAX_SECONDS) {
            return null;
        }

        return $seconds;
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
