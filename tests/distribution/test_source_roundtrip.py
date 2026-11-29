"""Contract tests: layer and blueprint source round-trip."""
from __future__ import annotations

from ekatlas import Meaning, Purpose

import json
import tempfile
import uuid
import unittest
from pathlib import Path

from ekatlas.distribution.interpreter import GraphBlueprint, create_blueprint
from ekatlas.distribution.interpreter.service.internal import (
    blueprint_to_document,
    blueprint_to_source,
)
from ekatlas.distribution.languages.binding import node_binding
from ekatlas.distribution.languages.binding.service.internal import BindingLanguage
from ekatlas.distribution.languages.asset.service.internal import AssetLanguage
from ekatlas.distribution.languages.data import Field, SourceRelation, field
from ekatlas.distribution.languages.data.service.internal.adapters.kernel_language import DataLanguage
from ekatlas.distribution.languages.topology import (
    Node,
    PropertySlot,
    property,
)
from ekatlas.distribution.languages.topology.service.internal import TopologyLanguage
from .support import TestEstate
from ekatlas import Omitted


class SiteSourceRelation(SourceRelation[TestEstate]):
    site_id: Field[str] = field(meaning=Omitted)


class SiteNode(Node):
    site_id: PropertySlot[str] = property(meaning=Omitted)


def _fixture() -> GraphBlueprint:
    binding = node_binding(
        target=SiteNode,
        rows=SiteSourceRelation.row_source(),
        bind=lambda row: __import__(
            "ekatlas", fromlist=["NodeValues"]
        ).NodeValues(
            build_key=row.site_id.alter_rows().drop_null(),
            properties=SiteNode(site_id=row.site_id),
        ),
        meaning=Meaning(purpose=Purpose("Fulfil the fixture record from its rows.")),
    )
    return create_blueprint(bindings=(binding,))


def _canonical(document: object) -> str:
    return json.dumps(document, sort_keys=True, separators=(",", ":"))


def _source_from_layers(blueprint: GraphBlueprint) -> str:
    from ekatlas.distribution.service.internal.rendering import class_name

    asset_class_names = {
        asset.name: class_name(asset.name, "Asset")
        for asset in blueprint.assets.assets
    }
    fragments = (
        AssetLanguage().render(blueprint.assets, None),
        TopologyLanguage().render(blueprint.graph, None),
        DataLanguage().render(
            blueprint.data, None, class_names=asset_class_names,
        ),
        BindingLanguage().render(blueprint.bindings, None),
    )
    imports = sorted({
        import_line
        for fragment in fragments
        for import_line in fragment.imports
    })
    bodies = [
        fragment.body.strip()
        for fragment in fragments
        if fragment.body.strip()
    ]
    parts = ["\n".join(imports)] if imports else []
    parts.extend(bodies)
    return "\n\n".join(parts) + "\n"


def _recreate(source: str) -> GraphBlueprint:
    with tempfile.TemporaryDirectory() as directory:
        package = Path(directory) / f"graph_fixture_{uuid.uuid4().hex}"
        package.mkdir()
        (package / "__init__.py").write_text("")
        (package / "graph.py").write_text(source)
        return create_blueprint(namespace_path=package)


class SourceRoundTripTests(unittest.TestCase):
    def test_the_layer_source_fragments_recreate_every_layer(self) -> None:
        first = _fixture()
        second = _recreate(_source_from_layers(first))

        original = blueprint_to_document(first)
        regenerated = blueprint_to_document(second)
        for layer in ("graph", "data", "bindings"):
            with self.subTest(layer=layer):
                self.assertEqual(
                    _canonical(original[layer]),
                    _canonical(regenerated[layer]),
                )

    def test_the_blueprint_source_recreates_the_blueprint(self) -> None:
        first = _fixture()
        second = _recreate(blueprint_to_source(first, None))

        self.assertEqual(
            _canonical(blueprint_to_document(first)),
            _canonical(blueprint_to_document(second)),
        )


if __name__ == "__main__":
    unittest.main()
