"""Internal wrapper over the private blueprint assembly."""
from __future__ import annotations

from collections.abc import Sequence

from ekatlas.distribution.languages.asset.model.internal.dto import AssetPartDTO
from ekatlas.distribution.languages.data.model.internal.dto.blueprint_dto import DataPartDTO
from ekatlas.distribution.languages.binding.model.internal.dto.blueprint_dto import BindingDTO
from ekatlas.distribution.languages.graph.model.internal.dto import GraphDeclarationDTO
from ekatlas.distribution.languages.topology.model.internal.dto.blueprint_dto import GraphPartDTO
from ...model.public import GraphBlueprint


def assemble_blueprint(
    graph: GraphPartDTO,
    data: DataPartDTO,
    assets: AssetPartDTO,
    bindings: Sequence[BindingDTO],
    graph_declaration: GraphDeclarationDTO | None = None,
) -> GraphBlueprint:
    """Assemble the layer DTOs into one blueprint handle."""
    from .._private.assembly import assemble_blueprint as implementation

    return implementation(graph, data, assets, bindings, graph_declaration)


__all__ = ["assemble_blueprint"]
