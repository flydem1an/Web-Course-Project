from collections import OrderedDict
from datetime import datetime, timedelta, timezone
from threading import Lock
from time import monotonic

import jwt
from pwdlib import PasswordHash

from app.core.errors import ApiError
from app.core.settings import get_settings
from app.modules.identity.models import User

TOKEN_TTL_SECONDS = 3600
ISSUER = "barbershop-api"
AUDIENCE = "barbershop-web"
ALGORITHM = "HS256"
passwords = PasswordHash.recommended()
dummy_hash = passwords.hash("unused verification placeholder")


def authentication_required() -> ApiError:
    return ApiError(
        401, "AUTH_REQUIRED", "Увійдіть до свого облікового запису.",
        {"WWW-Authenticate": "Bearer"},
    )


def issue_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": str(user.id),
            "iat": now,
            "exp": now + timedelta(seconds=TOKEN_TTL_SECONDS),
            "iss": ISSUER,
            "aud": AUDIENCE,
        },
        get_settings().jwt_secret.get_secret_value(),
        algorithm=ALGORITHM,
    )


def token_user_id(token: str) -> int:
    try:
        claims = jwt.decode(
            token,
            get_settings().jwt_secret.get_secret_value(),
            algorithms=[ALGORITHM],
            issuer=ISSUER,
            audience=AUDIENCE,
            options={"require": ["sub", "iat", "exp", "iss", "aud"]},
        )
        user_id = int(claims["sub"])
        if 0 < user_id <= 2**63 - 1:
            return user_id
    except (jwt.InvalidTokenError, ValueError):
        pass
    raise authentication_required()


class LoginRateLimit:
    def __init__(self, attempts: int = 10, window_seconds: int = 60) -> None:
        self.attempts = attempts
        self.window_seconds = window_seconds
        self.windows: OrderedDict[str, tuple[float, int]] = OrderedDict()
        self.lock = Lock()

    def check(self, address: str) -> None:
        with self.lock:
            now = monotonic()
            while self.windows:
                first_address, (first_end, _) = next(iter(self.windows.items()))
                if first_end > now:
                    break
                self.windows.pop(first_address)

            if address not in self.windows and len(self.windows) >= 10_000:
                self.windows.popitem(last=False)
            window_end, count = self.windows.get(address, (now + self.window_seconds, 0))
            if count >= self.attempts:
                retry_after = max(1, int(window_end - now + 0.999))
                raise ApiError(
                    429, "TOO_MANY_ATTEMPTS", "Забагато спроб входу. Спробуйте трохи згодом.",
                    {"Retry-After": str(retry_after)},
                )
            self.windows[address] = (window_end, count + 1)
