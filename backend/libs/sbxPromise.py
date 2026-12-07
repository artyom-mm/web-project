from __future__ import annotations

import asyncio
import inspect
from collections.abc import Awaitable, Callable
from typing import TypeVar, cast

T = TypeVar("T")
U = TypeVar("U")


async def _resolve(value: T | Awaitable[T]) -> T:
    if inspect.isawaitable(value):
        return await cast(Awaitable[T], value)
    return cast(T, value)


class Promise[T]:
    def __init__(self, func: Callable[[], T | Awaitable[T]]) -> None:
        self._func = func
        self._task: asyncio.Task[T] | None = None

    async def _run(self) -> T:
        return await _resolve(self._func())

    def _ensure_task(self) -> asyncio.Task[T]:
        if self._task is None:
            self._task = asyncio.get_running_loop().create_task(self._run())
        return self._task

    async def execute(self) -> T:
        return await self._ensure_task()

    def __await__(self):
        return self.execute().__await__()

    def then(self, callback: Callable[[T], U | Awaitable[U]]) -> Promise[U]:
        async def chained() -> U:
            return await _resolve(callback(await self))

        return Promise(chained)

    def catch(self, callback: Callable[[Exception], U | Awaitable[U]]) -> Promise[T | U]:
        async def recovered() -> T | U:
            try:
                return await self
            except Exception as error:
                return await _resolve(callback(error))

        return Promise(recovered)
