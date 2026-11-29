"""Authoring function wrappers for relation fields."""
from __future__ import annotations

from collections.abc import Sequence
from typing import TYPE_CHECKING, overload

from ekatlas.distribution.languages.annotations.model.public import (
    Annotation,
)
from ...model.public.fields import DeclaredValue
from ..internal.fields import computed_field as computed_field_impl
from ..internal.fields import field as field_impl

if TYPE_CHECKING:
    from ekatlas.distribution.languages.expressions.model.public import Selection
    from ekatlas.distribution.languages.meaning.model.public import (
        Meaning,
        Omitted,
    )
    from ekatlas.kernel.model.public.types import Nullable
    from ...model.public.fields import (
        Field, FieldDefinition, NullableComputedField,
    )


def field[T: DeclaredValue](  # pyright: ignore[reportInvalidTypeVarUse]
    *,
    definition: FieldDefinition | None = None,
    name: str | None = None,
    annotations: Sequence[Annotation] = (),
    meaning: Meaning | type[Omitted],
) -> "Field[T]":  # pyright: ignore[reportInvalidTypeVarUse]
    """Declare a source-backed field: a source relation column or source struct member.

    Example:
        ```python
        from ekatlas import Field, SourceRelation, field

        class Site(SourceRelation):
            site_id: Field[str] = field()
        ```
    """
    return field_impl(
        definition=definition, name=name,
        annotations=annotations, meaning=meaning,
    )


@overload
def computed_field[T: DeclaredValue](
    value: "Selection[T]",
    *,
    definition: FieldDefinition | None = None,
    name: str | None = None,
    annotations: Sequence[Annotation] = (),
    meaning: Meaning | type[Omitted],
) -> "Field[T]": ...
@overload
def computed_field[T: DeclaredValue](
    value: "Selection[Nullable[T]]",
    *,
    definition: FieldDefinition | None = None,
    name: str | None = None,
    annotations: Sequence[Annotation] = (),
    meaning: Meaning | type[Omitted],
) -> "NullableComputedField[T]": ...
def computed_field[T: DeclaredValue](
    value: "Selection[Nullable[T]]",
    *,
    definition: FieldDefinition | None = None,
    name: str | None = None,
    annotations: Sequence[Annotation] = (),
    meaning: Meaning | type[Omitted],
) -> "Field[DeclaredValue] | NullableComputedField[DeclaredValue]":
    """Declare an expression-backed field: an output or computed member.

    A present selection yields a ``Field[T]``; a nullable selection yields a
    ``NullableComputedField[T]`` whose computed read stays nullable. The
    declared value type is never nullable, so ``Field[str | None]`` is refused.

    Example:
        ```python
        from ekatlas import DerivedRelation, computed_field

        class SiteLabels(DerivedRelation(SiteTable.row_source())):
            label = computed_field(SiteTable.name.alter_rows().drop_null())
        ```
    """
    return computed_field_impl(
        value, definition=definition, name=name,
        annotations=annotations, meaning=meaning,
    )


__all__ = ["computed_field", "field"]
