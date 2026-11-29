from __future__ import annotations

import importlib
import inspect
import unittest

import ekatlas
from ekatlas import (
    Blueprint,
    BuildRuntime,
    GraphBlueprint,
    Workflow,
    WorkflowPlan,
    WorkflowReport,
    compile,
    create_blueprint,
    execute,
)


class PublicApiTests(unittest.TestCase):
    def test_every_export_resolves(self) -> None:
        for name in ekatlas.__all__:
            with self.subTest(name=name):
                self.assertTrue(hasattr(ekatlas, name))

    def test_compile_is_the_function_not_the_package(self) -> None:
        self.assertTrue(callable(ekatlas.compile))
        self.assertFalse(inspect.ismodule(ekatlas.compile))
        self.assertEqual(ekatlas.compile.__module__, "ekatlas.api")

    def test_the_type_vocabulary_is_exported_at_the_root(self) -> None:
        from ekatlas.kernel.model.public.types import Array

        self.assertIs(ekatlas.Array, Array)
        self.assertTrue(hasattr(ekatlas, "BOOL"))
        self.assertTrue(hasattr(ekatlas, "Timestamp"))

    def test_the_removed_types_alias_package_does_not_import(self) -> None:
        with self.assertRaises(ModuleNotFoundError):
            importlib.import_module("ekatlas.types")

    def test_execute_replaces_the_old_build_name(self) -> None:
        self.assertTrue(callable(ekatlas.execute))
        self.assertFalse(hasattr(ekatlas, "build"))

    def test_the_canonical_entry_points_are_distinct(self) -> None:
        self.assertTrue(callable(ekatlas.create_blueprint))
        self.assertTrue(callable(ekatlas.compile))
        self.assertTrue(callable(ekatlas.execute))
        self.assertIsNot(ekatlas.compile, ekatlas.execute)

    def test_the_interpreter_does_not_export_layer_dtos(self) -> None:
        from ekatlas.distribution import interpreter
        from ekatlas.distribution.interpreter.model import public

        self.assertNotIn("BindingDTO", interpreter.__all__)
        self.assertNotIn("BindingDTO", public.__all__)

    def test_the_removed_layers_do_not_import(self) -> None:
        for removed in ("declaration", "pipeline"):
            name = f"ekatlas.{removed}"
            with self.subTest(name=name):
                with self.assertRaises(ModuleNotFoundError):
                    importlib.import_module(name)

    def test_the_public_handles_name_their_artifacts(self) -> None:
        self.assertEqual(
            GraphBlueprint.__module__,
            "ekatlas.distribution.interpreter.model.public.graph_blueprint",
        )
        self.assertEqual(
            WorkflowPlan.__module__,
            "ekatlas.kernel.model.public.workflow",
        )
        self.assertEqual(
            WorkflowReport.__module__,
            "ekatlas.kernel.model.public.runtime",
        )
        self.assertEqual(
            BuildRuntime.__module__,
            "ekatlas.distribution.model.public.runtime",
        )
        self.assertEqual(
            Blueprint.__module__,
            "ekatlas.distribution.model.public.manifest",
        )
        self.assertEqual(
            Workflow.__module__,
            "ekatlas.distribution.model.public.manifest",
        )
        self.assertEqual(create_blueprint.__module__, "ekatlas.api")
        self.assertEqual(compile.__module__, "ekatlas.api")
        self.assertEqual(execute.__module__, "ekatlas.api")

    def test_the_root_exports_the_workflow_handles(self) -> None:
        for name in (
            "compile",
            "execute",
            "create_blueprint",
            "WorkflowPlan",
            "WorkflowReport",
            "BuildRuntime",
            "GraphBlueprint",
            "Blueprint",
            "Workflow",
        ):
            with self.subTest(name=name):
                self.assertIn(name, ekatlas.__all__)


if __name__ == "__main__":
    unittest.main()
