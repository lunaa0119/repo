"""將觀察室所需的靜態檔案整理至新的空資料夾，供 GitHub Pages 發布。"""
from pathlib import Path
import argparse
import shutil


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="新的或空的發布資料夾")
    output = parser.parse_args().output.resolve()
    root = Path(__file__).resolve().parent.parent
    if output.exists() and any(output.iterdir()):
        parser.error("發布資料夾必須為空，以免覆蓋既有檔案")
    files = ["index.html"]
    files += ["m3-creature/" + name for name in (
        "index.html", "habitat.css", "sketch.mjs", "ecosystem.mjs",
        "simulation.mjs", "specimen-visual.mjs", "record-film.mjs", "record-frames.mjs", "soundscape.mjs",
        "surface-detail.mjs", "habitat-detail.mjs", "specimen-contact.mjs", "grass-visual.mjs",
        "exploration.html", "exploration.css", "exploration.mjs", "exploration-world.mjs",
        "exploration-visual.mjs", "exploration-senses.mjs", "habitat-finish.mjs", "tree-form.mjs",
        "stone-shape.mjs", "shell-layout.mjs", "contact-physics.mjs", "habitat-feedback.mjs",
        "stone-weight.mjs", "tentacle-motion.mjs", "tentacle-visual.mjs",
        "intro-preview.html",
        "perception-control.mjs",
        "start.html", "fieldbook.html", "fieldbook.css", "fieldbook.mjs", "fieldbook-art.mjs", "fieldbook-model.mjs", "exploration-map.mjs", "fieldbook-overlay.mjs", "book-overlay-state.mjs",
        "visual-style.mjs", "macro-optics.mjs", "ruin-form.mjs",
        "terrain.mjs",
        "ground-gravel.mjs",
        "creature-material.mjs",
        "concrete-material.mjs",
        "body-deformation.mjs", "volumetric-light.mjs",
        "bark-material.mjs", "rebar-form.mjs", "spatial-acceleration.mjs",
        "habitat-environment.mjs", "surface-mesh.mjs",
        "forest-light.mjs", "concrete-surface.mjs", "water-edge.mjs", "moss-growth.mjs", "moss-fronds.mjs",
        "vendor/stpageflip-2.0.7/page-flip.mjs", "vendor/stpageflip-2.0.7/LICENSE", "vendor/stpageflip-2.0.7/README.md",
        "vendor/three-mesh-bvh-0.10.1/index.mjs", "vendor/three-mesh-bvh-0.10.1/LICENSE", "vendor/three-mesh-bvh-0.10.1/README.md",
        "vendor/rapier-0.21.0/rapier.mjs", "vendor/rapier-0.21.0/LICENSE", "vendor/rapier-0.21.0/README.md",
    )]
    files += ["m2-species/vendor/" + name for name in (
        "three.module.js", "three.core.js", "OrbitControls.js", "LICENSE", "chunked-module.mjs", "CHUNKED-LOADING.md",
    )]
    for directory in ("m2-species/vendor/three-core-parts", "m2-species/vendor/three-module-parts", "m3-creature/vendor/rapier-0.21.0/rapier-parts", "m3-creature/vendor/three-mesh-bvh-0.10.1/bvh-parts"):
        files += [str(path.relative_to(root)) for path in sorted((root / directory).iterdir()) if path.is_file()]
    files += [str(path.relative_to(root)) for path in sorted(
        (root / "m3-creature/assets").rglob("*")
    ) if path.is_file() and 'intro' not in path.relative_to(root / 'm3-creature/assets').parts
        and path.name not in ('.gitignore', 'long-rain-ambience-1247.mp3', 'GenWanMin2TW-R.otf')]
    for name in files:
        if not (root / name).is_file():
            parser.error("找不到必要檔案：" + name)
    for name in files:
        destination = output / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(root / name, destination)
    (output / ".nojekyll").touch()
    print(f"已整理 {len(files)} 個檔案：{output}")


if __name__ == "__main__":
    main()
