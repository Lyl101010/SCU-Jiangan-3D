"""Procedural ginkgo canopy for the long views down Qiming's tree walk.

The tree, branches, light and occlusion are the same seeded geometry used
in trees.py. Only the leaf outline and angular distribution of reflected
light change. No image inputs.
"""
import numpy as np
from trees import Crown, OUT


def fan(x, y, dx, dy, u, w):
    # Each spray has folded fans. Follow the petiole to the outer margin
    # and back down the second lobe. Retain the original projected centres.
    rim = [(-.87, 0.), (-.45, -.08), (.16, -1.06), (.38, -1.28),
           (.54, -1.18), (.69, -.85), (.76, -.27), (.54, .01),
           (.75, .21), (.67, .84), (.42, 1.23), (.28, 1.17),
           (-.46, .068)]
    return np.stack([v for a, b in rim for v in
                     (x + a*dx + b*u, y + a*dy + b*w)], axis=1)


def make(edge=720, path=OUT/'ginkgo.webp', contrast=.86, sun=1.02, quality=77):
    tree = Crown(4)
    tree.illuminate()
    # Use one pigment per shoot with a light and dark side. Retain the
    # green intensity channel for the summer and autumn shader palettes.
    rng = np.random.default_rng(471)
    light = tree.colors[:, 1].astype(float)
    light = 102 + (light - 98)*contrast
    light *= sun * rng.uniform(.54, 1.44, len(light))
    ratio = rng.uniform(.732, .90, len(light))
    tree.colors = np.uint8(np.clip(np.stack((light*ratio, light, light*.215), 1), 7, 255))
    tree.render(edge, outline=fan).save(path, quality=quality, method=6, alpha_quality=82)
    print(path.name, edge, path.stat().st_size, 'bytes', len(tree.leaves), 'leaves')


if __name__ == '__main__':
    make()
