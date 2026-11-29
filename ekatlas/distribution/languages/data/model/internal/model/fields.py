"""The frozen field facts the data language transcribes and renders."""
from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from ekatlas.distribution.languages.annotations.model.public import Annotation
from ekatlas.kernel.model.public.types import LogicalType

if TYPE_CHECKING:
    from ekatlas.distribution.languages.meaning.model.public import (
        Meaning,
        Omitted,
    )
    from ...public.fields import FieldDefinition


@dataclass(frozen=True, slots=True)
class FieldSpec:
    """A field resolved against one declaration class."""

    attribute: str
    name: str
    descriptor: Any
    logical_type: LogicalType
    access_type: LogicalType
    annotations: tuple[Annotation, ...] = ()
    declaration: type[Any] | None = None
    meaning: Meaning | type[Omitted] | None = None
    definition: FieldDefinition | None = None


__all__ = ["FieldSpec"]
