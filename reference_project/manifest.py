"""The reference project's composition: its blueprint and workflow.

`reference_project` exercises all three shipped target modules (`FilePlanner`,
`MetaGraphPlanner`, `Neo4jPlanner`) as the framework's end-to-end integration
fixture—while real projects add only the targets named by their graph's purpose.
"""

from pathlib import Path

from ekatlas import Blueprint, Workflow
from ekatlas.distribution import (
    DeduplicationPlanner,
    FileConfiguration,
    FilePlanner,
    MetaGraphPlanner,
    Neo4jPlanner,
)

ROOT = Path(__file__).parent

blueprint = Blueprint(namespace_path=ROOT)

workflow = Workflow(
    blueprint=blueprint,
    planners=(
        DeduplicationPlanner(),
        FilePlanner(FileConfiguration("graph.jsonl")),
        MetaGraphPlanner(),
        Neo4jPlanner(),
    ),
    output_directory=ROOT / "build",
)
