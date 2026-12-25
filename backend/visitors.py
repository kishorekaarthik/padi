"""Tells visitors apart by their internet address, for the hourly limit.

People on the same mobile network can share one address, so the limit has to leave
room for a few learners.
"""

import os
from ipaddress import IPv6Address, ip_address, ip_network

from starlette.datastructures import Headers
from starlette.types import ASGIApp, Receive, Scope, Send

from backend.credits import visitor


def tidy_address(text: str) -> str:
    try:
        address = ip_address(text.strip())
    except ValueError:
        return "unknown"  # everyone like this shares one limit
    if isinstance(address, IPv6Address):
        if address.ipv4_mapped:
            return str(address.ipv4_mapped)
        # One home or phone gets a whole /64 block, and can change address inside it.
        return str(ip_network((address, 64), strict=False))
    return str(address)


def visitor_address(scope: Scope) -> str:
    """The visitor's address. The headers are only trusted on Render, where Cloudflare sets them.

    Cloudflare replaces CF-Connecting-IP, so visitors can't choose it. They can add to
    X-Forwarded-For, so that is only used if the first one is missing. Even someone who fakes
    an address is still stopped by the daily limit.
    """
    if os.getenv("RENDER"):  # Render sets this itself
        headers = Headers(scope=scope)
        told = headers.get("cf-connecting-ip") or headers.get("x-forwarded-for", "").split(",")[0]
        if told:
            return tidy_address(told)
    client = scope.get("client")
    return tidy_address(client[0]) if client else "unknown"


class KnowTheVisitor:
    """Remembers who is asking while one request runs, also in the threads it uses."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        before = visitor.set(visitor_address(scope))
        try:
            await self.app(scope, receive, send)
        finally:
            visitor.reset(before)
